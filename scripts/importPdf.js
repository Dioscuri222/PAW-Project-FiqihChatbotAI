// Impor buku PDF / Markdown (.md hasil OCR) ke tabel fatwa_chunk (sumber, halaman, isi).
// Pemakaian:  npm run import-pdf                   -> impor/perbarui semua PDF & MD di folder ./pdf
//             npm run import-pdf -- --skip-existing -> hanya impor dokumen baru (dipakai saat npm run dev)
//             npm run import-pdf -- "D:\buku"       -> baca folder lain
// Aman dijalankan ulang: tanpa --skip-existing data lama dari file yang sama dihapus dulu.
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { PDFParse } = require('pdf-parse');
const db = require('../config/database');

const UKURAN_CHUNK = 1000; // karakter per potongan
const OVERLAP = 150;
const MIN_PAGE_TEXT_LEN = 30;
const SENTENCE_CUT_RATIO = 0.6;
const INSERT_BATCH_SIZE = 100;
const DB_CLOSE_TIMEOUT_MS = 1000;

// Ambil teks per halaman (nomor halaman = urutan halaman di file PDF)
async function bacaHalamanPdf(file) {
  const parser = new PDFParse({ data: fs.readFileSync(file) });
  try {
    const hasil = await parser.getText();
    return hasil.pages.map((p, idx) => ({ nomor: idx + 1, teks: p.text }));
  } finally {
    await parser.destroy();
  }
}

