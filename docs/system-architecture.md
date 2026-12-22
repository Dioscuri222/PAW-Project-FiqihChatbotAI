# System Architecture — FiqihAI

Dokumen ini menjadi ringkasan arsitektur aplikasi **FiqihAI** (`PAW-Project-FiqihChatbotAI`) dan indeks menuju diagram UML serta laporan praktikum di dalam folder `docs/`.

## Gambaran Umum Arsitektur

FiqihAI dibangun menggunakan **Node.js + Express.js** dengan pola arsitektur berlapis (layered MVC + service):

```
Browser / Client (EJS + Fetch API)
        │
        ▼
Middlewares (securityHeaders, logger + X-Request-Id, rate limit, validasi & guardrail)
        │
        ▼
Routes (index, web, api, chat)
        │
        ├──► Controllers (home, api, chat, monitoring, securityDemo)
        │         │
        │         ├──► Services (geminiService) ──► Google Gemini API
        │         │
        │         └──► Models (produkModel, chatModel) ──► PostgreSQL (produk, fatwa_chunk + pg_trgm)
        │
        └──► Telegram Bot (config/telegram.js, utils/telegram.js, bot/bot.js, bot/handler.js)
```

## Modul Utama

- **Entry point:** `app.js`
- **Konfigurasi:** `config/app.js`, `config/database.js`, `config/gemini.js`, `config/telegram.js`
- **Basis data & skema:** `database/schema.sql` (tabel `produk`, `fatwa_chunk`, ekstensi `pg_trgm`)
- **Middleware:** `middlewares/securityHeaders.js`, `middlewares/logger.js`, `middlewares/validateProduk.js`, `middlewares/validateChatInput.js`, `middlewares/chatRateLimit.js`
- **Utilitas:** `utils/formatter.js`, `utils/metrics.js`, `utils/telegram.js`
- **Bot Telegram:** `bot/bot.js` (polling & request controller), `bot/handler.js` (command `/start`, `/katalog`)
- **Layanan AI:** `services/geminiService.js` (RAG context builder, retry, fallback model, ekstraksi usage token)
- **Pengujian:** `tests/` (Vitest + Supertest) dan `scripts/loadTest.js` (load testing HTTP)

## Dokumentasi UML

- [Diagram Struktural (Class, Object, Component, Deployment)](./uml/structural/diagram-structural.md)
- [Diagram Perilaku (Use Case, Activity, Sequence)](./uml/behavioural/diagram-behavioural.md)

## Laporan Tugas Praktikum

- [Week 11 — Unit Testing, Integration Testing, & Coverage](./tugas/week11-tugas.md)
- [Week 12 — Keamanan Aplikasi Web](./tugas/week12-tugas.md)
- [Week 13 — Evaluasi Integrasi AI Generatif](./tugas/week13-tugas.md)
- [Week 15 — Refactoring, E2E Testing, Monitoring, & Load Testing](./tugas/week15-tugas.md)
