# Diagram Structural — FiqihAI (`PAW-Project-FiqihChatbotAI`)

Diagram ini diadaptasi dari standar UML Pertemuan 12 (Keamanan Web) dan disesuaikan dengan struktur kode aktual pada `PAW-Project-FiqihChatbotAI`: pemisahan `routes/`, `middlewares/` (`logger.js`, `validateChatInput.js`), `controllers/`, `services/geminiService.js`, `models/` (`produkModel.js`, `chatModel.js` dengan query berparameter PostgreSQL), `views/` (`index.ejs`, `chat.ejs`), `scripts/`, dan lapisan pengujian `tests/` (Vitest + Supertest).

Semua diagram tersedia dalam tiga bentuk: **Mermaid** (di bawah ini), berkas sumber **draw.io** (`.drawio`), dan ekspor gambar **PNG** (`.png`) di folder `uml/structural/`.

---

## S1. Class diagram

Kelas, modul aplikasi, entitas PostgreSQL (`schema.sql`), middleware guardrail/logger, service RAG, model query berparameter, dan utilitas.

- Sumber draw.io: [S1-class-diagram.drawio](./S1-class-diagram.drawio)
- Gambar PNG: [S1-class-diagram.png](./S1-class-diagram.png)

![S1 Class Diagram](./S1-class-diagram.png)

```mermaid
classDiagram
direction LR
class Produk {
  +int id
  +string nama
  +string kategori
  +string penulis
  +string deskripsi
  +int harga
  +int stok
  +string format
}
class FatwaChunk {
  +int id
  +string sumber
  +int halaman
  +string isi
}
class RouterIndex {
  +router Router
}
class LoggerMiddleware {
  -string logPath
  +logger(req, res, next)
  -escapeMarkdown(text) string
}
class ValidateChatInput {
  -RegExp[] INJECTION_PATTERNS
  -RegExp TOPIK
  -RegExp SAPAAN
  +validate(req, res, next)
  -tolak(reply, alasan) JSON
}
class HomeController {
  +index(req, res) Promise~void~
}
class ApiController {
  +status(req, res)
  +produk(req, res)
  +getProdukById(req, res)
  +createProduk(req, res)
  +updateProduk(req, res)
  +deleteProduk(req, res)
}
class ChatController {
  +page(req, res)
  +chat(req, res) Promise~void~
}
class GeminiService {
  -string SYSTEM_INSTRUCTION
  +tanya(message) Promise~Result~
  -buildContext(data) string
  -callModel(model, sys, msg)
  -callGemini(sys, msg)
  -extractReply(data) string
}
class AppError {
  +int status
  +string message
  +constructor(status, message)
}
class ProdukModel {
  +getAll() Promise~Produk[]~
  +getById(id) Promise~Produk~
  +create(data) Promise~Produk~
  +update(id, data) Promise~Produk~
  +delete(id) Promise~void~
}
class ChatModel {
  -Set~string~ STOPWORDS
  -string[][] VARIAN
  +tokenize(text) string[]
  +getCatalog() Promise~Produk[]~
  +searchCatalog(msg, limit)
  +searchChunks(msg, limit)
}
class DatabasePool {
  +Pool pool
  +query(sql, params) Promise~Result~
  +end() Promise~void~
}
class GeminiConfig {
  +string apiKey
  +string model
  +string fallbackModel
  +int timeoutMs
  +int maxMessageLength
  +float temperature
}
class Utils {
  +formatRupiah(nominal) string
  +formatTanggal(date) string
  +formatLogTerminal(m, u, s, d) string
}
class ImportPdfScript {
  -int UKURAN_CHUNK
  -int OVERLAP
  +bacaHalaman(file) string[]
  +bersihkan(t) string
  +pecah(teks) string[]
}

RouterIndex --> HomeController : GET /
RouterIndex --> ApiController : /api/produk
RouterIndex --> ValidateChatInput : POST /api/chat
ValidateChatInput --> ChatController : next()
ValidateChatInput ..> ChatModel : fallback katalog
LoggerMiddleware ..> Utils : formatLogTerminal
HomeController --> ProdukModel : getAll()
ApiController --> ProdukModel : CRUD $1..$8
ChatController --> GeminiService : tanya(msg)
GeminiService --> ChatModel : RAG context
GeminiService ..> AppError : throws
GeminiService ..> GeminiConfig : reads
ChatModel --> ProdukModel : getCatalog()
ProdukModel --> DatabasePool : db.query($1)
ChatModel --> DatabasePool : db.query($1..$n)
ImportPdfScript ..> DatabasePool : INSERT fatwa_chunk
ProdukModel ..> Produk : maps
ChatModel ..> FatwaChunk : queries
```

