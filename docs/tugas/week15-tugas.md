# Laporan Praktikum PPAW — Week 15

## 1. Identitas Project dan Deskripsi Aplikasi

- **Nama Aplikasi:** FiqihAI (`PAW-Project-FiqihChatbotAI`)
- **Deskripsi Singkat:** Aplikasi web tanya jawab dan katalog rujukan fiqih kontemporer berbasis Google Gemini AI dengan teknik Retrieval-Augmented Generation (RAG) menggunakan PostgreSQL.
- **Fungsi Utama:**
  - Katalog & pencarian modul rujukan fiqih serta operasi CRUD penuh (`/`, `/api/produk`).
  - Asisten chatbot fiqih dengan guardrail input, rate limiting, dan sitasi sumber kitab (`/chat`, `/api/chat`).
  - Monitoring kesehatan & performa aplikasi (`/health`, `/ready`, `/api/metrics`, `X-Request-Id`).
  - Integrasi bot Telegram untuk notifikasi aktivitas chat dan command `/start`, `/katalog` (admin).
- **Teknologi:** Node.js, Express.js, EJS, Tailwind CSS (CDN), PostgreSQL (`pg` + `pg_trgm`), Google Gemini API, Vitest, Supertest.
- **Tangkapan Layar Aplikasi:**

![Halaman Utama FiqihAI](screenshot-week15/01-halaman-utama.png)

![Halaman Chat FiqihAI](screenshot-week15/02-halaman-chat.png)

---

## 2. Hasil Review Kode Bersama Asisten

Review dilakukan langsung bersama asisten (rekaman `Revisi Web App.m4a`). Berikut temuan dan tindak lanjut:

| No | Area Review | Temuan & Rekomendasi Asisten | Tindak Lanjut |
|---|---|---|---|
| 1 | Entry point ganda | Terdapat `app.js` dan `server.js`; hapus salah satu | `server.js` dihapus, entry point tunggal `app.js` |
| 2 | Lokasi skema DB | `schema.sql` sebaiknya ditempatkan di folder `database/` | Dipindah ke `database/schema.sql` |
| 3 | Dokumentasi & UML | Gabungkan `uml/` dan `tugas/` ke folder `docs/`, buat indeks `.md`, tautkan dari `README.md` | Dipindah ke `docs/uml/` dan `docs/tugas/`, ditambah `docs/system-architecture.md` + badge link di `README.md` |
| 4 | Penamaan `index.js` | Ganti `config/index.js` -> `config/app.js` dan `utils/index.js` -> `utils/formatter.js` | Direname dan seluruh `require` diperbarui |
| 5 | Kebersihan Git | Hapus `coverage/` dari tracking Git (`git rm -r --cached coverage`) dan masukkan ke `.gitignore` (serta `logs/` juga disarankan) | `coverage/` dan `logs/logger.md` di-untrack dan ditambahkan ke `.gitignore` |
| 6 | Modularisasi Bot Telegram | Pecah `services/telegramService.js` ke `config/telegram.js`, `utils/` (`sendMessage`), `bot/bot.js`, dan `bot/handler.js` | Dipecah menjadi 4 modul dengan batas tanggung jawab jelas |
| 7 | Middleware Logger | Pastikan logger tetap aktif untuk kebutuhan monitoring Week 15 | Diperbarui dengan `X-Request-Id` dan kolektor metrik `p50/p95/p99` |
| 8 | Dokumentasi Kode | Lanjutkan penggunaan JSDoc seperti pada `utils` | JSDoc ditambahkan pada modul inti dan modul baru |
| 9 | ORM Sequelize *(opsional)* | Saran opsional (*"nggak pakai juga nggak apa-apa"*) | Tetap menggunakan `pg` parameterized agar indeks `pg_trgm` dan 121 tes tetap optimal |

---

## 3. Minimal Dua Sesi Refactoring

### Sesi Refactoring 1 — Struktur Folder, Penamaan Modul, & Git Hygiene
- **Commit:** `week15(refactor): reorganize folder structure, rename config/utils modules, and ignore coverage/logs` (`8863f09`)
- **Masalah & Alasan:** `server.js` menduplikasi `app.js`, file konfigurasi/utilitas memakai nama `index.js` padahal bukan barrel export, `schema.sql` berada di root, folder dokumentasi terpisah, serta artefak build `coverage/` dan log lokal `logs/logger.md` ter-track di Git.
- **Perubahan Sebelum -> Sesudah:**
  ```js
  // Sebelum (app.js, controllers/*, middlewares/logger.js)
  const config = require('./config');
  const utils = require('../utils');

  // Sesudah
  const config = require('./config/app');
  const utils = require('../utils/formatter');
  ```
