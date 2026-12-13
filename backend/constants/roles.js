// roles.js — Centralized 6-role RBAC & granular permission matrix.
// Frontend must never be trusted for role values; all authorization uses the database role.

export const ROLES = {
  // Canonical 6-role system
  SUPER_ADMIN: 'SUPER_ADMIN',
  HOTEL_OWNER: 'HOTEL_OWNER',
  HOTEL_MANAGER: 'HOTEL_MANAGER',
  RECEPTIONIST: 'RECEPTIONIST',
  HOTEL_STAFF: 'HOTEL_STAFF',
  GUEST: 'GUEST',
  // Legacy aliases preserved for backward compatibility
  USER: 'user',
  OWNER: 'owner',
  ADMIN: 'admin',
};

export const CANONICAL_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.HOTEL_OWNER,
  ROLES.HOTEL_MANAGER,
  ROLES.RECEPTIONIST,
  ROLES.HOTEL_STAFF,
  ROLES.GUEST,
];

// Legacy 3-role list preserved for backward compatibility
export const ALLOWED_ROLES = [
  ROLES.USER,
  ROLES.OWNER,
  ROLES.ADMIN,
];

// Full role list (6 canonical roles + 3 legacy aliases)
export const ALL_ROLES = [
  ...CANONICAL_ROLES,
  ...ALLOWED_ROLES,
];

// Normalize legacy role strings to canonical 6-role names
export const normalizeRole = (role) => {
  if (!role || typeof role !== 'string') return ROLES.GUEST;
  const map = {
    user: ROLES.GUEST,
    guest: ROLES.GUEST,
    GUEST: ROLES.GUEST,
    owner: ROLES.HOTEL_OWNER,
    hotelOwner: ROLES.HOTEL_OWNER,
    HOTEL_OWNER: ROLES.HOTEL_OWNER,
    admin: ROLES.SUPER_ADMIN,
    SUPER_ADMIN: ROLES.SUPER_ADMIN,
    HOTEL_MANAGER: ROLES.HOTEL_MANAGER,
    RECEPTIONIST: ROLES.RECEPTIONIST,
    HOTEL_STAFF: ROLES.HOTEL_STAFF,
  };
  return map[role] || ROLES.GUEST;
};

export const isValidRole = (role) => {
  if (!role || typeof role !== 'string') return false;
  return ALL_ROLES.includes(role);
};

export const PERMISSIONS = {
  // User management
  USERS_READ: 'users:read',
  USERS_CREATE: 'users:create',
  USERS_UPDATE: 'users:update',
  USERS_DELETE: 'users:delete',
  USERS_MANAGE_ROLES: 'users:manage_roles',
  // Hotel management
  HOTELS_CREATE: 'hotels:create',
  HOTELS_READ: 'hotels:read',
  HOTELS_UPDATE: 'hotels:update',
  HOTELS_DELETE: 'hotels:delete',
  // Room management
  ROOMS_CREATE: 'rooms:create',
  ROOMS_READ: 'rooms:read',
  ROOMS_UPDATE: 'rooms:update',
  ROOMS_DELETE: 'rooms:delete',
  // Booking management
  BOOKINGS_CREATE: 'bookings:create',
  BOOKINGS_READ: 'bookings:read',
  BOOKINGS_UPDATE: 'bookings:update',
  BOOKINGS_CANCEL: 'bookings:cancel',
  BOOKINGS_CHECKIN: 'bookings:checkin',
  BOOKINGS_CHECKOUT: 'bookings:checkout',
  // Guest management
  GUESTS_READ: 'guests:read',
  GUESTS_UPDATE: 'guests:update',
  // Payment management
  PAYMENTS_READ: 'payments:read',
  PAYMENTS_CREATE: 'payments:create',
  PAYMENTS_REFUND: 'payments:refund',
  // Staff management
  STAFF_READ: 'staff:read',
  STAFF_MANAGE: 'staff:manage',
  // Analytics
  ANALYTICS_READ: 'analytics:read',
  // AI Trip Planner & Chatbot
  AI_TRIP_PLANNER: 'ai:trip_planner',
  AI_CHATBOT: 'ai:chatbot',
  // Notifications
  NOTIFICATIONS_READ: 'notifications:read',
  NOTIFICATIONS_SEND: 'notifications:send',
  // System settings & Audit
  SETTINGS_READ: 'settings:read',
  SETTINGS_UPDATE: 'settings:update',
  AUDIT_READ: 'audit:read',
};