---

## S2. Component diagram

Interaksi antar-komponen dari Browser (`views/index.ejs`, `views/chat.ejs`), Server Node.js + Express.js (`app.js`, `middlewares/`, `routes/`, `controllers/`, `services/`, `models/`), basis data PostgreSQL + berkas lokal, layanan Google Gemini API, dan lapisan pengujian Vitest + Supertest.

- Sumber draw.io: [S2-component-diagram.drawio](./S2-component-diagram.drawio)
- Gambar PNG: [S2-component-diagram.png](./S2-component-diagram.png)

![S2 Component Diagram](./S2-component-diagram.png)

```mermaid
flowchart LR
  subgraph BROWSER["Browser (Klien)"]
    V_IDX["views/index.ejs (auto-escape <%= %>)"]
    V_CHAT["views/chat.ejs (esc, fmt, sessionStorage, Fetch API)"]
    V_CSS["Tailwind CSS (CDN) & views/partials/"]
  end
  subgraph SERVER["Server Node.js + Express.js (app.js)"]
    MW_LOG["middlewares/logger.js"]
    RT["routes/ (index, web, api, chat)"]
    MW_VAL["middlewares/validateChatInput.js (guardrail anti-injeksi)"]
    CT_H["homeController & apiController"]
    CT_C["controllers/chatController.js"]
    SV_G["services/geminiService.js (RAG, retry, fallback)"]
    MD_P["models/produkModel.js ($1..$8)"]
    MD_C["models/chatModel.js (tokenize, fatwa_chunk)"]
    UT["utils/index.js & config/"]
  end
  subgraph DATA["Basis Data & Berkas Lokal"]
    PG[("PostgreSQL (fiqih_ai): produk, fatwa_chunk")]
    LOGS["logs/logger.md"]
    PDF["scripts/importPdf.js (./pdf → chunk)"]
  end
  subgraph EXT["Layanan AI Eksternal"]
    GEM["Google Gemini API (HTTPS)"]
  end
  subgraph TESTS["Pengujian Otomatis (Vitest + Supertest)"]
    TST["tests/unit/ (9) & tests/integration/ (3)"]
    MOCK["tests/fixtures/ & Mock pg / fetch"]
  end

  V_IDX -- "HTTP GET/CRUD" --> MW_LOG
  V_CHAT -- "POST /api/chat" --> MW_LOG
  MW_LOG --> RT
  MW_LOG -. "appendFile" .-> LOGS
  RT --> CT_H
  RT -- "POST /api/chat" --> MW_VAL --> CT_C
  CT_H --> MD_P
  CT_C --> SV_G --> MD_C --> MD_P
  MD_P -- "TCP :5432 ($1)" --> PG
  MD_C -- "SELECT fatwa_chunk" --> PG
  PDF -. "INSERT chunk" .-> PG
  SV_G -- "HTTPS POST" --> GEM
  TST -. "HTTP via Supertest / unit" .-> SERVER
```

---

## S3. Package diagram

Pembagian folder aplikasi `PAW-Project-FiqihChatbotAI` dan relasi dependensi (`require`) antarfolder.

- Sumber draw.io: [S3-package-diagram.drawio](./S3-package-diagram.drawio)
- Gambar PNG: [S3-package-diagram.png](./S3-package-diagram.png)

![S3 Package Diagram](./S3-package-diagram.png)