- **Hasil:** Seluruh `16` suite (`111` tes) tetap lulus tanpa regresi.

### Sesi Refactoring 2 — Modularisasi Bot Telegram & Deduplikasi Helper Pencarian
- **Commit:** `week15(refactor): modularize telegram bot into config, utils, and bot handler and deduplicate search helper` (`2094702`)
- **Masalah & Alasan:** `services/telegramService.js` (148 baris) menggabungkan konfigurasi env, HTTP request Telegram, siklus long polling, dan handler command. Selain itu, ekspresi `sanitasiTeks(req.query && req.query.q).slice(0, 100)` diduplikasi di `homeController.js` dan `apiController.js`. Juga ditemukan console `404 /favicon.ico` pada browser.
- **Perubahan Sebelum -> Sesudah:**
  - `services/telegramService.js` dipecah menjadi:
    - `config/telegram.js` (token, chat ID, timeout, batas pesan)
    - `utils/telegram.js` (`telegramRequest`, `sendMessage`, `notifyChatActivity`)
    - `bot/bot.js` (`pollOnce`, `pollingLoop`, `startPolling`)
    - `bot/handler.js` (`handleUpdate` untuk `/start` & `/katalog`)
  - Helper baru `parseSearchQuery(req)` ditambahkan di `middlewares/validateProduk.js` dan dipakai bersama oleh `homeController.js` dan `apiController.js`.
  - Menambahkan `<link rel="icon" href="data:,">` di `views/partials/head.ejs`.
  - Menambahkan `tests/unit/utils/telegram.test.js` (4 test case).
- **Hasil:** Seluruh `17` suite (`115` tes) lulus.

---

## 4. Hasil Pengujian Ulang Setelah Refactoring

Setelah Sesi Refactoring 1, Sesi Refactoring 2, dan penambahan monitoring (`utils/metrics.js`, `controllers/monitoringController.js`):

- **Automated Test (`npm test`):** **`19 passed (19)` file test, `121 passed (121)` test case, `0` failed** (termasuk `tests/unit/utils/telegram.test.js`, `tests/unit/utils/metrics.test.js`, dan `tests/integration/monitoring.test.js`).
- **Live End-to-End Check (`http://127.0.0.1:3098` dengan PostgreSQL aktif):**
  - `GET /` -> HTTP `200`, header `X-Request-Id: req-d0d99f48`, `favicon-data: True`
  - `GET /?q=zakat` -> HTTP `200`
  - `GET /chat` -> HTTP `200`
  - `POST /api/produk` (valid) -> `sukses=True`, `id=9`
  - `POST /api/produk` (invalid) -> HTTP `400` (ditolak validator)
  - `DELETE /api/produk/9` -> `sukses=True` (data uji dibersihkan kembali)
  - `POST /api/chat` (kosong) -> HTTP `400`
  - `POST /api/chat` (prompt injection) -> `blocked=True`, `reason=prompt_injection`
  - `GET /ready` -> `status=ready`, `db=connected`
  - `GET /api/metrics` -> `total=9`, `5xx=0`

---

## 5. Link Video End-to-End Testing

- **Tautan Video:**

