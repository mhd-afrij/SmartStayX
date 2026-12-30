// gracefulShutdown.js — Idempotent, bounded-timeout HTTP/worker/DB/Redis shutdown coordinator.

export const createGracefulShutdown = ({
  getServer,
  stopWorkers,
  closeDatabase,
  closeRedis,
  logger = console,
  timeoutMs = 10000,
  exit = (code) => process.exit(code),
}) => {
  let shuttingDown = false

  return async (signal = 'SIGTERM') => {
    if (shuttingDown) {
      logger.warn?.(`Shutdown already in progress (ignored ${signal})`)
      return { ignored: true }
    }
    shuttingDown = true
    logger.info?.(`Received ${signal}; starting graceful shutdown`)

    let forceTimer = null
    let forced = false

    const forcePromise = new Promise((_, reject) => {
      forceTimer = setTimeout(() => {
        forced = true
        reject(new Error(`Graceful shutdown timed out after ${timeoutMs}ms`))
      }, timeoutMs)
      if (typeof forceTimer.unref === 'function') forceTimer.unref()
    })

    const runShutdown = async () => {
      const server = typeof getServer === 'function' ? getServer() : null
      if (server && typeof server.close === 'function') {
        await new Promise((resolve, reject) => {
          server.close((err) => (err ? reject(err) : resolve()))
        })
      }

      if (typeof stopWorkers === 'function') {
        await stopWorkers()
      }
      if (typeof closeDatabase === 'function') {
        await closeDatabase()
      }
      if (typeof closeRedis === 'function') {
        await closeRedis()
      }
    }

    try {
      await Promise.race([runShutdown(), forcePromise])
      if (forceTimer) clearTimeout(forceTimer)
      logger.info?.('Graceful shutdown completed cleanly')
      exit(0)
      return { ok: true, forced: false }
    } catch (err) {
      if (forceTimer) clearTimeout(forceTimer)
      logger.error?.(`Graceful shutdown failed: ${err.message}`)
      exit(1)
      return { ok: false, forced, error: err.message }
    }
  }
}

export default createGracefulShutdown
