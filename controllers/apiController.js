const ProdukModel = require('../models/produkModel');
const config = require('../config');
const { sanitasiTeks } = require('../middlewares/validateProduk');

exports.status = (req, res) => {
  res.json({
    status: 'ok',
    aplikasi: config.appTitle,
    kelas: config.kelas,
    metodePengembangan: config.metodePengembangan,
    versi: config.versi,
    uptimeDetik: Math.round(process.uptime()),
    waktuServer: new Date().toISOString(),
  });
};

exports.produk = async (req, res) => {
  try {
    const q = sanitasiTeks(req.query && req.query.q).slice(0, 100);
    const data = q ? await ProdukModel.search(q) : await ProdukModel.getAll();
    if (req.query.format === 'array') return res.json(data);
    res.json({ sukses: true, jumlah: data.length, data });
  } catch (err) {
    console.error('[api] Gagal mengambil produk:', err);
    res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server.' });
  }
};

exports.getProdukById = async (req, res) => {
  try {
    const data = await ProdukModel.getById(req.params.id);
    data ? res.json(data) : res.status(404).json({ pesan: 'Tidak ditemukan' });
  } catch (err) {
    console.error('[api] Gagal mengambil detail produk:', err);
    res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server.' });
  }
};

exports.createProduk = async (req, res) => {
  try {
    const newData = await ProdukModel.create(req.body);
    res.status(201).json({ sukses: true, data: newData });
  } catch (err) {
    console.error('[api] Gagal membuat produk:', err);
    res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server.' });
  }
};

exports.updateProduk = async (req, res) => {
  try {
    const updatedData = await ProdukModel.update(req.params.id, req.body);
    if (!updatedData) return res.status(404).json({ sukses: false, pesan: 'Tidak ditemukan' });
    res.json({ sukses: true, data: updatedData });
  } catch (err) {
    console.error('[api] Gagal memperbarui produk:', err);
    res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server.' });
  }
};

exports.deleteProduk = async (req, res) => {
  try {
    const deletedCount = await ProdukModel.delete(req.params.id);
    if (deletedCount === 0) return res.status(404).json({ sukses: false, pesan: 'Tidak ditemukan' });
    res.json({ sukses: true, pesan: 'Data dihapus' });
  } catch (err) {
    console.error('[api] Gagal menghapus produk:', err);
    res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server.' });
  }
};