// cache.js — Redis-backed cache for rarely-changing reference data with in-memory fallback.
import getRedis from "./redisClient.js";

const memoryCache = new Map();
const MAX_MEMORY_ENTRIES = 200;

const readMemory = (key) => {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value;
};

const writeMemory = (key, value, ttlSeconds) => {
  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey !== undefined) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1000,
  });
};

export async function getOrSetCache(key, ttlSeconds, fetcher) {
  const redis = getRedis();
  if (redis) {
    try {
      const cached = await redis.get(key);
      if (cached !== null) return JSON.parse(cached);
    } catch {
      // Fall through to memory/fetcher
    }
  } else {
    const mem = readMemory(key);
    if (mem !== null) return mem;
  }

  const fresh = await fetcher();
  if (fresh === undefined) return fresh;

  if (redis) {
    try {
      await redis.set(key, JSON.stringify(fresh), "EX", Math.max(1, ttlSeconds));
    } catch {
      // Non-fatal
    }
  } else {
    writeMemory(key, fresh, ttlSeconds);
  }
  return fresh;
}

export async function invalidateCache(...keysOrPrefixes) {
  const targets = keysOrPrefixes.filter(Boolean).map(String);
  if (!targets.length) return;

  for (const key of Array.from(memoryCache.keys())) {
    if (targets.some((t) => (t.endsWith("*") ? key.startsWith(t.slice(0, -1)) : key === t))) {
      memoryCache.delete(key);
    }
  }

  const redis = getRedis();
  if (!redis) return;
  try {
    for (const target of targets) {
      if (target.endsWith("*")) {
        let cursor = "0";
        do {
          const [nextCursor, keys] = await redis.scan(cursor, "MATCH", target, "COUNT", 50);
          cursor = nextCursor;
          if (keys.length) await redis.del(...keys);
        } while (cursor !== "0");
      } else {
        await redis.del(target);
      }
    }
  } catch {
    // Non-fatal
  }
}

export function clearMemoryCache() {
  memoryCache.clear();
}
