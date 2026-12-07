import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const db = require('../../../config/database');
const ChatModel = require('../../../models/chatModel');
const validateChatInput = require('../../../middlewares/validateChatInput');
const { createRateLimiter } = require('../../../middlewares/chatRateLimit');
const {
  bersihkan,
  pecah,
  ambilSumberMarkdown,
  bacaHalamanMarkdown,
} = require('../../../scripts/importPdf');
const loadApp = require('../../setup/test-app');

const app = loadApp();

describe('Audit Regression Tests (Guardrail, Rate Limit, Import Parser, Security Gate)', () => {
  const origNodeEnv = process.env.NODE_ENV;
  const origDemoFlag = process.env.ENABLE_SECURITY_DEMO;
  const origRateFlag = process.env.ENABLE_RATE_LIMIT_IN_TEST;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env.NODE_ENV = origNodeEnv;
    if (origDemoFlag === undefined) delete process.env.ENABLE_SECURITY_DEMO;
    else process.env.ENABLE_SECURITY_DEMO = origDemoFlag;
    if (origRateFlag === undefined) delete process.env.ENABLE_RATE_LIMIT_IN_TEST;
    else process.env.ENABLE_RATE_LIMIT_IN_TEST = origRateFlag;
  });

  it('validateChatInput meloloskan pertanyaan dari kitab fatwa_chunk meski tidak ada di regex TOPIK', async () => {
    vi.spyOn(ChatModel, 'searchCatalog').mockResolvedValue({ rows: [], hasil: [] });
    vi.spyOn(ChatModel, 'searchChunks').mockResolvedValue([
      { sumber: 'Buku-HIMPUNAN-FATWA-MUI-TENTANG-HAJI_2025.pdf', halaman: 12, isi: 'Syarat sah thawaf dan sai...' },
    ]);

    const req = { body: { message: 'Apa syarat sah thawaf dan sai?' } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    await validateChatInput(req, res, next);

    expect(ChatModel.searchChunks).toHaveBeenCalledWith('Apa syarat sah thawaf dan sai?', 1);
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.json).not.toHaveBeenCalled();
  });

  it('validateChatInput mengembalikan klarifikasi ramah untuk pertanyaan ambigu (AMBIGU_PATTERNS)', async () => {
    const req = { body: { message: 'Mana yang paling bagus?' } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    await validateChatInput(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({ blocked: true, reason: 'ambiguous' }),
      })
    );
  });

  it('ChatModel.getChunkSources mengembalikan daftar judul kitab unik dan aman jika tabel belum ada (42P01)', async () => {
    vi.spyOn(db, 'query').mockResolvedValueOnce({
      rows: [{ sumber: 'Kitab A.pdf' }, { sumber: 'Kitab B.pdf' }],
    });
    expect(await ChatModel.getChunkSources()).toEqual(['Kitab A.pdf', 'Kitab B.pdf']);

    const err = Object.assign(new Error('missing table'), { code: '42P01' });
    vi.spyOn(db, 'query').mockRejectedValueOnce(err);
    expect(await ChatModel.getChunkSources()).toEqual([]);
  });

  it('chatRateLimit menolak request melebihi batas per IP dengan HTTP 429', () => {
    process.env.ENABLE_RATE_LIMIT_IN_TEST = 'true';
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    const req = { ip: '10.0.0.1' };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    limiter(req, res, next);
    limiter(req, res, next);
    limiter(req, res, next);

    expect(next).toHaveBeenCalledTimes(2);
    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false })
    );
  });

  it('/demo-keamanan mengembalikan 404 saat NODE_ENV=production', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.ENABLE_SECURITY_DEMO;

    const getRes = await request(app).get('/demo-keamanan');
    const postRes = await request(app)
      .post('/demo-keamanan')
      .type('form')
      .send({ mode: 'escape', payload: '<img src=x onerror=alert(1)>' });

    expect(getRes.status).toBe(404);
    expect(postRes.status).toBe(404);
  });

  it('scripts/importPdf.js mem-parse Markdown ## Page N, mengambil judul # ..., dan memecah chunk dengan aman', () => {
    const tmpFile = path.join(os.tmpdir(), `fiqihai-test-${Date.now()}.md`);
    fs.writeFileSync(
      tmpFile,
      '# Kitab Uji.pdf\n\n## Page 1\n| Kolom | Isi |\n| --- | --- |\nTeks halaman satu cukup panjang untuk diuji.\n\n## Page 2\nTeks halaman dua.\n',
      'utf8'
    );
    try {
      expect(ambilSumberMarkdown(tmpFile, 'fallback.md')).toBe('Kitab Uji.pdf');
      const pages = bacaHalamanMarkdown(tmpFile);
      expect(pages).toHaveLength(2);
      expect(pages[0].nomor).toBe(1);
      expect(pages[1].nomor).toBe(2);
      expect(bersihkan(pages[0].teks)).not.toContain('|');

      const longText = 'Kalimat fiqih kontemporer yang cukup panjang. '.repeat(40);
      const chunks = pecah(longText);
      expect(chunks.length).toBeGreaterThan(1);
      expect(chunks.every((c) => c.length > 0 && c.length <= 1050)).toBe(true);
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });
});