[![Watch E2E Video on Google Drive](https://img.shields.io/badge/E2E%20DEMO-WATCH%20ON%20GOOGLE%20DRIVE-89CFF0?style=for-the-badge&logo=googledrive&logoColor=white&labelColor=24292F)](https://drive.google.com/file/d/1lhRRnIjhYxCUXr7gaCNtcSczKfmIeSxu/view?usp=sharing)

  `https://drive.google.com/file/d/1lhRRnIjhYxCUXr7gaCNtcSczKfmIeSxu/view?usp=sharing`
- **Skenario yang Ditampilkan:**
  1. Menjalankan `npm start` dan memastikan server aktif.
  2. Membuka `/`, melakukan pencarian `zakat`, menambah modul baru (**berhasil**), lalu menghapusnya kembali.
  3. Mencoba menambah modul dengan input kosong/negatif (**gagal / HTTP 400**).
  4. Membuka `/chat`, mengirim pertanyaan fiqih (**berhasil**), dan mengirim prompt kosong / prompt injection (**gagal / ditolak guardrail**).
  5. Membuka `/health`, `/ready`, dan `/api/metrics`.

---

## 6. Konfigurasi dan Hasil Load Testing

- **Script:** `scripts/loadTest.js` (`npm run test:load`)
- **Target URL:** `http://localhost:3000` (server nyata + PostgreSQL lokal)
- **Jumlah Request:** `200` per endpoint
- **Concurrency:** `20`

| Endpoint | p50 | p95 | p99 | RPS | HTTP Status |
|---|---|---|---|---|---|
| `/health` | 23.94 ms | 55.32 ms | 65.36 ms | 575.76 | 200: 200 |
| `/` | 176.17 ms | 329.62 ms | 1030.89 ms | 98.22 | 200: 200 |
| `/api/produk` | 28.6 ms | 35.12 ms | 36.42 ms | 683.23 | 200: 200 |

![Hasil Load Testing npm run test:load](screenshot-week15/03-load-test.png)

Snapshot `GET /api/metrics` dari verifikasi sebelumnya (`http://127.0.0.1:3099`, 200 request/endpoint, concurrency 20):
- `totalRequests`: `602` (`2` request awal `/health` & `/ready` + `600` request load test)
- `error5xx`: `0`
- `latencyMs`: `p50: 14.62 ms`, `p95: 142.21 ms`, `p99: 783.96 ms`
- `memoryMB`: `rss: 107.59 MB`, `heapUsed: 30.4 MB`, `heapTotal: 52.54 MB`

---

## 7. Analisis Log, Error, dan Kendala

Rekapitulasi berdasarkan hasil load testing dan pengujian E2E nyata:

| Status | Jumlah | Keterangan |
|---|---|---|
| `200 OK` | `602` (load test + probe) | Seluruh request berhasil tanpa kegagalan |
| `4xx` | `0` pada load test (`2` pada E2E negatif) | HTTP `400` terjadi sesuai skenario uji validasi ditolak (`POST /api/produk` invalid & `POST /api/chat` kosong) |
| `5xx` | `0` | Tidak ada server error |
| Timeout | `0` | Tidak ada request melewati batas waktu `10.000 ms` |

**Kesimpulan Analisis:** Seluruh pengujian beban pada 3 endpoint aman berjalan tanpa error (`0` status 5xx, `0` timeout). Latensi `p99` tertinggi berada pada endpoint `/` (`1030.89 ms`) karena melakukan query PostgreSQL sekaligus rendering template EJS; performa `/health` dan `/api/produk` stabil di bawah `66 ms` pada `p99`.

---

## 8. Implementasi JSDoc

JSDoc diterapkan pada fungsi-fungsi inti di:
- `utils/formatter.js`
- `utils/metrics.js` (`percentile`, `recordRequest`, `getMetricsSnapshot`, `resetMetrics`)
- `utils/telegram.js` (`telegramRequest`, `sendMessage`, `notifyChatActivity`)
- `config/telegram.js` (`getConfig`)
- `bot/bot.js` (`startPolling`) & `bot/handler.js` (`handleUpdate`)
- `middlewares/logger.js` (`resolveRequestId`, middleware logger) & `middlewares/validateProduk.js` (`parseSearchQuery`)
- `controllers/monitoringController.js` (`health`, `ready`, `metrics`)
- `models/produkModel.js` (`getAll`, `search`, `getById`, `create`, `update`, `delete`)
- `scripts/loadTest.js` (`runEndpoint`)

Contoh JSDoc dari `utils/metrics.js`:

```js
/**
 * Menghitung nilai persentil dari array angka durasi yang sudah diurutkan.
 * @param {number[]} sorted - Array durasi (ms) terurut menaik.
 * @param {number} p - Persentil antara 0 dan 100 (mis. 50, 95, 99).
 * @returns {number} Nilai persentil dibulatkan 2 angka desimal.
 */
function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  const clamped = Math.max(0, Math.min(sorted.length - 1, idx));
  return Number(sorted[clamped].toFixed(2));
}
```

---

## 9. Ringkasan Perubahan README.md dan Dokumentasi Aplikasi

Pembaruan pada `README.md`:
- Menambahkan badge/tautan langsung ke `docs/system-architecture.md`, `docs/uml/structural/diagram-structural.md`, dan `docs/uml/behavior/diagram-behavior.md`.
- Memperbarui riwayat perkembangan hingga **Week 15** dan daftar perintah `npm run test:load`.
- Memperbarui tabel endpoint dengan `/health`, `/ready`, `/api/metrics`, dan dokumentasi header `X-Request-Id`.
- Memperbarui pohon struktur folder agar sesuai dengan kondisi repository saat ini (`bot/`, `config/app.js`, `config/telegram.js`, `database/schema.sql`, `docs/`, `utils/formatter.js`, `utils/metrics.js`, `utils/telegram.js`, tanpa `server.js`).
