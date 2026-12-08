// aiService.test.js - the Python AI service bridge must never break the chat flow.
import test from 'node:test'
import assert from 'node:assert/strict'

import { askGeminiService, normalizeLocale } from '../services/aiService.js'

const withEnv = async (vars, run) => {
  const saved = {}
  for (const [key, value] of Object.entries(vars)) {
    saved[key] = process.env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  try {
    return await run()
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

const stubFetch = async (impl, run) => {
  const original = globalThis.fetch
  globalThis.fetch = impl
  try {
    return await run()
  } finally {
    globalThis.fetch = original
  }
}

test('askGeminiService returns null when AI_SERVICE_URL is not configured', async () => {
  await withEnv({ AI_SERVICE_URL: undefined }, async () => {
    assert.equal(await askGeminiService({ message: 'hello' }), null)
  })
})

test('askGeminiService forwards the locale, conversation and Clerk token', async () => {
  await withEnv({ AI_SERVICE_URL: 'http://ai.test/', AI_SERVICE_SECRET: 's3cret' }, async () => {
    let captured
    const answer = await stubFetch(
      async (url, init) => {
        captured = { url, init }
        return new Response(JSON.stringify({ answer: 'Vanakkam' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      },
      () => askGeminiService({ message: 'hi', locale: 'ta', conversationId: 'c1', authToken: 'clerk-token' })
    )

    assert.equal(answer, 'Vanakkam')
    assert.equal(captured.url, 'http://ai.test/api/v1/chat')
    assert.equal(captured.init.headers['X-AI-Service-Key'], 's3cret')

    const body = JSON.parse(captured.init.body)
    assert.equal(body.locale, 'ta')
    assert.equal(body.conversation_id, 'c1')
    assert.equal(body.auth_token, 'clerk-token')
  })
})

test('askGeminiService swallows upstream failures so the rule reply survives', async () => {
  await withEnv({ AI_SERVICE_URL: 'http://ai.test' }, async () => {
    const serverError = await stubFetch(
      async () => new Response(JSON.stringify({ detail: 'busy' }), { status: 503 }),
      () => askGeminiService({ message: 'hi' })
    )
    assert.equal(serverError, null)

    const networkDown = await stubFetch(
      async () => {
        throw new Error('ECONNREFUSED')
      },
      () => askGeminiService({ message: 'hi' })
    )
    assert.equal(networkDown, null)
  })
})

test('normalizeLocale still clamps unknown values to English', () => {
  assert.equal(normalizeLocale('TA'), 'ta')
  assert.equal(normalizeLocale('xx'), 'en')
})
