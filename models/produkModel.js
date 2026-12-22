// models/produkModel.js
// Layer akses data PostgreSQL untuk tabel `produk` menggunakan query berparameter ($1..$8).
const db = require('../config/database');

const ProdukModel = {
  /**
   * Mengambil seluruh data modul produk dari database.
   * @returns {Promise<Array<object>>} Daftar modul produk.
   */
  async getAll() {
    const result = await db.query('SELECT * FROM produk');
    return result.rows;
  },

  /**
   * Mencari modul produk berdasarkan kata kunci pada nama, kategori, penulis, atau deskripsi.
   * @param {string} kataKunci - Kata kunci pencarian yang sudah disanitasi.
   * @returns {Promise<Array<object>>} Daftar modul produk yang cocok.
   */
  async search(kataKunci) {
    const escaped = String(kataKunci || '').trim().replace(/[\\%_]/g, '\\$&');
    const pola = `%${escaped}%`;
    const result = await db.query(
      "SELECT * FROM produk WHERE nama ILIKE $1 ESCAPE '\\' OR kategori ILIKE $1 ESCAPE '\\' OR penulis ILIKE $1 ESCAPE '\\' OR deskripsi ILIKE $1 ESCAPE '\\' ORDER BY id ASC",
      [pola]
    );
    return result.rows;
  },

  /**
   * Mengambil satu modul produk berdasarkan ID.
   * @param {number} id - ID produk.
   * @returns {Promise<object|undefined>} Data produk atau undefined jika tidak ditemukan.
   */
  async getById(id) {
    const result = await db.query('SELECT * FROM produk WHERE id = $1', [id]);
    return result.rows[0];
  },

  /**
   * Menyimpan modul produk baru ke tabel `produk`.
   * @param {{ nama: string, kategori: string, penulis: string, deskripsi: string, harga: number, stok: number, format: string }} data - Payload produk tervalidasi.
   * @returns {Promise<object>} Baris produk yang baru disimpan.
   */
  async create(data) {
    const result = await db.query(
      'INSERT INTO produk (nama, kategori, penulis, deskripsi, harga, stok, format) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
      [data.nama, data.kategori, data.penulis, data.deskripsi, data.harga, data.stok, data.format]
    );
    return result.rows[0];
  },

  /**
   * Memperbarui data modul produk berdasarkan ID.
   * @param {number} id - ID produk yang diperbarui.
   * @param {{ nama: string, kategori: string, penulis: string, deskripsi: string, harga: number, stok: number, format: string }} data - Payload produk tervalidasi.
   * @returns {Promise<object|undefined>} Baris produk terbaru atau undefined jika ID tidak ada.
   */
  async update(id, data) {
    const result = await db.query(
      'UPDATE produk SET nama=$1, kategori=$2, penulis=$3, deskripsi=$4, harga=$5, stok=$6, format=$7 WHERE id=$8 RETURNING *',
      [data.nama, data.kategori, data.penulis, data.deskripsi, data.harga, data.stok, data.format, id]
    );
    return result.rows[0];
  },

  /**
   * Menghapus satu modul produk berdasarkan ID.
   * @param {number} id - ID produk yang dihapus.
   * @returns {Promise<number>} Jumlah baris yang terhapus (0 atau 1).
   */
  async delete(id) {
    const result = await db.query('DELETE FROM produk WHERE id = $1', [id]);
    return result.rowCount;
  },
};

module.exports = ProdukModel;
