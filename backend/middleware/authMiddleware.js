// authMiddleware.js — Clerk JWT authentication, 6-role RBAC, and hotel-isolation middleware
import User from '../models/User.js'
import Hotel from '../models/Hotel.js'
import { CLERK_API_BASE_URL, PLACEHOLDER_IMAGE_URL } from '../config/runtimeDefaults.js'
import mongoose from 'mongoose'
import bookingConfig from '../config/bookingConfig.js'
import { ROLES, normalizeRole, hasPermission } from '../constants/roles.js'
import { recordAuditLog } from '../services/auditService.js'

// Role guard for owner-only financial and property operations.
// Accepts legacy ('owner', 'hotelOwner') and canonical ('HOTEL_OWNER', 'SUPER_ADMIN') roles.
export const requireHotelOwner = (req, res, next) => {
  const canonical = normalizeRole(req.user?.role)
  if (canonical !== ROLES.HOTEL_OWNER && canonical !== ROLES.SUPER_ADMIN) {
    return res.status(403).json({ success: false, message: 'Only hotel owners can perform this action' })
  }
  next()
}

// Auth middleware — resolves Clerk JWT to a local User document, creating or updating as needed.
export const protect = async (req, res, next) => {
  try {
    const auth = typeof req.auth === 'function' ? req.auth() : req.auth
    const userId = auth?.userId

    if (!userId) {
      return res.status(401).json({ success: false, message: 'not authenticated' })
    }

    const claims = auth?.sessionClaims || {}

    const firstName =
      claims?.firstName ||
      claims?.first_name ||
      claims?.givenName ||
      claims?.given_name ||
      ''
    const lastName =
      claims?.lastName ||
      claims?.last_name ||
      claims?.familyName ||
      claims?.family_name ||
      ''
    const usernameClaim =
      claims?.username ||
      claims?.preferred_username ||
      claims?.preferredUsername ||
      ''
    const emailClaim =
      claims?.email ||
      claims?.email_address ||
      claims?.emailAddress ||
      (Array.isArray(claims?.email_addresses) && claims.email_addresses[0]?.email_address)
    const imageClaim = claims?.imageUrl || claims?.image_url || claims?.picture || ''
    const email = emailClaim || `${userId}${bookingConfig.placeholderEmailDomain}`

    const fullName =
      claims?.fullName ||
      claims?.full_name ||
      claims?.name ||
      [firstName, lastName].filter(Boolean).join(' ') ||
      usernameClaim ||
      ''

    // If DB is unavailable, build a minimal user from Clerk claims and proceed.
    if (mongoose.connection.readyState !== 1) {
      req.user = {
        _id: userId,
        name: fullName || usernameClaim || 'Guest',
        username: usernameClaim || fullName || 'Guest',
        email,
        image: imageClaim || PLACEHOLDER_IMAGE_URL,
      }
      return next()
    }

    let user = await User.findById(userId)

    // Fetch user profile from Clerk API when session claims lack name data.
    const fetchClerkUser = async () => {
      const clerkSecret = process.env.CLERK_SECRET_KEY
      if (!clerkSecret) return null
      try {
        const response = await fetch(`${CLERK_API_BASE_URL}/users/${userId}`, {
          headers: { Authorization: `Bearer ${clerkSecret}` },
        })
        if (!response.ok) return null
        return await response.json()
      } catch {
        return null
      }
    }

    // Resolve user display name from claims, Clerk API, or fallback to 'Guest'.
    const resolveName = async () => {
      if (fullName) return fullName
      if (usernameClaim) return usernameClaim
      const clerkData = await fetchClerkUser()
      if (clerkData) {
        const clerkName = [clerkData.first_name, clerkData.last_name].filter(Boolean).join(' ').trim()
        if (clerkName) return clerkName
        if (clerkData.username) return clerkData.username
      }
      return 'Guest'
    }

    const resolvedName = await resolveName()
    const resolvedUsername = usernameClaim || resolvedName

    let needsUpdate = false

    // Update existing user if any profile fields are still placeholders.
    if (user) {
      const updates = {}
      if (!user.name || user.name === 'Guest') {
        updates.name = resolvedName
        needsUpdate = true
      }
      if ((!user.username || user.username === 'Guest') && resolvedUsername && resolvedUsername !== 'Guest') {
        updates.username = resolvedUsername
        needsUpdate = true
      }
      if (
        (!user.email || String(user.email).endsWith(bookingConfig.placeholderEmailDomain)) &&
        email &&
        !String(email).endsWith(bookingConfig.placeholderEmailDomain)
      ) {
        updates.email = email
        needsUpdate = true
      }
      if ((!user.image || user.image === PLACEHOLDER_IMAGE_URL) && imageClaim) {
        updates.image = imageClaim
        needsUpdate = true
      }
      if (needsUpdate) {
        user = await User.findByIdAndUpdate(userId, { $set: updates }, { new: true })
      }
    }

    // Create a new user document (upsert) if one does not exist.
    if (!user) {
      user = await User.findByIdAndUpdate(
        userId,
        {
          $setOnInsert: {
            _id: userId,
            name: resolvedName,
            username: resolvedUsername,
            email,
            image: imageClaim || PLACEHOLDER_IMAGE_URL,
            recentSearchedCities: [],
          },
        },
        { upsert: true, new: true }
      )
    }

    req.user = user
    next()
  } catch (error) {
    console.error('Auth middleware error:', error.message)
    return res.status(500).json({ success: false, message: 'Authentication setup failed' })
  }
}

