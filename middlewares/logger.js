// middlewares/logger.js
// Mencatat setiap HTTP request beserta X-Request-Id ke terminal, file logs/logger.md, dan metrik performa.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const config = require('../config/app');
const utils = require('../utils/formatter');
const metrics = require('../utils/metrics');

const logPath = path.join(config.logDir, config.logFile);

// Siapkan folder logs dan header tabel Markdown jika belum tersedia
fs.mkdirSync(config.logDir, { recursive: true });
if (!fs.existsSync(logPath)) {
  fs.writeFileSync(
    logPath,
    '# Log Request — FiqihAI\n\n' +
      '| Timestamp (ISO) | Request ID | Method | Endpoint / URL | HTTP Status | Durasi | IP Client |\n' +
      '|---|---|---|---|---|---|---|\n'
  );
}

// Escape karakter "|" serta hapus newline agar format tabel Markdown tidak rusak
const escapeMarkdown = (text) =>
  String(text).replace(/[\r\n]+/g, ' ').replace(/\|/g, '%7C');

const MAX_LOG_BYTES = 5 * 1024 * 1024; // batas 5 MB agar file log tidak membengkak tanpa batas

/**
 * Mengambil atau membuat ID request aman (huruf, angka, dash, underscore; maks 64 karakter).
 * @param {import('express').Request} req - Objek request Express.
 * @returns {string} ID unik untuk melacak request.
 */
function resolveRequestId(req) {
  const incoming = req && req.headers && req.headers['x-request-id'];
  if (typeof incoming === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(incoming)) {
    return incoming;
  }
  return `req-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * Middleware pencatat request dan kolektor metrik; dieksekusi saat event `finish`.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi lanjut middleware.
 * @returns {void}
 */
module.exports = (req, res, next) => {
  const waktuMulai = process.hrtime.bigint();
  const requestId = resolveRequestId(req);
  req.requestId = requestId;
  if (typeof res.setHeader === 'function') {
    res.setHeader('X-Request-Id', requestId);
  }

  // Catat saat response selesai dikirimkan agar status dan durasi akhir akurat
  res.on('finish', () => {
    const durasiMs = Number(process.hrtime.bigint() - waktuMulai) / 1e6;
    const timestampISO = new Date().toISOString();

    metrics.recordRequest(res.statusCode, durasiMs);

    // 1. Tampilkan log di terminal backend (kompatibel Week 7 + request_id terstruktur Week 15)
    const logConsole = `${utils.formatLogTerminal(req.method, req.originalUrl, res.statusCode, durasiMs)} [request_id=${requestId}]`;
    console.log(logConsole);

    // 2. Simpan rekaman log ke logs/logger.md (jaga batas ukuran berkas)
    try {
      if (fs.existsSync(logPath) && fs.statSync(logPath).size > MAX_LOG_BYTES) return;
    } catch (err) {
      if (err.code !== 'ENOENT') console.error('Gagal memeriksa ukuran file log:', err.message);
    }

    const logBaris =
      `| ${timestampISO} | ${escapeMarkdown(requestId)} | ${req.method} | ${escapeMarkdown(req.originalUrl)} ` +
      `| ${res.statusCode} | ${durasiMs.toFixed(1)} ms | ${escapeMarkdown(req.ip)} |\n`;

    fs.appendFile(logPath, logBaris, (err) => {
      if (err) console.error('Gagal menulis log ke file:', err.message);
    });
  });

  next();
};
