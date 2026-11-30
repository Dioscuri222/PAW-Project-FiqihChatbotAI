// middlewares/validateProduk.js
// Validasi dan sanitasi input server-side untuk endpoint /api/produk.

function sanitasiTeks(nilai) {
  if (typeof nilai !== 'string') return '';
  return nilai
    .replace(/[\u0000-\u001F\u007F]/g, '') // buang karakter kontrol
    .replace(/\s+/g, ' ')
    .trim();
}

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

function validasiBodyProduk(req, res, next) {
  const body = req.body || {};
  const errors = [];

  const nama = sanitasiTeks(body.nama);
  const kategori = sanitasiTeks(body.kategori);
  const penulis = sanitasiTeks(body.penulis);
  const deskripsi = sanitasiTeks(body.deskripsi);
  const format = sanitasiTeks(body.format);

  if (typeof body.nama !== 'string' || nama.length < 3 || nama.length > 255) {
    errors.push('Nama produk wajib diisi (3–255 karakter).');
  }
  if (typeof body.kategori !== 'string' || kategori.length < 2 || kategori.length > 100) {
    errors.push('Kategori wajib diisi (2–100 karakter).');
  }
  if (typeof body.penulis !== 'string' || penulis.length < 2 || penulis.length > 150) {
    errors.push('Penulis/rujukan wajib diisi (2–150 karakter).');
  }
  if (typeof body.deskripsi !== 'string' || deskripsi.length < 10 || deskripsi.length > 2000) {
    errors.push('Deskripsi wajib diisi (10–2000 karakter).');
  }
  if (typeof body.format !== 'string' || format.length < 2 || format.length > 100) {
    errors.push('Format wajib diisi (2–100 karakter).');
  }

  const hargaNum = Number(body.harga);
  if (
    body.harga === undefined ||
    body.harga === null ||
    body.harga === '' ||
    typeof body.harga === 'boolean' ||
    !Number.isInteger(hargaNum) ||
    hargaNum < 0 ||
    hargaNum > 100_000_000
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
    stokNum < 0 ||
    stokNum > 100_000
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

module.exports = {
  sanitasiTeks,
  validasiIdProduk,
  validasiBodyProduk,
};
