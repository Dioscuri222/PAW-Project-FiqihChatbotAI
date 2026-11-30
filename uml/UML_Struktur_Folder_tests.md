# UML Struktur Folder `tests/` — FiqihAI (`PAW-Project-FiqihChatbotAI`)

Diagram ini mengikuti format dokumentasi struktur pengujian pada materi Pertemuan 12, disesuaikan dengan suite pengujian **Vitest + Supertest** di `PAW-Project-FiqihChatbotAI`. Buka di GitHub, VS Code (ekstensi Markdown Preview Mermaid), atau https://mermaid.live.

---

## 1. Diagram Komponen: struktur folder `tests/` dan ketergantungan

Menunjukkan pembagian folder `tests/` (`unit/`, `integration/`, `fixtures/`, `setup/`) dan modul aplikasi yang diuji oleh tiap kelompok tes.

```mermaid
flowchart TB
    subgraph TESTS["tests/ (Vitest + Supertest)"]
        direction TB
        UNIT["unit/<br/>controllers/ (api, chat, home)<br/>models/ (chatModel, produkModel)<br/>services/ (geminiService)<br/>utils/ (utils, logger, validateChatInput)"]
        INTEG["integration/<br/>chat.test.js<br/>produk.test.js<br/>web-and-status.test.js"]
        FIX["fixtures/<br/>chat.js, produk.js"]
        SETUP["setup/<br/>test-app.js, test-setup.js"]
    end

    subgraph APP["Kode Aplikasi FiqihAI"]
        APPJS["app.js"]
        ROUTES["routes/ (index, web, api, chat)"]
        CTRL["controllers/"]
        MW["middlewares/ (logger, validateChatInput)"]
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
    SETUP --> ROUTES
    SETUP --> CTRL
    SETUP --> MW
    SETUP --> CFG
    APPJS --> ROUTES
    APPJS --> MW
    ROUTES --> CTRL
    CTRL --> SVC
    CTRL --> MOD
    SVC --> MOD
    MOD --> CFG
```

---

## 2. Diagram Urutan (Sequence Diagram): tes integrasi endpoint `POST /api/chat`

Menjelaskan alur eksekusi `tests/integration/chat.test.js` saat menguji guardrail keamanan input (`validateChatInput`) dan alur normal RAG menggunakan mock PostgreSQL dan mock `fetch` Gemini.

```mermaid
sequenceDiagram
    autonumber
    participant T as integration/chat.test.js
    participant S as setup/test-app.js
    participant F as fixtures/chat.js
    participant MW as validateChatInput
    participant C as chatController
    participant SV as geminiService
    participant MK as Mock pg & Mock fetch

    T->>S: buatTestApp() (Express tanpa listen port tetap)
    T->>MK: Pasang stub pg.Pool.query & global.fetch
    T->>F: Ambil payload uji & data katalog tiruan
    T->>S: Supertest POST /api/chat (pesan kosong / injeksi)
    S->>MW: Validasi panjang & pola prompt injection
    MW-->>T: 400 Bad Request atau 200 { blocked: true }
    T->>S: Supertest POST /api/chat ("hukum zakat profesi")
    S->>MW: Lolos validasi
    MW->>C: chat(req, res)
    C->>SV: tanya(message)
    SV->>MK: Query katalog/chunks & POST mock Gemini
    MK-->>SV: Data fixture & candidates JSON
    SV-->>C: { reply, sources }
    C-->>T: 200 OK JSON
    T->>T: expect(res.status) & expect(res.body) lulus
```

---

## 3. Diagram Aktivitas: alur menjalankan pengujian & coverage

Menjelaskan perintah npm di `package.json`: `npm test`, `npm run test:unit`, `npm run test:integration`, dan `npm run test:coverage`.

```mermaid
flowchart TD
    START([Mulai]) --> PILIH{Perintah npm apa?}
    PILIH -->|npm test| ALL["vitest run (unit + integration)"]
    PILIH -->|npm run test:unit| UNIT["vitest run tests/unit (9 file)"]
    PILIH -->|npm run test:integration| INT["vitest run tests/integration (3 file)"]
    PILIH -->|npm run test:coverage| COV["vitest run --coverage (@vitest/coverage-v8)"]

    ALL --> MOCK["Jalankan dengan mock pg & mock fetch (tanpa DB nyata)"]
    UNIT --> MOCK
    INT --> MOCK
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
    fixtures
      chat.js
      produk.js
    setup
      test-app.js
      test-setup.js
```

## Catatan

- Seluruh pengujian pada `tests/` berjalan terisolasi menggunakan mock database (`pg`) dan mock `fetch`, sehingga tidak memerlukan koneksi PostgreSQL aktif maupun kunci API Gemini asli.
- Lihat hasil laporan pengujian sebelumnya pada [tugas/week11-tugas.md](../tugas/week11-tugas.md).
