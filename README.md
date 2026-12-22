# FiqihAI: Sistem Tanya Jawab & Rujukan Fiqih Kontemporer

> **Tugas Praktikum Pengembangan Aplikasi Web (PPAW) - Week 7 s.d. Week 15**  
> **Kelas:** E (Kelompok 4)  
> **Metode SDLC:** Waterfall  
> **Arsitektur:** Model-View-Controller (MVC), Express.js, EJS, Tailwind CSS (CDN), PostgreSQL, Google Gemini AI

[![System Architecture](https://img.shields.io/badge/DOCS-SYSTEM%20ARCHITECTURE-86EFAC?style=for-the-badge&logo=markdown&logoColor=white&labelColor=24292F)](docs/system-architecture.md)
[![UML Structural](https://img.shields.io/badge/UML-STRUCTURAL-89CFF0?style=for-the-badge&logo=mermaid&logoColor=white&labelColor=24292F)](docs/uml/structural/diagram-structural.md)
[![UML Behavior](https://img.shields.io/badge/UML-BEHAVIOR-C4B5FD?style=for-the-badge&logo=mermaid&logoColor=white&labelColor=24292F)](docs/uml/behavior/diagram-behavior.md)

---

## Deskripsi Proyek

**FiqihAI** adalah aplikasi web sistem tanya jawab dan katalog rujukan fiqih kontemporer berbasis kecerdasan buatan (Google Gemini AI & RAG berbasis PostgreSQL).

Perkembangan tiap minggu:
1. **Week 7 (Frontend, REST API, & Logger):** Halaman EJS + Tailwind CSS, status server live (`GET /api/status`), katalog awal (`GET /api/produk`), serta middleware logger (`middlewares/logger.js`).
2. **Week 8 (PostgreSQL & CRUD Produk):** Migrasi katalog produk ke PostgreSQL (`config/database.js`, `database/schema.sql`), query `async/await` pada `models/produkModel.js`, dan CRUD penuh (`/api/produk`) beserta modal di `views/index.ejs`.
3. **Week 9 (Chatbot AI & RAG Korpus PDF):** Antarmuka obrolan (`GET /chat`), endpoint `POST /api/chat` dengan guardrail input (`middlewares/validateChatInput.js`), pengambilan konteks katalog + potongan PDF (`models/chatModel.js`, tabel `fatwa_chunk`), serta integrasi Gemini API dengan fallback model dan sitasi sumber (`services/geminiService.js`).
4. **Week 11-12 (Testing & Security):** Unit/integration test dengan Vitest & Supertest (`tests/`), coverage v8, validasi & sanitasi server-side (`middlewares/validateProduk.js`), security headers (`middlewares/securityHeaders.js`), serta lab lokal `/demo-keamanan` (non-production saja kecuali `ENABLE_SECURITY_DEMO=true`).
5. **Week 13-14 (Evaluasi AI, RAG, Telegram Bot, & UML):** Rate limiting (`middlewares/chatRateLimit.js`), impor dokumen `.md` hasil OCR serta mode `--skip-existing` pada `scripts/importPdf.js`, evaluasi AI (`npm run eval:ai`), benchmark Golden QA Recall@5 (`npm run eval:rag`), notifikasi/command Telegram bot, serta dokumentasi diagram Mermaid.
6. **Week 15 (Code Review, Refactoring, Monitoring, Load Testing, & JSDoc):** Perapihan struktur (`database/schema.sql`, `docs/`, hapus `server.js`, rename `config/app.js` dan `utils/formatter.js`), modularisasi bot Telegram (`config/telegram.js`, `utils/telegram.js`, `bot/bot.js`, `bot/handler.js`), helper `parseSearchQuery`, pelacakan `X-Request-Id`, kolektor metrik `p50/p95/p99` (`utils/metrics.js`), endpoint `/health`, `/ready`, `/api/metrics`, script load testing (`scripts/loadTest.js`), serta JSDoc pada modul inti.

---

## Cara Menjalankan

1. **Pasang Dependensi**:
   ```bash
   npm install
   ```

2. **Siapkan Database PostgreSQL**:
   Buat database (misalnya `fiqih_ai`) lalu jalankan DDL & seed data dari [database/schema.sql](database/schema.sql) (membuat tabel `produk` dan `fatwa_chunk`).

3. **Konfigurasi Environment (`.env`)**:
   Salin `.env.example` menjadi `.env` dan sesuaikan kredensial database, API key Gemini, serta (opsional) kredensial Telegram Bot:
   ```env
   DB_USER=postgres
   DB_HOST=localhost
   DB_NAME=fiqih_ai
   DB_PASSWORD=your_password
   DB_PORT=5432
   PORT=3000

   # Google Gemini
   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-flash-lite-latest
   GEMINI_FALLBACK_MODEL=gemini-3.1-flash-lite

   # Telegram Bot (opsional)
   TELEGRAM_BOT_TOKEN=
   TELEGRAM_CHAT_ID=
   ```
   Untuk memeriksa daftar model Gemini yang aktif pada API key Anda:
   ```bash
   npm run models
   ```

4. **Impor Korpus PDF / Markdown (`.md`) ke Tabel `fatwa_chunk`**:
   Letakkan file `.pdf` atau `.md` hasil OCR di folder `./pdf`, lalu jalankan:
   ```bash
   npm run import-pdf
   # atau hanya impor file baru (otomatis dijalankan saat npm run dev):
   npm run import-pdf -- --skip-existing
   ```

5. **Jalankan Aplikasi**:
   ```bash
   npm start
   # atau mode auto-reload (development):
   npm run dev
   ```

6. **Akses Browser**:
   - Halaman Utama & Katalog: `http://localhost:3000/`
   - Halaman Chatbot AI: `http://localhost:3000/chat`
   - Monitoring: `http://localhost:3000/health`, `http://localhost:3000/ready`, `http://localhost:3000/api/metrics`

---

## Pengujian & Evaluasi

```bash
npm test              # seluruh test (unit, integration, security, evaluation)
npm run test:coverage # laporan coverage v8 (output di coverage/, tidak di-track Git)
npm run test:load     # load testing HTTP (default: 200 req, concurrency 20 ke http://localhost:3000)
npm run eval:rag      # ukur Recall@5 terhadap Golden QA Benchmark (tanpa kuota Gemini)
npm run eval:ai       # evaluasi live latency, konsistensi, error handling, dan guardrail
```

Contoh menjalankan load testing dengan parameter kustom (saat server aktif):
```bash
node scripts/loadTest.js --url=http://localhost:3000 --requests=200 --concurrency=20
```

---

## Daftar Endpoint API, Monitoring, & Halaman

| Endpoint | Method | Keterangan | Format Respon |
|---|---|---|---|
| `/` | `GET` | Halaman Web Utama & Katalog Modul FiqihAI (`?q=` untuk pencarian) | HTML (`views/index.ejs`) |
| `/chat` | `GET` | Halaman Chatbot AI Tanya Fiqih | HTML (`views/chat.ejs`) |
| `/health` | `GET` | Liveness check proses server | JSON (`{ status, service, uptimeSeconds, timestamp }`) |
| `/ready` | `GET` | Readiness check koneksi database PostgreSQL (`200` / `503`) | JSON (`{ status, database, timestamp }`) |
| `/api/metrics` | `GET` | Ringkasan performa (`totalRequests`, `error5xx`, `statusCounts`, `p50/p95/p99`, `memoryMB`) | JSON |
| `/api/status` | `GET` | Status server, uptime, dan metadata proyek | JSON |
| `/api/produk` | `GET` | Daftar seluruh modul fiqih (`?q=` pencarian, `?format=array` array murni) | JSON |
| `/api/produk/:id` | `GET` | Detail satu modul berdasarkan ID | JSON |
| `/api/produk` | `POST` | Tambah modul baru ke PostgreSQL | JSON |
| `/api/produk/:id` | `PUT` | Perbarui modul berdasarkan ID | JSON |
| `/api/produk/:id` | `DELETE` | Hapus modul berdasarkan ID | JSON |
| `/api/chat` | `POST` | Kirim pertanyaan fiqih ke Gemini AI + konteks RAG (dengan rate limit) | JSON (`{ success, data: { reply, sources, usage? } }`) |
| `/demo-keamanan` | `GET`/`POST` | Lab perbandingan sanitasi & escaping (non-production saja) | HTML (`views/demo-keamanan.ejs`) |

---

## Middleware Logger & Request ID

Setiap HTTP request diberi header **`X-Request-Id`** unik (atau memakai header masuk yang valid) dan dicatat secara *real-time*:
- **Terminal Backend / Console**:  
  `[2026-12-22T02:28:21.364Z] POST /api/produk - Status: 400 (9.9 ms) [request_id=req-fc823374]`
- **File Rekaman Lokal**:  
  Tersimpan dalam tabel Markdown di `logs/logger.md` (tidak dicatat ke Git, ukuran dibatasi 5 MB). Tidak mencatat password, token, atau API key.

---

## Dokumentasi Arsitektur & Laporan

- [Ringkasan Arsitektur Sistem](docs/system-architecture.md)
- [Diagram UML Struktural](docs/uml/structural/diagram-structural.md)
- [Diagram UML Perilaku](docs/uml/behavior/diagram-behavior.md)
- [Laporan Week 15](docs/tugas/week15-tugas.md)

---

## Struktur Folder

```text
PAW-Project-FiqihChatbotAI/
├── bot/                # Controller long polling (bot.js) & command handler (handler.js) Telegram
├── config/             # Konfigurasi app.js, database.js, gemini.js, telegram.js
├── controllers/        # Logika endpoint (api, home, chat, monitoring, securityDemo)
├── database/           # Skema SQL & seed awal PostgreSQL (schema.sql)
├── docs/               # Dokumentasi arsitektur, diagram UML, & laporan tugas per minggu
│   ├── system-architecture.md
│   ├── tugas/
│   └── uml/
├── logs/               # Log HTTP request lokal (diabaikan oleh .gitignore)
├── middlewares/        # logger (+ X-Request-Id), securityHeaders, rateLimit, validasi & guardrail
├── models/             # Query PostgreSQL (produkModel.js, chatModel.js)
├── pdf/                # Korpus PDF / Markdown fiqih sumber chunking fatwa_chunk
├── routes/             # Pemetaan route web & API (web.js, api.js, chat.js, index.js)
├── scripts/            # CLI utilitas (importPdf, listModels, evaluateAi, evaluateRag, loadTest)
├── services/           # Integrasi Google Gemini API & penyusunan konteks (geminiService.js)
├── tests/              # Suite Vitest + Supertest (unit, integration, security, evaluation)
├── utils/              # Helper reusable (formatter.js, metrics.js, telegram.js)
├── views/              # Template EJS (index.ejs, chat.ejs, demo-keamanan.ejs, partials/)
├── .env.example        # Contoh variabel environment
├── app.js              # Entry point Express & server
├── vitest.config.js    # Konfigurasi Vitest & coverage v8
└── package.json        # Manifest proyek, dependencies, & npm scripts
```

---

## Alasan Pemilihan Metode Waterfall

> *"Kami memilih metode Waterfall karena alur kerjanya linier dan terstruktur, sehingga spesifikasi sistem dapat dikunci di awal untuk mencegah pembesaran yang tidak diinginkan pada ruang lingkup."*