```mermaid
flowchart TB
  ENTRY["root / entry<br/>(app.js, server.js, package.json, schema.sql)"]
  VIEWS["views/<br/>(index.ejs, chat.ejs, partials/)"]
  ROUTES["routes/<br/>(index.js, web.js, api.js, chat.js)"]
  MW["middlewares/<br/>(logger.js, validateChatInput.js)"]
  CTRL["controllers/<br/>(homeController, apiController, chatController)"]
  SVC["services/<br/>(geminiService.js)"]
  UTILS["utils/ & logs/<br/>(utils/index.js, logs/logger.md)"]
  MODELS["models/<br/>(produkModel.js, chatModel.js)"]
  CFG["config/<br/>(index.js, database.js, gemini.js)"]
  SCRIPTS["scripts/ & pdf/<br/>(importPdf.js, listModels.js, pdf/)"]
  TESTS["tests/ & vitest.config.js<br/>(unit/, integration/, fixtures/, setup/)"]

  ENTRY -. "EJS engine" .-> VIEWS
  ENTRY -. "mounts /" .-> ROUTES
  ENTRY -. "uses logger" .-> MW
  ROUTES -. "dispatches" .-> CTRL
  ROUTES -. "validateChatInput" .-> MW
  MW -. "log helper" .-> UTILS
  MW -. "searchCatalog" .-> MODELS
  CTRL -. "CRUD / query" .-> MODELS
  CTRL -. "tanya()" .-> SVC
  CTRL -. "formatRupiah" .-> UTILS
  SVC -. "RAG context" .-> MODELS
  SVC -. "gemini config" .-> CFG
  MODELS -. "pg Pool" .-> CFG
  SCRIPTS -. "pg Pool & Gemini" .-> CFG
  TESTS -. "unit & integrasi" .-> MODELS
  TESTS -. "mock fetch" .-> SVC
```

---

## S4. Deployment diagram

Topologi node tempat setiap bagian aplikasi berjalan: perangkat klien (browser), server aplikasi Node.js + Express.js (`localhost:3000`), server basis data PostgreSQL (`:5432`), layanan Google Cloud AI (`HTTPS :443`), dan lingkungan pengujian Vitest yang terisolasi.

- Sumber draw.io: [S4-deployment-diagram.drawio](./S4-deployment-diagram.drawio)
- Gambar PNG: [S4-deployment-diagram.png](./S4-deployment-diagram.png)

![S4 Deployment Diagram](./S4-deployment-diagram.png)

```mermaid
flowchart LR
  subgraph N1["Perangkat Klien (Browser)"]
    BR["index.ejs & chat.ejs (Tailwind CSS, esc/fmt, sessionStorage)"]
  end
  subgraph N2["Server Aplikasi (localhost:3000)"]
    NODE["Node.js + Express.js (app.js)"]
    ENV[".env (rahasia lokal: DB_*, GEMINI_API_KEY)"]
    LOGPDF["logs/logger.md & ./pdf + importPdf.js"]
  end
  subgraph N3["Server Basis Data PostgreSQL"]
    PG[("Database fiqih_ai (:5432): produk, fatwa_chunk")]
  end
  subgraph N4["Google Cloud AI (External)"]
    LLM["generativelanguage.googleapis.com (gemini-flash-lite-latest + fallback)"]
  end
  subgraph N5["Lingkungan Pengujian (Vitest)"]
    TEST["npm test / npm run test:coverage (Mock pg & Mock fetch)"]
  end

  BR -- "HTTP :3000 (HTML & JSON)" --> NODE
  NODE -- "TCP :5432 (pg Pool)" --> PG
  NODE -- "HTTPS :443 (x-goog-api-key)" --> LLM
  TEST -. "uji terisolasi (tanpa DB/API nyata)" .-> NODE
```

## Catatan

- Nama kelas, berkas, dan parameter mengikuti kode aktual pada `PAW-Project-FiqihChatbotAI`.
- Berkas `.drawio` dapat disunting ulang di `app.diagrams.net` atau Draw.io Desktop, sementara berkas `.png` siap langsung disisipkan ke dokumen laporan/presentasi.
