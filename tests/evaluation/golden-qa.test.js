import { describe, it, expect, vi, beforeEach } from 'vitest';
const fs = require('fs');
const path = require('path');
const ChatModel = require('../../models/chatModel');
const { evaluateItem, runBenchmark } = require('../../scripts/evaluateRag');

describe('Golden QA Benchmark & RAG Evaluator (PRD M-02)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('golden-qa.json valid dan memuat minimal 10 pertanyaan uji terstruktur', () => {
    const filePath = path.join(__dirname, 'golden-qa.json');
    const dataset = JSON.parse(fs.readFileSync(filePath, 'utf8'));

    expect(Array.isArray(dataset)).toBe(true);
    expect(dataset.length).toBeGreaterThanOrEqual(10);
    for (const item of dataset) {
      expect(typeof item.id).toBe('string');
      expect(typeof item.question).toBe('string');
      expect(item.question.trim().length).toBeGreaterThan(5);
      expect(typeof item.expectedSource).toBe('string');
      expect(Array.isArray(item.expectedKeywords)).toBe(true);
    }
  });

  it('evaluateItem menandai PASS ketika sumber dan keyword cocok, serta FAIL ketika meleset', () => {
    const item = {
      id: 'QA-TEST',
      topik: 'Zakat',
      question: 'Bagaimana hukum zakat profesi?',
      expectedSource: 'Hukum Zakat',
      expectedKeywords: ['profesi', 'nisab'],
    };

    const passRes = evaluateItem(item, [
      { sumber: 'Hukum Zakat - Yusuf Al Qardhawi.pdf', halaman: 485, isi: 'Zakat profesi wajib jika mencapai nisab.' },
    ]);
    expect(passRes.passed).toBe(true);
    expect(passRes.sourceMatched).toBe(true);
    expect(passRes.matchedKeywords).toEqual(['profesi', 'nisab']);

    const failRes = evaluateItem(item, [
      { sumber: 'Kitab Lain.pdf', halaman: 1, isi: 'Pembahasan tidak terkait.' },
    ]);
    expect(failRes.passed).toBe(false);
    expect(failRes.sourceMatched).toBe(false);
  });

  it('runBenchmark menghitung Recall@5 dan status target PRD M-02 (>= 85%)', async () => {
    vi.spyOn(ChatModel, 'searchChunks').mockImplementation(async (question) => {
      if (question.includes('zakat')) {
        return [{ sumber: 'Hukum Zakat - Yusuf Al Qardhawi.pdf', halaman: 485, isi: 'zakat profesi nisab gaji fakir miskin' }];
      }
      if (question.includes('maqashid')) {
        return [{ sumber: '803458044-Maqashid-syariah-Yusuf-Qaradhawi-Mukhlisah.pdf', halaman: 10, isi: 'maqashid syariah' }];
      }
      if (question.includes('rukun') || question.includes('syahadat') || question.includes('shalat')) {
        return [{ sumber: 'Tafsir Rukun Islam.pdf', halaman: 18, isi: 'rukun lima syahadat tauhid shalat spiritual' }];
      }
      if (question.includes('haji') || question.includes('thawaf')) {
        return [{ sumber: 'Buku-HIMPUNAN-FATWA-MUI-TENTANG-HAJI_2025.pdf', halaman: 12, isi: 'badal haji thawaf' }];
      }
      if (question.includes('bioetika')) {
        return [{ sumber: 'Kaidah bioetikakontemporer.pdf', halaman: 2, isi: 'bioetika kaidah' }];
      }
      if (question.includes('keuangan')) {
        return [{ sumber: 'Keuangan Digital Syariah.pdf', halaman: 3, isi: 'keuangan digital syariah' }];
      }
      if (question.includes('Wajibat')) {
        return [{ sumber: 'Al Wajibat.pdf', halaman: 4, isi: 'kewajiban wajib' }];
      }
      return [{ sumber: 'Fiqh Yusuf Qaradhawi Terjemah.pdf', halaman: 41, isi: 'ijtihad fiqh' }];
    });

    const summary = await runBenchmark();
    expect(summary.total).toBe(12);
    expect(summary.passed).toBe(12);
    expect(summary.recallAt5Pct).toBe(100);
    expect(summary.meetsPrdM02).toBe(true);
  });
});
