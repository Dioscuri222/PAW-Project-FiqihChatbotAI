// utils/metrics.js
// Kolektor metrik performa in-memory (bounded sliding window) untuk endpoint /api/metrics.
const MAX_SAMPLES = 1000;

const state = {
  totalRequests: 0,
  error5xx: 0,
  statusCounts: {},
  durationsMs: [],
};

/**
 * Menghitung nilai persentil dari array angka durasi yang sudah diurutkan.
 * @param {number[]} sorted - Array durasi (ms) terurut menaik.
 * @param {number} p - Persentil antara 0 dan 100 (mis. 50, 95, 99).
 * @returns {number} Nilai persentil dibulatkan 2 angka desimal.
 */
function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  const clamped = Math.max(0, Math.min(sorted.length - 1, idx));
  return Number(sorted[clamped].toFixed(2));
}

/**
 * Mencatat satu permintaan HTTP yang telah selesai diproses.
 * @param {number} statusCode - Kode status HTTP respons.
 * @param {number} durationMs - Durasi pemrosesan request dalam milidetik.
 * @returns {void}
 */
function recordRequest(statusCode, durationMs) {
  state.totalRequests += 1;
  const key = String(statusCode);
  state.statusCounts[key] = (state.statusCounts[key] || 0) + 1;
  if (statusCode >= 500) state.error5xx += 1;

  state.durationsMs.push(durationMs);
  if (state.durationsMs.length > MAX_SAMPLES) {
    state.durationsMs.shift();
  }
}

/**
 * Mengembalikan ringkasan metrik performa, status HTTP, persentil latensi, dan penggunaan memori.
 * @returns {object} Snapshot metrik server saat ini.
 */
function getMetricsSnapshot() {
  const sorted = [...state.durationsMs].sort((a, b) => a - b);
  const mem = process.memoryUsage();
  const toMB = (bytes) => Number((bytes / (1024 * 1024)).toFixed(2));

  return {
    totalRequests: state.totalRequests,
    error5xx: state.error5xx,
    statusCounts: { ...state.statusCounts },
    sampleCount: sorted.length,
    latencyMs: {
      p50: percentile(sorted, 50),
      p95: percentile(sorted, 95),
      p99: percentile(sorted, 99),
    },
    uptimeSeconds: Math.round(process.uptime()),
    memoryMB: {
      rss: toMB(mem.rss),
      heapUsed: toMB(mem.heapUsed),
      heapTotal: toMB(mem.heapTotal),
    },
    timestamp: new Date().toISOString(),
  };
}

/**
 * Mengosongkan metrik in-memory (digunakan oleh unit test).
 * @returns {void}
 */
function resetMetrics() {
  state.totalRequests = 0;
  state.error5xx = 0;
  state.statusCounts = {};
  state.durationsMs = [];
}

module.exports = {
  recordRequest,
  getMetricsSnapshot,
  resetMetrics,
  percentile,
};
