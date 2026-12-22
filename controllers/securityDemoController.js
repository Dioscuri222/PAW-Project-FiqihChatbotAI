// controllers/securityDemoController.js
// Halaman praktikum lokal untuk mendemonstrasikan Sanitasi Input (before vs after)
// dan perbandingan HTML Escaping EJS (<%= %> vs <%- %>).
const config = require('../config/app');
const { sanitasiTeks } = require('../middlewares/validateProduk');

function escapeHtml(teks) {
  return String(teks || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

exports.page = (req, res) => {
  res.render('demo-keamanan', {
    judul: `${config.appName} - Lab Keamanan (Sanitasi & HTML Escaping)`,
    config,
    sanitasiInput: null,
    escapeInput: null,
  });
};

exports.submit = (req, res) => {
  const mode = req.body && req.body.mode;

  let sanitasiInput = null;
  let escapeInput = null;

  if (mode === 'sanitasi') {
    const raw = typeof req.body.teks === 'string' ? req.body.teks : '';
    const trimmed = sanitasiTeks(raw);
    const escaped = escapeHtml(trimmed);
    sanitasiInput = {
      raw,
      trimmed,
      escaped,
      rawLength: raw.length,
      trimmedLength: trimmed.length,
    };
  }

  if (mode === 'escape') {
    const rawPayload = typeof req.body.payload === 'string' ? req.body.payload : '';
    escapeInput = rawPayload.slice(0, 500);
  }

  res.render('demo-keamanan', {
    judul: `${config.appName} - Lab Keamanan (Sanitasi & HTML Escaping)`,
    config,
    sanitasiInput,
    escapeInput,
  });
};
