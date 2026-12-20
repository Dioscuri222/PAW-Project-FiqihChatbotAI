// scripts/evaluateRag.js
// Mengukur Retrieval Recall@5 terhadap Golden QA Benchmark (PRD M-02 >= 85%)
// tanpa menghabiskan kuota Google Gemini API.
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const ChatModel = require('../models/chatModel');
const db = require('../config/database');

const PRD_M02_TARGET_PCT = 85;
const DB_CLOSE_TIMEOUT_MS = 1000;

// Mengevaluasi apakah satu pertanyaan Golden QA menemukan sumber kitab & kata kunci yang diharapkan di Top-5 chunk.
function evaluateItem(item, chunks) {
  const expectedLower = String(item.expectedSource || '').toLowerCase();
  const sourceMatched = chunks.some((c) =>
    String(c.sumber || '').toLowerCase().includes(expectedLower)
  );
  const combinedText = chunks.map((c) => String(c.isi || '').toLowerCase()).join(' ');
  const matchedKeywords = (item.expectedKeywords || []).filter((kw) =>
    combinedText.includes(String(kw).toLowerCase())
  );
  const keywordHit =
    !item.expectedKeywords ||
    item.expectedKeywords.length === 0 ||
    matchedKeywords.length > 0;

  return {
    id: item.id,
    topik: item.topik,
    question: item.question,
    passed: sourceMatched && keywordHit,
    sourceMatched,
    matchedKeywords,
    topSources: [...new Set(chunks.map((c) => `${c.sumber} (hlm. ${c.halaman})`))].slice(0, 3),
  };
}

// Menjalankan seluruh dataset Golden QA ke ChatModel.searchChunks lalu menghitung persentase Recall@5.
async function runBenchmark(goldenPath) {
  const filePath = goldenPath || path.join(__dirname, '..', 'tests', 'evaluation', 'golden-qa.json');
  const dataset = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const results = [];

  for (const item of dataset) {
    const chunks = await ChatModel.searchChunks(item.question, 5);
    results.push(evaluateItem(item, chunks));
  }

  const passedCount = results.filter((r) => r.passed).length;
  const recallPct = dataset.length ? Number(((passedCount / dataset.length) * 100).toFixed(1)) : 0;

  return {
    total: dataset.length,
    passed: passedCount,
    recallAt5Pct: recallPct,
    meetsPrdM02: recallPct >= PRD_M02_TARGET_PCT,
    results,
  };
}

if (require.main === module) {
  (async () => {
    try {
      const summary = await runBenchmark(process.argv[2]);
      console.log('=== EVALUASI RAG RETRIEVAL (GOLDEN QA — PRD M-02 >= 85%) ===');
      for (const r of summary.results) {
        const icon = r.passed ? 'PASS' : 'FAIL';
        console.log(
          `[${icon}] ${r.id} (${r.topik}) | source=${r.sourceMatched} | kw=[${r.matchedKeywords.join(', ')}]`
        );
        if (!r.passed) {
          console.log(`       Top sources: ${r.topSources.join('; ') || '(kosong)'}`);
        }
      }
      console.log('------------------------------------------------------------');
      console.log(
        `Recall@5: ${summary.passed}/${summary.total} (${summary.recallAt5Pct}%) | Target PRD M-02 (>= 85%): ${summary.meetsPrdM02 ? 'TERCAPAI' : 'BELUM TERCAPAI'}`
      );
      if (!summary.meetsPrdM02) process.exitCode = 1;
    } catch (err) {
      console.error('[eval:rag] Gagal:', err.message);
      process.exitCode = 1;
    } finally {
      await Promise.race([
        db.end().catch(() => {}),
        new Promise((r) => setTimeout(r, DB_CLOSE_TIMEOUT_MS)),
      ]);
      process.exit(process.exitCode || 0);
    }
  })();
}

module.exports = { evaluateItem, runBenchmark };
