// server.js — Express app entry point: middleware, routes, DB connection, and server startup
import express from 'express'
import 'dotenv/config'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import mongoSanitize from 'express-mongo-sanitize'
import { clerkMiddleware } from '@clerk/express'
import swaggerUi from 'swagger-ui-express'
import { openApiSpec } from './config/swagger.js'

import connectDB from './config/db.js'
import connectCloudinary from './config/cloudinary.js'
import validateProductionEnv from './config/validateEnv.js'
import { initRedis, closeRedis } from './utils/redisClient.js'
import { startEmailWorker, closeAllQueues } from './services/notificationQueueService.js'
import createGracefulShutdown from './utils/gracefulShutdown.js'
import mongoose from 'mongoose'
import logger from './utils/logger.js'
import errorHandler from './middleware/errorHandler.js'
import clerkWebhooks from './controllers/clerkWebhooks.js'
import { stripeWebhook } from './controllers/bookingController.js'
import WebhookLog from './models/WebhookLog.js'
import FinancialAuditLog from './models/FinancialAuditLog.js'
import startBookingCleaner, { stopBookingCleaner } from './utils/bookingCleaner.js'

import roomService from './services/roomService.js'
import userRouter from './routes/userRoutes.js'
import hotelRouter from './routes/hotelRoutes.js'
import roomRouter from './routes/roomRoutes.js'
import bookingRouter from './routes/bookingRoutes.js'
import offerRouter from './routes/offerRoutes.js'
import locationRouter from './routes/locationRoutes.js'
import serviceRouter from './routes/serviceRoutes.js'
import chatRouter from './routes/chatRoutes.js'
import recommendationRouter from './routes/recommendationRoutes.js'
import supportRouter from './routes/supportRoutes.js'
import testimonialRouter from './routes/testimonialRoutes.js'
import reviewRouter from './routes/reviewRoutes.js'
import notificationRouter from './routes/notificationRoutes.js'
import placesRouter from './routes/placesRoutes.js'
import itineraryRouter from './routes/itineraryRoutes.js'
import travelRouter from './routes/travelRoutes.js'
import plannerRouter from './routes/plannerRoutes.js'
import transportRouter from './routes/transportRoutes.js'
import destinationRouter from './routes/destinationRoutes.js'
import operationsRouter from './routes/operationsRoutes.js'
import hotelTypeRouter from './routes/hotelTypeRoutes.js'
import roomCategoryRouter from './routes/roomCategoryRoutes.js'
import classificationRouter from './routes/classificationRoutes.js'
import paymentRouter from './routes/paymentRoutes.js'
import invoiceRouter from './routes/invoiceRoutes.js'
import { handlePaymentWebhook } from './controllers/paymentController.js'
import { protect, requireHotelOwner } from './middleware/authMiddleware.js'
import { reportMaintenance } from './controllers/housekeepingController.js'

const app = express()

// Behind Vercel/the load balancer, rate limits must key on the client IP.
app.set('trust proxy', 1)

// ---------------------------------------------------------------------------
// Global middleware — CORS, security headers, rate limiting
// ---------------------------------------------------------------------------

// Only configured frontends may call the API with browser credentials.
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
app.use(cors({ origin: allowedOrigins, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] }))
app.use(helmet())

// ---------------------------------------------------------------------------
// Webhooks – must receive raw body before express.json() and the API limiter
// ---------------------------------------------------------------------------

app.post('/api/bookings/stripe-webhook', express.raw({ type: 'application/json' }), stripeWebhook)
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), handlePaymentWebhook)

app.post(
  '/api/clerk',
  express.raw({
    type: 'application/json',
    verify: (req, res, buf) => {
      req.rawBody = buf.toString('utf8')
    },
  }),
  clerkWebhooks
)

// Webhook retries must not be throttled by the browser-facing limiter.
app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later' },
}))

// ---------------------------------------------------------------------------
// Body parser
// ---------------------------------------------------------------------------

app.use(express.json())

// Swagger / OpenAPI documentation — hidden in production unless explicitly enabled.
if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_API_DOCS === 'true') {
  app.get('/api/openapi.json', (req, res) => res.json(openApiSpec))
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec))
}

// ---------------------------------------------------------------------------
// NoSQL injection sanitisation (skipped for webhook routes)
// ---------------------------------------------------------------------------

// Applies express-mongo-sanitize to an object in place to prevent NoSQL injection
const sanitizeInPlace = (target) => {
  if (target && typeof target === 'object') {
    mongoSanitize.sanitize(target)
  }
}

