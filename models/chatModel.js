// models/chatModel.js
// Mengambil data katalog dan potongan kitab dari database sebagai konteks AI (default Top-5 chunk).
const db = require('../config/database');
const ProdukModel = require('./produkModel');

const MAX_QUERY_TOKENS = 8;
const SCORE_WEIGHTS = {
  exactMatch: 100,
  maxTermFreq: 50,
  sourceNameMatch: 30,
};

const STOPWORDS = new Set([
  'yang', 'dan', 'atau', 'di', 'ke', 'dari', 'untuk', 'dengan', 'apa', 'apakah', 'bagaimana',
  'bolehkah', 'adalah', 'ini', 'itu', 'saya', 'aku', 'kamu', 'anda', 'ada', 'tidak', 'bisa',
  'hukum', 'hukumnya', 'dalam', 'pada', 'saja', 'tentang', 'mengenai', 'kah', 'jika', 'kalau',
  'seperti', 'para', 'menurut', 'buku', 'kitab', 'modul', 'katalog', 'referensi', 'rujukan',
  'tersedia', 'aplikasi', 'daftar', 'berapa', 'siapa', 'kapan', 'dimana', 'mengapa', 'kenapa',
  'sebutkan', 'jelaskan', 'tolong', 'coba',
]);

// Variasi ejaan yang umum pada literatur fiqih (satu kelompok = kata yang sama)
const VARIAN = [
  ['sholat', 'shalat', 'salat', 'solat'],
  ['wudhu', 'wudu', 'wudlu'],
  ['tayamum', 'tayammum'],
  ['zakat', 'zakah'],
  ['profesi', 'pencarian', 'penghasilan', 'gaji'],
  ['maqashid', 'maqasid', 'maqoshid'],
  ['puasa', 'shaum', 'shiyam', 'saum'],
  ['haid', 'haidh', 'haidl'],
  ['fiqih', 'fikih', 'fiqh'],
  ['hadis', 'hadits'],
  ['syariah', 'syariat', 'shariah'],
  ['qardhawi', 'qaradhawi', 'qaradawi', 'qardawi'],
  ['jenazah', 'janazah'],
  ['thaharah', 'taharah', 'tahaarah'],
  ['sedekah', 'shadaqah', 'sadaqah'],
  ['rukun', 'pilar'],
  ['syahadat', 'syahadah'],
  ['muamalah', 'muamalat'],
  ['nikah', 'pernikahan', 'menikah'],
  ['waris', 'warisan', 'faraid', 'mawarits'],
];
// Memperluas satu kata ke daftar variasi ejaan fiqihnya (mis. shalat -> sholat, salat).
function perluasVarian(token) {
  const grup = VARIAN.find((g) => g.includes(token));
  return grup || [token];
}

// Memecah kalimat menjadi kata kunci bersih (huruf kecil, buang tanda baca & stopword).
function tokenize(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\u00C0-\u024F\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

// Menghitung berapa kata kunci yang cocok pada judul, kategori, penulis, dan deskripsi produk.
function score(row, tokens) {
  const hay = [row.nama, row.kategori, row.penulis, row.deskripsi].join(' ').toLowerCase();
  return tokens.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
}

const ChatModel = {
  tokenize,

  // Daftar seluruh modul/buku di katalog (dipakai untuk pertanyaan "apa saja yang tersedia?")
  async getCatalog() {
    return ProdukModel.getAll();
  },

  // Top-3 modul katalog yang paling relevan dengan pertanyaan
  async searchCatalog(message, limit = 3) {
    const tokens = tokenize(message);
    const rows = await ProdukModel.getAll();
    const hasil = rows
      .map((r) => ({ row: r, skor: score(r, tokens) }))
      .filter((x) => x.skor > 0)
      .sort((a, b) => b.skor - a.skor)
      .slice(0, limit)
      .map((x) => x.row);
    return { rows, hasil };
  },

  // Daftar judul kitab/dokumen yang benar-benar memiliki isi teks di tabel fatwa_chunk
  async getChunkSources() {
    try {
      const res = await db.query('SELECT DISTINCT sumber FROM fatwa_chunk ORDER BY sumber ASC');
      return res.rows.map((r) => r.sumber);
    } catch (err) {
      if (err.code === '42P01') return [];
      throw err;
    }
  },

  // Potongan teks buku (chunk) dengan nomor halaman; skema ada di database/schema.sql.
  // Mengembalikan [] jika tabel fatwa_chunk belum dibuat.
  async searchChunks(message, limit = 5) {
    // Tambahkan bentuk tanpa awalan (berwudhu -> wudhu) agar pencarian lebih longgar
    const dasar = tokenize(message).slice(0, MAX_QUERY_TOKENS);
    const tokens = [...new Set(dasar.flatMap(perluasVarian).flatMap((t) => {
      const tanpa = t.replace(/^(ber|ter|meng|men|mem|me|di|ke|pe)/, '');
      return tanpa.length > 3 && tanpa !== t ? [t, tanpa] : [t];
    }))];
    if (!tokens.length) return [];
    try {
      // Skor: kecocokan unik + frekuensi term (dibatasi) + kecocokan nama file sumber.
      const kemunculan = tokens.map((_, i) =>
        `LEAST(${SCORE_WEIGHTS.maxTermFreq}, (LENGTH(isi) - LENGTH(REPLACE(LOWER(isi), LOWER($${i + 1}), ''))) / LENGTH($${i + 1}))`
      );
      const cocok = tokens.map((_, i) => `(CASE WHEN isi ILIKE '%' || $${i + 1} || '%' THEN ${SCORE_WEIGHTS.exactMatch} ELSE 0 END)`);
      const namaFile = tokens.map((_, i) => `(CASE WHEN sumber ILIKE '%' || $${i + 1} || '%' THEN ${SCORE_WEIGHTS.sourceNameMatch} ELSE 0 END)`);
      const skor = [...cocok, ...kemunculan, ...namaFile].join(' + ');
      const filter = tokens.map((_, i) => `isi ILIKE '%' || $${i + 1} || '%'`).join(' OR ');
      const res = await db.query(
        `SELECT sumber, halaman, isi, (${skor}) AS skor FROM fatwa_chunk
         WHERE ${filter} ORDER BY skor DESC, id LIMIT ${Number(limit)}`,
        tokens
      );
      return res.rows;
    } catch (err) {
      if (err.code === '42P01') return []; // tabel belum ada
      throw err;
    }
  },
};

module.exports = ChatModel;
