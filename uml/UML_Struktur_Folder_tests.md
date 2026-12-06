# UML Struktur Folder `tests/` — FiqihAI (`PAW-Project-FiqihChatbotAI`)

Diagram ini mengikuti format dokumentasi struktur pengujian Pertemuan 12 dan sudah disinkronkan dengan suite pengujian **Vitest + Supertest** terbaru di `PAW-Project-FiqihChatbotAI` (termasuk `tests/security/security.test.js` dan skrip `npm run test:security`).

---

## 1. Diagram Komponen: struktur folder `tests/` dan ketergantungan

Menunjukkan pembagian folder `tests/` (`unit/`, `integration/`, `security/`, `fixtures/`, `setup/`) dan modul aplikasi yang diuji oleh tiap kelompok tes.

```mermaid
flowchart TB
    subgraph TESTS["tests/ (Vitest + Supertest · 13 file · 93 tes)"]
        direction TB
        UNIT["unit/ (9 file)<br/>controllers/ (api, chat, home)<br/>models/ (chatModel, produkModel)<br/>services/ (geminiService)<br/>utils/ (utils, logger, validateChatInput)"]
        INTEG["integration/ (3 file)<br/>chat.test.js<br/>produk.test.js<br/>web-and-status.test.js"]
        SEC["security/ (1 file · 13 tes)<br/>security.test.js<br/>(validasi, sanitasi, escaping, SQLi, XSS, headers)"]
        FIX["fixtures/<br/>chat.js, produk.js"]
        SETUP["setup/<br/>test-app.js, test-setup.js"]
    end

    subgraph APP["Kode Aplikasi FiqihAI"]
        APPJS["app.js (limit 100 KB, error handler)"]
        ROUTES["routes/ (index, web, api, chat)"]
        CTRL["controllers/ (home, api, chat, securityDemo)"]
        MW["middlewares/ (logger, securityHeaders, validateProduk, validateChatInput)"]
        SVC["services/geminiService.js"]
        MOD["models/ (produkModel, chatModel)"]
        UTIL["utils/index.js"]
        CFG["config/ (index, database, gemini)"]
    end

    UNIT --> CTRL
    UNIT --> MOD
    UNIT --> SVC
    UNIT --> MW
    UNIT --> UTIL
    UNIT --> FIX
    INTEG --> SETUP
    INTEG --> FIX
    SEC --> SETUP
    SEC --> MW
    SEC --> FIX
    SETUP --> APPJS
    APPJS --> ROUTES
    APPJS --> MW
    ROUTES --> CTRL
    CTRL --> SVC
    CTRL --> MOD
    SVC --> MOD
    MOD --> CFG
```

---

## 2. Diagram Urutan (Sequence Diagram): tes keamanan `tests/security/security.test.js`

Menjelaskan alur eksekusi `npm run test:security` untuk pengujian validasi server-side, SQL Injection (`' OR '1'='1`), XSS, dan security headers menggunakan operator **`opt`** UML 2.5.

```mermaid
sequenceDiagram
    autonumber
    participant T as security/security.test.js
    participant S as setup/test-app.js (app.js)
    participant MW as validateProduk / validateChatInput
    participant MK as Mock pg & Mock fetch

    T->>S: loadApp() (Express tanpa listen port tetap)
    T->>MK: Pasang spy pg.Pool.query & global.fetch
    opt Validasi Server-Side & XSS Chat
      T->>S: POST /api/produk (harga 999999999999) & POST /api/chat (<script>)
      S->>MW: Cek batas nilai, tipe data, & guardrail chat
      MW-->>T: 400 Bad Request / 200 { blocked: true } tanpa panggil Gemini
    end
    opt SQL Injection (' OR '1'='1) & Security Headers
      T->>S: GET /api/produk?q=' OR '1'='1 & GET /chat
      S->>MK: db.query("... ILIKE $1", ["%' OR '1'='1%"])
      MK-->>S: rows: [] (parameterized query)
      S-->>T: 200 OK (jumlah: 0) + CSP, nosniff, DENY, tanpa X-Powered-By
    end
    T->>T: 13 assertion keamanan lulus
```

---

## 3. Diagram Aktivitas: alur menjalankan pengujian & coverage

Menjelaskan seluruh perintah uji di `package.json`: `npm test`, `npm run test:unit`, `npm run test:integration`, `npm run test:security`, dan `npm run test:coverage`.

```mermaid
flowchart TD
    START([Mulai]) --> PILIH{Perintah npm apa?}
    PILIH -->|npm test| ALL["vitest run (unit + integration + security · 93 tes)"]
    PILIH -->|npm run test:unit| UNIT["vitest run tests/unit (9 file)"]
    PILIH -->|npm run test:integration| INT["vitest run tests/integration (3 file)"]
    PILIH -->|npm run test:security| SEC["vitest run tests/security (1 file · 13 tes)"]
    PILIH -->|npm run test:coverage| COV["vitest run --coverage (@vitest/coverage-v8)"]

    ALL --> MOCK["Jalankan dengan mock pg & mock fetch (tanpa DB nyata)"]
    UNIT --> MOCK
    INT --> MOCK
    SEC --> MOCK
    COV --> MOCK

    MOCK --> HASIL["Tampilkan ringkasan pass / fail"]
    COV --> REP["Hasilkan laporan coverage (Statements, Branches, Functions, Lines)"]
    REP --> HASIL

    HASIL --> CEK{"Semua tes lulus?"}
    CEK -->|ya| OK([Selesai: lulus])
    CEK -->|tidak| FIX["Periksa test case gagal & perbaiki kode"]
    FIX --> PILIH
```

---

## 4. Diagram Mindmap: ringkasan isi folder `tests/`

```mermaid
mindmap
  root((tests))
    unit
      controllers
        apiController.test.js
        chatController.test.js
        homeController.test.js
      models
        chatModel.test.js
        produkModel.test.js
      services
        geminiService.test.js
      utils
        logger.middleware.test.js
        utils.test.js
        validateChatInput.middleware.test.js
    integration
      chat.test.js
      produk.test.js
      web-and-status.test.js
    security
      security.test.js
    fixtures
      chat.js
      produk.js
    setup
      test-app.js
      test-setup.js
```

## Catatan

- Seluruh pengujian pada `tests/` berjalan terisolasi menggunakan mock database (`pg`) dan mock `fetch`.
- Lihat laporan pengujian pada [tugas/week11-tugas.md](../tugas/week11-tugas.md) dan [tugas/week12-tugas.md](../tugas/week12-tugas.md).
