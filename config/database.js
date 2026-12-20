// config/database.js
// Membuat pool koneksi PostgreSQL menggunakan kredensial dari file .env.
const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

pool.on('error', (err) => {
  console.error('[DB] Koneksi idle terputus:', err.message);
});

module.exports = pool;