const ALL_PERMISSIONS = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: ALL_PERMISSIONS,

  [ROLES.HOTEL_OWNER]: [
    PERMISSIONS.USERS_READ,
    PERMISSIONS.HOTELS_CREATE,
    PERMISSIONS.HOTELS_READ,
    PERMISSIONS.HOTELS_UPDATE,
    PERMISSIONS.HOTELS_DELETE,
    PERMISSIONS.ROOMS_CREATE,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.ROOMS_UPDATE,
    PERMISSIONS.ROOMS_DELETE,
    PERMISSIONS.BOOKINGS_CREATE,
    PERMISSIONS.BOOKINGS_READ,
    PERMISSIONS.BOOKINGS_UPDATE,
    PERMISSIONS.BOOKINGS_CANCEL,
    PERMISSIONS.BOOKINGS_CHECKIN,
    PERMISSIONS.BOOKINGS_CHECKOUT,
    PERMISSIONS.GUESTS_READ,
    PERMISSIONS.GUESTS_UPDATE,
    PERMISSIONS.PAYMENTS_READ,
    PERMISSIONS.PAYMENTS_CREATE,
    PERMISSIONS.PAYMENTS_REFUND,
    PERMISSIONS.STAFF_READ,
    PERMISSIONS.STAFF_MANAGE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.AI_TRIP_PLANNER,
    PERMISSIONS.AI_CHATBOT,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.NOTIFICATIONS_SEND,
    PERMISSIONS.SETTINGS_READ,
    PERMISSIONS.AUDIT_READ,
  ],

  [ROLES.HOTEL_MANAGER]: [
    PERMISSIONS.HOTELS_READ,
    PERMISSIONS.HOTELS_UPDATE,
    PERMISSIONS.ROOMS_CREATE,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.ROOMS_UPDATE,
    PERMISSIONS.BOOKINGS_CREATE,
    PERMISSIONS.BOOKINGS_READ,
    PERMISSIONS.BOOKINGS_UPDATE,
    PERMISSIONS.BOOKINGS_CANCEL,
    PERMISSIONS.BOOKINGS_CHECKIN,
    PERMISSIONS.BOOKINGS_CHECKOUT,
    PERMISSIONS.GUESTS_READ,
    PERMISSIONS.GUESTS_UPDATE,
    PERMISSIONS.PAYMENTS_READ,
    PERMISSIONS.PAYMENTS_REFUND,
    PERMISSIONS.STAFF_READ,
    PERMISSIONS.STAFF_MANAGE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.AI_CHATBOT,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.NOTIFICATIONS_SEND,
  ],

  [ROLES.RECEPTIONIST]: [
    PERMISSIONS.HOTELS_READ,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.BOOKINGS_CREATE,
    PERMISSIONS.BOOKINGS_READ,
    PERMISSIONS.BOOKINGS_UPDATE,
    PERMISSIONS.BOOKINGS_CHECKIN,
    PERMISSIONS.BOOKINGS_CHECKOUT,
    PERMISSIONS.GUESTS_READ,
    PERMISSIONS.GUESTS_UPDATE,
    PERMISSIONS.PAYMENTS_READ,
    PERMISSIONS.PAYMENTS_CREATE,
    PERMISSIONS.AI_CHATBOT,
    PERMISSIONS.NOTIFICATIONS_READ,
  ],

  [ROLES.HOTEL_STAFF]: [
    PERMISSIONS.HOTELS_READ,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.ROOMS_UPDATE,
    PERMISSIONS.BOOKINGS_READ,
    PERMISSIONS.NOTIFICATIONS_READ,
  ],

  [ROLES.GUEST]: [
    PERMISSIONS.HOTELS_READ,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.BOOKINGS_CREATE,
    PERMISSIONS.BOOKINGS_READ,
    PERMISSIONS.BOOKINGS_CANCEL,
    PERMISSIONS.PAYMENTS_READ,
    PERMISSIONS.PAYMENTS_CREATE,
    PERMISSIONS.AI_TRIP_PLANNER,
    PERMISSIONS.AI_CHATBOT,
    PERMISSIONS.NOTIFICATIONS_READ,
  ],
};

export const getPermissionsForRole = (role, customPermissions = []) => {
  const canonical = normalizeRole(role);
  const base = ROLE_PERMISSIONS[canonical] || ROLE_PERMISSIONS[ROLES.GUEST];
  if (!Array.isArray(customPermissions) || customPermissions.length === 0) {
    return base;
  }
  return Array.from(new Set([...base, ...customPermissions]));
};

export const hasPermission = (role, permission, customPermissions = []) => {
  const perms = getPermissionsForRole(role, customPermissions);
  return perms.includes(permission);
};
