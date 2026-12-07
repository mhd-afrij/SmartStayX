// approved roles — single source of truth for role validation
// frontend must never be trusted for role values; all authorization uses the database role
export const ROLES = {
  USER: 'user',
  OWNER: 'owner',
  ADMIN: 'admin',
};

// the three roles that are allowed to be set by trusted server-side processes
export const ALLOWED_ROLES = ['user', 'owner', 'admin'];

// validate a role string against the approved list
export const isValidRole = (role) => {
  if (!role || typeof role !== 'string') return false;
  return ALLOWED_ROLES.includes(role);
};