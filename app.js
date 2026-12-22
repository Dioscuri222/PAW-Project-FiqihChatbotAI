require('dotenv').config();
const express = require('express');
const path = require('path');
const config = require('./config/app');
const logger = require('./middlewares/logger');
const { securityHeaders } = require('./middlewares/securityHeaders');
const routes = require('./routes');

const app = express();
app.disable('x-powered-by');

// Konfigurasi View Engine (EJS)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware keamanan & parsing body dengan batas ukuran 100 KB
app.use(securityHeaders);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// Pasang Middleware Logger Request (Mencatat ke Terminal & logs/logger.md)
app.use(logger);

// Routing Aplikasi & API
app.use('/', routes);

// Middleware 404 Not Found Handler
app.use((req, res) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({
      sukses: false,
      pesan: 'Endpoint API tidak ditemukan',
      path: req.originalUrl,
    });
  }
  res.status(404).send('Halaman tidak ditemukan');
});

// Global Error Handler (batasi detail internal agar tidak bocor ke klien)
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({
      sukses: false,
      pesan: 'Ukuran data melebihi batas maksimum (100 KB).',
    });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      sukses: false,
      pesan: 'Format JSON tidak valid.',
    });
  }
  console.error('[server] Error tak terduga:', err);
  res.status(500).json({
    sukses: false,
    pesan: 'Terjadi kesalahan pada server.',
  });
});

// Menjalankan Server hanya saat file ini dijalankan langsung (bukan saat di-require oleh test)
if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`====================================================`);
    console.log(`  ${config.appTitle}`);
    console.log(`  Kelas: ${config.kelas} | Metode: ${config.metodePengembangan}`);
    console.log(`  Server aktif di http://localhost:${config.port}`);
    console.log(`====================================================`);
  });
  // Long polling hanya aktif pada proses aplikasi utama, tidak saat app diimpor oleh test.
  require('./services/telegramService').startPolling();
}

module.exports = app;
