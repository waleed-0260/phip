const WINDOW_MS = 15 * 60 * 1000;
const WINDOW_SEC = Math.ceil(WINDOW_MS / 1000);
const memoryFallback = new Map();

function getKv() {
  const env = globalThis.__cfEnv || process.env;
  const kv = env && env.OTP_KV;
  if (kv && typeof kv.get === 'function' && typeof kv.put === 'function') return kv;
  return null;
}

function now() {
  return Date.now();
}

class CloudflareKvRateLimitStore {
  constructor(prefix) {
    this.prefix = prefix || 'rl';
    this.windowMs = WINDOW_MS;
    this.localKeys = false;
  }

  init(options) {
    if (options && options.windowMs) this.windowMs = options.windowMs;
  }

  key(key) {
    const windowId = Math.floor(now() / this.windowMs);
    return `${this.prefix}:${windowId}:${key}`;
  }

  async get(key) {
    const kv = getKv();
    const k = this.key(key);
    if (!kv) {
      const entry = memoryFallback.get(k);
      if (!entry || entry.resetTime <= now()) return undefined;
      return { totalHits: entry.totalHits, resetTime: new Date(entry.resetTime) };
    }
    const raw = await kv.get(k);
    if (!raw) return undefined;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.resetTime <= now()) return undefined;
      return { totalHits: parsed.totalHits, resetTime: new Date(parsed.resetTime) };
    } catch {
      return undefined;
    }
  }

  async increment(key) {
    const kv = getKv();
    const k = this.key(key);
    const windowMs = this.windowMs;
    const windowStart = Math.floor(now() / windowMs) * windowMs;
    const resetTime = windowStart + windowMs;
    const ttl = Math.max(60, Math.ceil((resetTime - now()) / 1000) + 30);
    if (!kv) {
      const existing = memoryFallback.get(k);
      const entry =
        existing && existing.resetTime > now()
          ? existing
          : { totalHits: 0, resetTime };
      entry.totalHits += 1;
      memoryFallback.set(k, entry);
      return { totalHits: entry.totalHits, resetTime: new Date(entry.resetTime) };
    }
    const raw = await kv.get(k);
    let totalHits = 0;
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.resetTime > now()) totalHits = Number(parsed.totalHits) || 0;
      } catch {}
    }
    totalHits += 1;
    await kv.put(k, JSON.stringify({ totalHits, resetTime }), { expirationTtl: ttl });
    return { totalHits, resetTime: new Date(resetTime) };
  }

  async decrement(key) {
    const kv = getKv();
    const k = this.key(key);
    if (!kv) {
      const entry = memoryFallback.get(k);
      if (entry && entry.totalHits > 0) entry.totalHits -= 1;
      return;
    }
    const current = await this.get(key);
    if (!current || current.totalHits <= 0) return;
    const resetTime = current.resetTime.getTime();
    const ttl = Math.max(60, Math.ceil((resetTime - now()) / 1000) + 30);
    await kv.put(
      k,
      JSON.stringify({ totalHits: current.totalHits - 1, resetTime }),
      { expirationTtl: ttl }
    );
  }

  async resetKey(key) {
    const kv = getKv();
    const k = this.key(key);
    if (!kv) {
      memoryFallback.delete(k);
      return;
    }
    await kv.delete(k);
  }
}

module.exports = { CloudflareKvRateLimitStore };
