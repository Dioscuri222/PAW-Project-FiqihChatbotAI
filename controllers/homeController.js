// controllers/homeController.js
// Merender halaman utama (/) beserta daftar produk dan filter pencarian ?q=.
const ProdukModel = require('../models/produkModel');
const config = require('../config/app');
const utils = require('../utils/formatter');
const { sanitasiTeks } = require('../middlewares/validateProduk');

// GET /: ambil daftar produk (difilter jika ada ?q=) lalu kirim ke template index.ejs.
exports.index = async (req, res) => {
  try {
    const q = sanitasiTeks(req.query && req.query.q).slice(0, 100);
    const produk = q ? await ProdukModel.search(q) : await ProdukModel.getAll();

    const viewData = {
      judul: `${config.appName} - Asisten Fiqih Kontemporer & Modul Fatwa`,
      config,
      produk,
      utils,
    };
    if (q) viewData.q = q;

    res.render('index', viewData);
  } catch (err) {
    console.error('[home] Gagal memuat halaman:', err);
    res.status(500).send('Gagal memuat halaman.');
  }
};