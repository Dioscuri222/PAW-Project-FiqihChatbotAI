// controllers/monitoringController.js
// Endpoint observability: liveness (/health), readiness database (/ready), dan metrik (/api/metrics).
const config = require('../config/app');
const db = require('../config/database');
const metrics = require('../utils/metrics');

/**
 * GET /health: memeriksa apakah proses server aktif dan dapat merespons request.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @returns {void}
 */
exports.health = (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: config.appName,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};

/**
 * GET /ready: memeriksa kesiapan server dan koneksi aktif ke PostgreSQL.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @returns {Promise<void>}
 */
exports.ready = async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.status(200).json({
      status: 'ready',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[monitoring] Database tidak siap:', err.message);
    res.status(503).json({
      status: 'not_ready',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
};

/**
 * GET /api/metrics: mengembalikan ringkasan metrik performa (p50/p95/p99, total, status, memori).
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @returns {void}
 */
exports.metrics = (req, res) => {
  res.status(200).json(metrics.getMetricsSnapshot());
};