// Canonical alias for protect
export const authenticateUser = protect

// Blocks suspended or deactivated accounts
export const requireActiveAccount = async (req, res, next) => {
  const status = req.user?.accountStatus || 'ACTIVE'
  if (status !== 'ACTIVE') {
    await recordAuditLog({
      actorUserId: req.user?._id || 'unknown',
      action: 'UNAUTHORIZED_INACTIVE_ACCOUNT',
      resourceType: 'Auth',
      requestId: req.headers['x-request-id'] || '',
      status: 'DENIED',
      metadata: { accountStatus: status, path: req.originalUrl },
    })
    return res.status(403).json({ success: false, message: 'Account is not active' })
  }
  next()
}

// Role-based access control middleware (normalizes legacy & canonical roles)
export const authorizeRoles = (...allowedRoles) => {
  const normalizedAllowed = new Set(allowedRoles.map(normalizeRole))
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' })
    }
    const userRole = normalizeRole(req.user.role)
    if (!normalizedAllowed.has(userRole)) {
      await recordAuditLog({
        actorUserId: req.user._id,
        action: 'UNAUTHORIZED_ROLE_ACCESS',
        resourceType: 'RBAC',
        requestId: req.headers['x-request-id'] || '',
        status: 'DENIED',
        metadata: { userRole, requiredRoles: Array.from(normalizedAllowed), path: req.originalUrl },
      })
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient role privileges' })
    }
    next()
  }
}

// Granular permission-based access control middleware
export const authorizePermissions = (...requiredPermissions) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' })
    }
    const missing = requiredPermissions.filter(
      (perm) => !hasPermission(req.user.role, perm, req.user.permissions)
    )
    if (missing.length > 0) {
      await recordAuditLog({
        actorUserId: req.user._id,
        action: 'UNAUTHORIZED_PERMISSION_ACCESS',
        resourceType: 'RBAC',
        requestId: req.headers['x-request-id'] || '',
        status: 'DENIED',
        metadata: { missingPermissions: missing, path: req.originalUrl },
      })
      return res.status(403).json({ success: false, message: 'Forbidden: missing required permissions' })
    }
    next()
  }
}

// Centralized hotel-level data isolation middleware
export const enforceHotelAccess = (hotelIdKey = 'hotelId') => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' })
    }
    const role = normalizeRole(req.user.role)
    if (role === ROLES.SUPER_ADMIN) {
      return next()
    }

    const requestedHotelId =
      req.params?.[hotelIdKey] ||
      req.query?.[hotelIdKey] ||
      req.body?.[hotelIdKey] ||
      req.params?.id

    if (!requestedHotelId) {
      return next()
    }

    const assignedIds = new Set([
      ...(req.user.assignedHotelId ? [String(req.user.assignedHotelId)] : []),
      ...(Array.isArray(req.user.assignedHotels) ? req.user.assignedHotels.map(String) : []),
    ])

    let hasAccess = assignedIds.has(String(requestedHotelId))

    if (!hasAccess && role === ROLES.HOTEL_OWNER && mongoose.connection.readyState === 1) {
      const ownedHotel = await Hotel.findOne({ _id: requestedHotelId, owner: req.user._id }).select('_id').lean()
      if (ownedHotel) hasAccess = true
    }

    if (!hasAccess) {
      await recordAuditLog({
        actorUserId: req.user._id,
        action: 'CROSS_HOTEL_ACCESS_DENIED',
        resourceType: 'Hotel',
        resourceId: String(requestedHotelId),
        hotelId: mongoose.isValidObjectId(requestedHotelId) ? requestedHotelId : null,
        requestId: req.headers['x-request-id'] || '',
        status: 'DENIED',
        metadata: { role, path: req.originalUrl },
      })
      return res.status(403).json({ success: false, message: 'Forbidden: no access to this hotel' })
    }

    next()
  }
}
