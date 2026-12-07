const ProdukModel = require('../models/produkModel');
const config = require('../config');
const utils = require('../utils');
const { sanitasiTeks } = require('../middlewares/validateProduk');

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