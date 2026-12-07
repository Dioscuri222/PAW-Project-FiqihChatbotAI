// middlewares/chatRateLimit.js
// Rate limiter ringan berbasis sliding window per IP untuk melindungi kuota API AI.

function createRateLimiter({ windowMs = 60_000, max = 20 } = {}) {
  const hits = new Map();

  function limiter(req, res, next) {
    if (process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true') {
      return next();
    }

    const key = req.ip || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (hits.get(key) || []).filter((t) => t > cutoff);

    if (timestamps.length >= max) {
      return res.status(429).json({
        success: false,
        message: 'Terlalu banyak permintaan chat dalam waktu singkat. Silakan tunggu sebentar lalu coba lagi.',
      });
    }

    timestamps.push(now);
    hits.set(key, timestamps);

    // Pembersihan ringan agar Map tidak tumbuh terus-menerus
    if (hits.size > 1000) {
      for (const [k, arr] of hits.entries()) {
        if (!arr.some((t) => t > cutoff)) hits.delete(k);
      }
    }

    next();
  }

  limiter._reset = () => hits.clear();
  return limiter;
}

const chatRateLimit = createRateLimiter({
  windowMs: Number(process.env.CHAT_RATE_WINDOW_MS) || 60_000,
  max: Number(process.env.CHAT_RATE_MAX) || 20,
});

module.exports = { createRateLimiter, chatRateLimit };
