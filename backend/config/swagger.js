// swagger.js — OpenAPI 3.0.3 specification for SmartStayX API
export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SmartStayX Hotel Management API',
    version: '2.0.0',
    description:
      'Production API for SmartStayX with 6-role RBAC (SUPER_ADMIN, HOTEL_OWNER, HOTEL_MANAGER, RECEPTIONIST, HOTEL_STAFF, GUEST), hotel-level isolation, Stripe payments, and AI services.',
  },
  servers: [
    { url: '/api', description: 'Primary API server' },
  ],
  components: {
    securitySchemes: {
      ClerkBearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Clerk session JWT token',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Forbidden: missing required permissions' },
        },
      },
      User: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          clerkUserId: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string' },
          role: {
            type: 'string',
            enum: ['SUPER_ADMIN', 'HOTEL_OWNER', 'HOTEL_MANAGER', 'RECEPTIONIST', 'HOTEL_STAFF', 'GUEST'],
          },
          assignedHotelId: { type: 'string', nullable: true },
          accountStatus: { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'DEACTIVATED'] },
        },
      },
      BookingRequest: {
        type: 'object',
        required: ['room', 'checkInDate', 'checkOutDate', 'guests'],
        properties: {
          room: { type: 'string' },
          checkInDate: { type: 'string', format: 'date' },
          checkOutDate: { type: 'string', format: 'date' },
          guests: { type: 'integer', minimum: 1 },
        },
      },
    },
  },
  security: [{ ClerkBearerAuth: [] }],
  paths: {
    '/user': {
      get: {
        tags: ['Users', 'Authentication'],
        summary: 'Get authenticated user profile & role',
        responses: {
          200: { description: 'User profile', content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } } },
          401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/hotels': {
      get: { tags: ['Hotels'], summary: 'List hotels', security: [], responses: { 200: { description: 'List of hotels' } } },
      post: { tags: ['Hotels'], summary: 'Register a hotel (hotels:create)', responses: { 201: { description: 'Hotel created' }, 403: { description: 'Forbidden' } } },
    },
    '/rooms': {
      get: { tags: ['Rooms'], summary: 'List available rooms', security: [], responses: { 200: { description: 'List of rooms' } } },
      post: { tags: ['Rooms'], summary: 'Create a room (rooms:create)', responses: { 201: { description: 'Room created' }, 403: { description: 'Forbidden' } } },
    },
    '/bookings/book': {
      post: {
        tags: ['Bookings'],
        summary: 'Create a booking (bookings:create)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingRequest' } } } },
        responses: { 201: { description: 'Booking created' }, 400: { description: 'Validation error' } },
      },
    },
    '/bookings/stripe-payment': {
      post: { tags: ['Payments'], summary: 'Create Stripe Checkout session (payments:create)', responses: { 200: { description: 'Checkout URL' } } },
    },
    '/operations/staff': {
      get: { tags: ['Staff'], summary: 'List hotel staff (staff:read)', responses: { 200: { description: 'Staff list' }, 403: { description: 'Forbidden' } } },
    },
    '/operations/reports': {
      get: { tags: ['Analytics'], summary: 'Hotel analytics & revenue reports (analytics:read)', responses: { 200: { description: 'Analytics data' }, 403: { description: 'Forbidden' } } },
    },
    '/notifications': {
      get: { tags: ['Notifications'], summary: 'List user notifications (notifications:read)', responses: { 200: { description: 'Notifications list' } } },
    },
    '/chat': {
      post: { tags: ['AI'], summary: 'AI Concierge Chatbot (ai:chatbot)', responses: { 200: { description: 'AI response' } } },
    },
    '/itinerary/generate': {
      post: { tags: ['AI'], summary: 'AI Trip Planner (ai:trip_planner)', responses: { 200: { description: 'Generated itinerary' } } },
    },
  },
};