// Ambil nama sumber bersih dari heading baris pertama (# Judul.pdf) jika tersedia
function ambilSumberMarkdown(file, fallbackName) {
  const raw = fs.readFileSync(file, 'utf8');
  const firstLine = raw.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
  const match = firstLine.match(/^#\s+(.+)$/);
  return match ? match[1].trim() : fallbackName;
}

// Ambil teks per halaman dari file .md berdasarkan penanda "## Page N"
function bacaHalamanMarkdown(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const lines = raw.split(/\r?\n/);
  const pages = [];
  let currentPage = null;
  let buffer = [];

  for (const line of lines) {
    const pageMatch = line.match(/^##\s+Page\s+(\d+)\s*$/i);
    if (pageMatch) {
      if (currentPage !== null) {
        pages.push({ nomor: currentPage, teks: buffer.join('\n') });
      }
      currentPage = Number(pageMatch[1]);
      buffer = [];
    } else if (currentPage !== null) {
      buffer.push(line);
    }
  }
  if (currentPage !== null) {
    pages.push({ nomor: currentPage, teks: buffer.join('\n') });
  }

  // Fallback jika file .md tidak memiliki penanda "## Page N"
  if (!pages.length) {
    return [{ nomor: 1, teks: raw }];
  }
  return pages;
}

// Menghapus null byte, garis tabel Markdown, dan spasi berlebih dari teks hasil ekstraksi.
function bersihkan(t) {
  return t
    .replace(/\u0000/g, '')
    .replace(/^\s*\|[\s\-:|]+\|\s*$/gm, ' ')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Pecah teks satu halaman menjadi potongan ~1000 karakter, dipotong di batas kalimat/spasi
function pecah(teks) {
  if (teks.length <= UKURAN_CHUNK) return [teks];
  const hasil = [];
  let mulai = 0;
  while (mulai < teks.length) {
    let akhir = Math.min(mulai + UKURAN_CHUNK, teks.length);
    if (akhir < teks.length) {
      const titik = teks.lastIndexOf('. ', akhir);
      const spasi = teks.lastIndexOf(' ', akhir);
      const batas = titik > mulai + UKURAN_CHUNK * SENTENCE_CUT_RATIO ? titik + 1 : spasi > mulai ? spasi : akhir;
      akhir = batas;
    }
    hasil.push(teks.slice(mulai, akhir).trim());
    if (akhir >= teks.length) break;
    mulai = Math.max(akhir - OVERLAP, mulai + 1);
    // Majukan ke awal kata berikutnya agar potongan tidak diawali di tengah kata
    const spasiBerikut = teks.indexOf(' ', mulai);
    if (spasiBerikut !== -1 && spasiBerikut < akhir) mulai = spasiBerikut + 1;
  }
  return hasil.filter(Boolean);
}

// Titik masuk utama: scan folder pdf/, skip yang sudah ada jika pakai --skip-existing, lalu simpan dalam transaksi DB.
async function main() {
  const args = process.argv.slice(2);
  const skipExisting = args.includes('--skip-existing');
  const folderArg = args.find((a) => !a.startsWith('--'));
  const folder = path.resolve(folderArg || path.join(__dirname, '..', 'pdf'));

  if (!fs.existsSync(folder)) {
    if (skipExisting) {
      console.log(`[import-pdf] Folder tidak ditemukan (${folder}), lanjut menjalankan server.`);
      return;
    }
    console.error(`Folder tidak ditemukan: ${folder}\nBuat folder "pdf" di root project lalu taruh file PDF di dalamnya, atau berikan path folder.`);
    process.exit(1);
  }
  const files = fs.readdirSync(folder).filter((f) => /\.(pdf|md)$/i.test(f));
  if (!files.length) {
    if (skipExisting) {
      console.log(`[import-pdf] Tidak ada file .pdf/.md di ${folder}, lanjut menjalankan server.`);
      return;
    }
    console.error(`Tidak ada file .pdf atau .md di ${folder}`);
    process.exit(1);
  }

  try {
    await db.query(`CREATE TABLE IF NOT EXISTS fatwa_chunk (
      id SERIAL PRIMARY KEY,
      sumber TEXT NOT NULL,
      halaman INT NOT NULL,
      isi TEXT NOT NULL
    )`);

    let existingSources = new Set();
    if (skipExisting) {
      const res = await db.query('SELECT DISTINCT sumber FROM fatwa_chunk');
      existingSources = new Set(res.rows.map((r) => r.sumber));
    }

    let skipped = 0;
    let imported = 0;
    for (const f of files) {
      const fullPath = path.join(folder, f);
      const isMd = f.toLowerCase().endsWith('.md');
      const sumber = isMd ? ambilSumberMarkdown(fullPath, f) : f;

      if (skipExisting && existingSources.has(sumber)) {
        console.log(`[SKIP] ${sumber} (sudah ada di referensi)`);
        skipped++;
        continue;
      }
      process.stdout.write(`${sumber} ... `);
      try {
        const halaman = isMd ? bacaHalamanMarkdown(fullPath) : await bacaHalamanPdf(fullPath);
        const rowsToInsert = [];
        let kosong = 0;
        for (const hal of halaman) {
          const teks = bersihkan(hal.teks);
          if (teks.length < MIN_PAGE_TEXT_LEN) { kosong++; continue; }
          for (const c of pecah(teks)) {
            rowsToInsert.push([sumber, hal.nomor, c]);
          }
        }

        const client = await db.connect();
        try {
          await client.query('BEGIN');
          await client.query('DELETE FROM fatwa_chunk WHERE sumber = $1', [sumber]);
          for (let i = 0; i < rowsToInsert.length; i += INSERT_BATCH_SIZE) {
            const slice = rowsToInsert.slice(i, i + INSERT_BATCH_SIZE);
            const placeholders = slice
              .map((_, idx) => `($${idx * 3 + 1}, $${idx * 3 + 2}, $${idx * 3 + 3})`)
              .join(', ');
            const params = slice.flat();
            await client.query(
              `INSERT INTO fatwa_chunk (sumber, halaman, isi) VALUES ${placeholders}`,
              params
            );
          }
          await client.query('COMMIT');
        } catch (txErr) {
          await client.query('ROLLBACK').catch(() => {});
          throw txErr;
        } finally {
          client.release();
        }

        imported++;
        console.log(`${halaman.length} halaman, ${rowsToInsert.length} potongan` + (kosong ? ` (${kosong} halaman kosong/tanpa teks)` : ''));
        if (rowsToInsert.length === 0) console.warn('  PERINGATAN: tidak ada teks terbaca. PDF mungkin hasil scan (gambar) dan perlu OCR.');
      } catch (err) {
        console.log('GAGAL: ' + err.message);
      }
    }

    if (skipExisting) {
      console.log(`[import-pdf] Selesai scan: ${imported} diimpor, ${skipped} dilewati.`);
    }
  } catch (err) {
    if (skipExisting) {
      console.warn(`[import-pdf] Peringatan: gagal scan PDF saat startup (${err.message}). Lanjut menjalankan server.`);
    } else {
      console.error('[import-pdf] Gagal:', err.message);
      process.exitCode = 1;
    }
  } finally {
    await Promise.race([
      db.end().catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, DB_CLOSE_TIMEOUT_MS)),
    ]);
    process.exit(process.exitCode || 0);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  bersihkan,
  pecah,
  ambilSumberMarkdown,
  bacaHalamanMarkdown,
};