// Apply NoSQL sanitisation to all non-webhook routes
app.use((req, res, next) => {
  if (req.path === '/api/bookings/stripe-webhook' || req.path === '/api/clerk') {
    return next()
  }
  sanitizeInPlace(req.body)
  sanitizeInPlace(req.params)
  sanitizeInPlace(req.query)
  next()
})

// ---------------------------------------------------------------------------
// Clerk auth middleware (disabled gracefully when keys are missing)
// ---------------------------------------------------------------------------

// Conditionally enable Clerk auth middleware; fallback stub if keys are missing
const clerkEnabled = Boolean(process.env.CLERK_SECRET_KEY && process.env.CLERK_PUBLISHABLE_KEY)
if (clerkEnabled) {
  app.use(clerkMiddleware())
} else {
  console.warn('Clerk middleware disabled: missing CLERK_SECRET_KEY or CLERK_PUBLISHABLE_KEY')
  app.use((req, res, next) => {
    if (typeof req.auth !== 'function') {
      req.auth = () => null
    }
    next()
  })
}

// ---------------------------------------------------------------------------
// Health check — root endpoint
// ---------------------------------------------------------------------------

app.get('/', (req, res) => res.send('API is Working'))
app.get(['/health', '/api/health'], (req, res) => res.json({ ok: true, status: 'ok', service: 'backend' }))

// ---------------------------------------------------------------------------
// API routes — mount all resource routers under /api
// ---------------------------------------------------------------------------

app.use('/api/user', userRouter)
app.use('/api/hotels', hotelRouter)
app.use('/api/locations', locationRouter)
app.use('/api/rooms', roomRouter)
app.use('/api/bookings', bookingRouter)
app.use('/api/payments', paymentRouter)
app.use('/api/invoices', invoiceRouter)
app.use('/api/offers', offerRouter)
app.use('/api/services', serviceRouter)
app.use('/api/chat', chatRouter)
app.use('/api/recommendations', recommendationRouter)
app.use('/api/support', supportRouter)
app.use('/api/testimonials', testimonialRouter)
app.use('/api/reviews', reviewRouter)
app.use('/api/notifications', notificationRouter)
app.use('/api/places', placesRouter)
app.use('/api/routes', transportRouter)
app.use('/api/destinations', destinationRouter)
app.use('/api/itinerary', itineraryRouter)
app.use('/api/travel', travelRouter)
app.use('/api/planner', plannerRouter)
app.use('/api/operations', operationsRouter)
app.post('/api/maintenance/report', protect, requireHotelOwner, reportMaintenance)
app.use('/api/hotel-types', hotelTypeRouter)
app.use('/api/room-categories', roomCategoryRouter)
app.use('/api', classificationRouter)

// ---------------------------------------------------------------------------
// Error handler — must be registered after all routes
// ---------------------------------------------------------------------------

app.use(errorHandler)

// ---------------------------------------------------------------------------
// Start server — connect to DB, init services, begin listening
// ---------------------------------------------------------------------------

const PORT = process.env.PORT || 3000
let httpServer = null

const shutdown = createGracefulShutdown({
  getServer: () => httpServer,
  stopWorkers: async () => {
    stopBookingCleaner()
    await closeAllQueues()
  },
  closeDatabase: async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close(false)
    }
  },
  closeRedis,
  logger,
  timeoutMs: Number(process.env.SHUTDOWN_TIMEOUT_MS) || 10000,
})

process.on('SIGTERM', () => {
  void shutdown('SIGTERM')
})
process.on('SIGINT', () => {
  void shutdown('SIGINT')
})

// Initializes DB, Cloudinary, Redis, booking cleaner, cache warming, and starts Express
const startServer = async () => {
  try {
    const envStatus = validateProductionEnv()
    if (!envStatus.valid && !envStatus.isProduction) {
      logger.warn('Development environment missing production keys: %s', envStatus.missing.join(', '))
    }
    await connectDB()
    // Build unique indexes explicitly: production deployments often disable autoIndex.
    await Promise.all([WebhookLog.init(), FinancialAuditLog.init()])
    connectCloudinary()
    const cleanupInterval = Number(process.env.BOOKING_HOLD_CLEANUP_INTERVAL_MINUTES) || 1
    startBookingCleaner({ intervalMinutes: cleanupInterval })
    await initRedis()
    startEmailWorker()
    roomService.warmCache()
    httpServer = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`)
    })
  } catch (error) {
    console.error('Server startup failed:', error.message)
    process.exit(1)
  }
}

startServer().catch((error) => {
  console.error('Unhandled error in startServer:', error)
  process.exit(1)
})

export default app
