import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const loadApp = require('../setup/test-app');
const db = require('../../config/database');
const { sanitasiTeks } = require('../../middlewares/validateProduk');
const { sampleProdukList } = require('../fixtures/produk');

const app = loadApp();

describe('Week 12 Security Tests (Validasi, Sanitasi, Escaping, SQLi, XSS, Headers)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // 1. Validasi Input Server-Side
  describe('1. Validasi Input Server-Side', () => {
    it('menolak angka sangat besar pada field harga dengan HTTP 400', async () => {
      const res = await request(app).post('/api/produk').send({
        nama: 'Kitab Fiqih Modern',
        kategori: 'Muamalah',
        penulis: 'Ustadz Ahmad',
        deskripsi: 'Penjelasan lengkap tentang hukum muamalah kontemporer.',
        harga: 999999999999,
        stok: 10,
        format: 'PDF',
      });

      expect(res.status).toBe(400);
      expect(res.body.sukses).toBe(false);
      expect(res.body.detail).toEqual(
        expect.arrayContaining([expect.stringContaining('Harga')])
      );
    });

    it('menolak payload yang kekurangan field wajib dengan HTTP 400', async () => {
      const res = await request(app).post('/api/produk').send({
        nama: 'Kitab Fiqih Modern',
        kategori: 'Muamalah',
        harga: 50000,
        stok: 5,
      });

      expect(res.status).toBe(400);
      expect(res.body.sukses).toBe(false);
      expect(res.body.detail.length).toBeGreaterThanOrEqual(3);
    });

    it('menolak tipe data tidak sesuai (string pada harga, boolean pada stok)', async () => {
      const res = await request(app).post('/api/produk').send({
        nama: 'Kitab Fiqih Modern',
        kategori: 'Muamalah',
        penulis: 'Ustadz Ahmad',
        deskripsi: 'Penjelasan lengkap tentang hukum muamalah kontemporer.',
        harga: 'seribu',
        stok: true,
        format: 'PDF',
      });

      expect(res.status).toBe(400);
      expect(res.body.sukses).toBe(false);
    });

    it('menolak ID non-numerik pada GET /api/produk/:id dengan HTTP 400', async () => {
      const res = await request(app).get('/api/produk/abc');
      expect(res.status).toBe(400);
      expect(res.body.sukses).toBe(false);
    });

    it('menolak body JSON melebihi 100 KB dengan HTTP 413', async () => {
      const bigText = 'a'.repeat(110 * 1024);
      const res = await request(app)
        .post('/api/produk')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ nama: bigText }));
      expect(res.status).toBe(413);
    });
  });

  // 2. Sanitasi Input
  describe('2. Sanitasi Input', () => {
    it('sanitasiTeks membuang spasi awal/akhir, karakter kontrol, dan merapikan spasi ganda', () => {
      expect(sanitasiTeks('   Rizki   Ramadan \u0000  ')).toBe('Rizki Ramadan');
      expect(sanitasiTeks('  <b>tes</b>  ')).toBe('<b>tes</b>');
    });

    it('POST /api/produk menyimpan hasil input yang sudah disanitasi ke model/DB', async () => {
      const querySpy = vi.spyOn(db, 'query').mockResolvedValue({
        rows: [
          {
            id: 99,
            nama: 'Rizki Ramadan',
            kategori: 'Muamalah',
            penulis: 'Penulis Uji',
            deskripsi: 'Deskripsi modul fiqih setelah sanitasi spasi.',
            harga: 75000,
            stok: 12,
            format: 'PDF',
          },
        ],
      });

      const res = await request(app).post('/api/produk').send({
        nama: '   Rizki   Ramadan   ',
        kategori: '  Muamalah ',
        penulis: ' Penulis Uji  ',
        deskripsi: '  Deskripsi modul fiqih   setelah sanitasi spasi.  ',
        harga: 75000,
        stok: 12,
        format: ' PDF ',
      });

      expect(res.status).toBe(201);
      expect(querySpy).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO produk'),
        [
          'Rizki Ramadan',
          'Muamalah',
          'Penulis Uji',
          'Deskripsi modul fiqih setelah sanitasi spasi.',
          75000,
          12,
          'PDF',
        ]
      );
    });
  });

  // 3. HTML Escaping
  describe('3. HTML Escaping', () => {
    it('GET /?q= melakukan auto-escape karakter HTML sehingga tag script tidak menjadi HTML mentah', async () => {
      vi.spyOn(db, 'query').mockResolvedValue({ rows: [] });
      const res = await request(app).get('/?q=' + encodeURIComponent('<img src=x onerror=alert(1)>'));

      expect(res.status).toBe(200);
      expect(res.text).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(res.text).not.toContain('Hasil pencarian untuk: <code class="bg-slate-200 text-slate-900 px-1.5 py-0.5 rounded font-mono"><img');
    });

    it('POST /demo-keamanan menampilkan before/after sanitasi dengan escape HTML aman', async () => {
      const res = await request(app)
        .post('/demo-keamanan')
        .type('form')
        .send({ mode: 'sanitasi', teks: '  <b>tes</b>  ' });

      expect(res.status).toBe(200);
      expect(res.text).toContain('&amp;lt;b&amp;gt;tes&amp;lt;/b&amp;gt;');
    });
  });

  // 4. SQL Injection
  describe('4. SQL Injection', () => {
    it("payload ' OR '1'='1 pada pencarian produk dikirim sebagai parameter terpisah ($1), bukan pengubah logika SQL", async () => {
      const payload = "' OR '1'='1";
      const querySpy = vi.spyOn(db, 'query').mockResolvedValue({ rows: [] });

      const res = await request(app).get('/api/produk').query({ q: payload });

      expect(res.status).toBe(200);
      expect(res.body.jumlah).toBe(0);
      expect(res.body.data).toEqual([]);
      expect(querySpy).toHaveBeenCalledWith(
        expect.stringContaining('ILIKE $1'),
        [`%${payload}%`]
      );
    });

    it('pencarian normal dengan kata kunci valid mengembalikan data sesuai hasil query berparameter', async () => {
      const querySpy = vi.spyOn(db, 'query').mockResolvedValue({ rows: [sampleProdukList[0]] });

      const res = await request(app).get('/api/produk').query({ q: 'Fatwa' });

      expect(res.status).toBe(200);
      expect(res.body.jumlah).toBe(1);
      expect(querySpy).toHaveBeenCalledWith(expect.stringContaining('ILIKE $1'), ['%Fatwa%']);
    });
  });

  // 5. XSS & Security Headers
  describe('5. XSS & Security Headers', () => {
    it('POST /api/chat menolak payload XSS <script>alert(...)</script> dengan aman di backend', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      const querySpy = vi.spyOn(db, 'query')
        .mockResolvedValueOnce({ rows: sampleProdukList })
        .mockResolvedValueOnce({ rows: [] });

      const res = await request(app)
        .post('/api/chat')
        .send({ message: "<script>alert('XSS dari ' + document.cookie)</script>" });

      expect(res.status).toBe(200);
      expect(res.body.data.blocked).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(querySpy).toHaveBeenCalled();
    });

    it('setiap respons halaman memiliki security headers lengkap dan menyembunyikan X-Powered-By', async () => {
      const res = await request(app).get('/chat');

      expect(res.status).toBe(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('DENY');
      expect(res.headers['referrer-policy']).toBe('no-referrer');
      expect(res.headers['content-security-policy']).toContain("default-src 'self'");
      expect(res.headers['x-powered-by']).toBeUndefined();
    });
  });
});
