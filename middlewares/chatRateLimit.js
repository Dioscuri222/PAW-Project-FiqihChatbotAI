// middlewares/chatRateLimit.js
// Rate limiter ringan berbasis sliding window per IP untuk melindungi kuota API AI.

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 20;
const MAX_TRACKED_IPS = 1000;

// Fungsi pembuat middleware rate limiter sliding window per IP.
// Menghitung jumlah request dalam rentang waktu tertentu dan menolak dengan HTTP 429 jika melebihi batas.
function createRateLimiter({ windowMs = DEFAULT_WINDOW_MS, max = DEFAULT_MAX_REQUESTS } = {}) {
  const hits = new Map();

  // Middleware yang dijalankan sebelum controller /api/chat (dilewati otomatis saat NODE_ENV=test).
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
    if (hits.size > MAX_TRACKED_IPS) {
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
  windowMs: Number(process.env.CHAT_RATE_WINDOW_MS) || DEFAULT_WINDOW_MS,
  max: Number(process.env.CHAT_RATE_MAX) || DEFAULT_MAX_REQUESTS,
});

module.exports = { createRateLimiter, chatRateLimit };
