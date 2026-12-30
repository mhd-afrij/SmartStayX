import test from 'node:test'
import assert from 'node:assert/strict'
import { publicBaseUrl } from '../utils/publicUrl.js'

const req = (host, protocol = 'http') => ({ protocol, get: (h) => (h.toLowerCase() === 'host' ? host : undefined) })

test('publicBaseUrl prefers configured PUBLIC_API_URL over Host header', () => {
  process.env.PUBLIC_API_URL = 'https://api.example.com/'
  assert.equal(publicBaseUrl(req('evil.com')), 'https://api.example.com')
  delete process.env.PUBLIC_API_URL
})

test('publicBaseUrl rejects malformed Host and ignores Host in production', () => {
  delete process.env.PUBLIC_API_URL
  assert.match(publicBaseUrl(req('evil.com/<script>')), /^http:\/\/localhost:/)
  const prev = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  assert.match(publicBaseUrl(req('evil.com')), /^http:\/\/localhost:/)
  process.env.NODE_ENV = prev
})
