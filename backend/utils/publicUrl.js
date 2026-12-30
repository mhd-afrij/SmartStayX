// publicUrl.js — Trusted public base URL for links embedded in API responses/caches.
// Never derive it from a client-controlled Host header in production (cache/link poisoning).
const HOST_RE = /^[a-z0-9.-]+(:\d{1,5})?$/i

export const publicBaseUrl = (req) => {
  const configured = String(process.env.PUBLIC_API_URL || '').trim().replace(/\/+$/, '')
  if (configured) return configured
  const host = String(req.get('host') || '')
  if (process.env.NODE_ENV === 'production' || !HOST_RE.test(host)) {
    return `http://localhost:${process.env.PORT || 3000}`
  }
  return `${req.protocol === 'https' ? 'https' : 'http'}://${host}`
}
