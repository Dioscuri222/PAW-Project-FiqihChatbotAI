// middlewares/validateProduk.js
// Validasi dan sanitasi input server-side untuk endpoint /api/produk.

const LIMITS = {
  nama: { min: 3, max: 255 },
  kategori: { min: 2, max: 100 },
  penulis: { min: 2, max: 150 },
  deskripsi: { min: 10, max: 2000 },
  format: { min: 2, max: 100 },
  harga: { min: 0, max: 100_000_000 },
  stok: { min: 0, max: 100_000 },
};

// Membersihkan karakter kontrol dan merapikan spasi ganda sebelum input dipakai atau disimpan.
function sanitasiTeks(nilai) {
  if (typeof nilai !== 'string') return '';
  return nilai
    .replace(/[\u0000-\u001F\u007F]/g, '') // buang karakter kontrol
    .replace(/\s+/g, ' ')
    .trim();
}

// Memastikan parameter :id berupa bilangan bulat positif sebelum masuk ke query database.
function validasiIdProduk(req, res, next) {
  const raw = String(req.params.id || '').trim();
  if (!/^[1-9]\d{0,8}$/.test(raw)) {
    return res.status(400).json({
      sukses: false,
      pesan: 'ID produk harus berupa bilangan bulat positif.',
    });
  }
  req.params.id = Number(raw);
  next();
}

// Memvalidasi dan menyanitasi body POST/PUT /api/produk agar data tidak valid ditolak dengan HTTP 400.
function validasiBodyProduk(req, res, next) {
  const body = req.body || {};
  const errors = [];

  const nama = sanitasiTeks(body.nama);
  const kategori = sanitasiTeks(body.kategori);
  const penulis = sanitasiTeks(body.penulis);
  const deskripsi = sanitasiTeks(body.deskripsi);
  const format = sanitasiTeks(body.format);

  if (typeof body.nama !== 'string' || nama.length < LIMITS.nama.min || nama.length > LIMITS.nama.max) {
    errors.push(`Nama produk wajib diisi (${LIMITS.nama.min}–${LIMITS.nama.max} karakter).`);
  }
  if (typeof body.kategori !== 'string' || kategori.length < LIMITS.kategori.min || kategori.length > LIMITS.kategori.max) {
    errors.push(`Kategori wajib diisi (${LIMITS.kategori.min}–${LIMITS.kategori.max} karakter).`);
  }
  if (typeof body.penulis !== 'string' || penulis.length < LIMITS.penulis.min || penulis.length > LIMITS.penulis.max) {
    errors.push(`Penulis/rujukan wajib diisi (${LIMITS.penulis.min}–${LIMITS.penulis.max} karakter).`);
  }
  if (typeof body.deskripsi !== 'string' || deskripsi.length < LIMITS.deskripsi.min || deskripsi.length > LIMITS.deskripsi.max) {
    errors.push(`Deskripsi wajib diisi (${LIMITS.deskripsi.min}–${LIMITS.deskripsi.max} karakter).`);
  }
  if (typeof body.format !== 'string' || format.length < LIMITS.format.min || format.length > LIMITS.format.max) {
    errors.push(`Format wajib diisi (${LIMITS.format.min}–${LIMITS.format.max} karakter).`);
  }

  const hargaNum = Number(body.harga);
  if (
    body.harga === undefined ||
    body.harga === null ||
    body.harga === '' ||
    typeof body.harga === 'boolean' ||
    !Number.isInteger(hargaNum) ||
    hargaNum < LIMITS.harga.min ||
    hargaNum > LIMITS.harga.max
  ) {
    errors.push('Harga harus berupa bilangan bulat antara 0 dan 100.000.000.');
  }

  const stokNum = Number(body.stok);
  if (
    body.stok === undefined ||
    body.stok === null ||
    body.stok === '' ||
    typeof body.stok === 'boolean' ||
    !Number.isInteger(stokNum) ||
    stokNum < LIMITS.stok.min ||
    stokNum > LIMITS.stok.max
  ) {
    errors.push('Stok harus berupa bilangan bulat antara 0 dan 100.000.');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      sukses: false,
      pesan: 'Validasi input gagal.',
      detail: errors,
    });
  }

  req.body = {
    nama,
    kategori,
    penulis,
    deskripsi,
    harga: hargaNum,
    stok: stokNum,
    format,
  };
  next();
}

/**
 * Mengambil dan menyanitasi query pencarian `?q=` dengan batas 100 karakter.
 * @param {import('express').Request} req - Objek request Express.
 * @returns {string} Kata kunci pencarian yang sudah dibersihkan.
 */
function parseSearchQuery(req) {
  return sanitasiTeks(req && req.query && req.query.q).slice(0, 100);
}

module.exports = {
  sanitasiTeks,
  parseSearchQuery,
  validasiIdProduk,
  validasiBodyProduk,
};
