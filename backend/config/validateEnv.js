// validateEnv.js — Centralized startup environment validation (never logs secret values).

export const REQUIRED_PRODUCTION_ENV_VARS = [
  'NODE_ENV',
  'APP_ENV',
  'MONGODB_URI',
  'REDIS_URL',
  'CLERK_SECRET_KEY',
  'CLERK_WEBHOOK_SECRET',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'AI_SERVICE_SECRET',
  'ML_SERVICE_SECRET',
  'PUBLIC_API_URL',
  'FRONTEND_URL',
]

const isValidHttpUrl = (raw) => {
  try {
    const parsed = new URL(String(raw || '').trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export const validateProductionEnv = (env = process.env) => {
  const nodeEnv = String(env.NODE_ENV || '').trim().toLowerCase()
  const isProduction = nodeEnv === 'production'

  const missing = REQUIRED_PRODUCTION_ENV_VARS.filter(
    (key) => !String(env[key] || '').trim()
  )

  const invalid = []
  if (isProduction) {
    const appEnv = String(env.APP_ENV || '').trim().toLowerCase()
    if (appEnv && !['production', 'prod', 'staging'].includes(appEnv)) {
      invalid.push('APP_ENV')
    }
    if (env.PUBLIC_API_URL && !isValidHttpUrl(env.PUBLIC_API_URL)) {
      invalid.push('PUBLIC_API_URL')
    }
    const origins = String(env.FRONTEND_URL || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (origins.length > 0 && origins.some((o) => !isValidHttpUrl(o))) {
      invalid.push('FRONTEND_URL')
    }
  }

  if (isProduction && (missing.length > 0 || invalid.length > 0)) {
    const parts = []
    if (missing.length > 0) parts.push(`missing: ${missing.join(', ')}`)
    if (invalid.length > 0) parts.push(`invalid: ${invalid.join(', ')}`)
    throw new Error(`Production environment validation failed (${parts.join('; ')})`)
  }

  return {
    valid: missing.length === 0 && invalid.length === 0,
    isProduction,
    missing,
    invalid,
  }
}

export default validateProductionEnv
