# Diagram Structural — FiqihAI (`PAW-Project-FiqihChatbotAI`)

Diagram ini mengikuti standar **OMG UML 2.5** dan sudah disinkronkan dengan struktur kode terbaru **Week 12**: `middlewares/securityHeaders.js`, `middlewares/validateProduk.js`, `controllers/securityDemoController.js`, `views/demo-keamanan.ejs`, `ProdukModel.search(q)`, serta `tests/security/security.test.js`.

Semua diagram tersedia dalam tiga bentuk: **Mermaid** (di bawah ini), berkas sumber **draw.io** (`.drawio`), dan ekspor gambar **PNG** (`.png`) di folder `uml/structural/`.

---

## S1. Class & Module diagram

Membedakan modul CommonJS (`<<module>>`), kelas OOP sejati (`<<class>> AppError`), dan entitas PostgreSQL (`<<entity>> Produk`, `<<entity>> FatwaChunk`) lengkap dengan *multiplicity*.

- Sumber draw.io: [S1-class-diagram.drawio](./S1-class-diagram.drawio)
- Gambar PNG: [S1-class-diagram.png](./S1-class-diagram.png)

![S1 Class Diagram](./S1-class-diagram.png)

```mermaid
classDiagram
direction LR
class Produk {
  <<entity>>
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
  <<entity>>
  +int id
  +string sumber
  +int halaman
  +string isi
}
class RouterIndex {
  <<module>>
  +router Router
}
class SecurityHeaders {
  <<module>>
  +string KEBIJAKAN_CSP
  +securityHeaders(req, res, next)
}
class LoggerMiddleware {
  <<module>>
  -string logPath
  +logger(req, res, next)
  -escapeMarkdown(text) string
}
class ValidateProduk {
  <<module>>
  +sanitasiTeks(nilai) string
  +validasiIdProduk(req, res, next)
  +validasiBodyProduk(req, res, next)
}
class ValidateChatInput {
  <<module>>
  -RegExp[] INJECTION_PATTERNS
  -RegExp TOPIK
  -RegExp SAPAAN
  +validate(req, res, next)
  -tolak(reply, alasan) JSON
}
class HomeController {
  <<module>>
  +index(req, res) Promise~void~
}
class ApiController {
  <<module>>
  +status(req, res)
  +produk(req, res)
  +getProdukById(req, res)
  +createProduk(req, res)
  +updateProduk(req, res)
  +deleteProduk(req, res)
}
class SecurityDemoController {
  <<module>>
  +page(req, res)
  +submit(req, res)
  -escapeHtml(teks) string
}
class ChatController {
  <<module>>
  +page(req, res)
  +chat(req, res) Promise~void~
}
class GeminiService {
  <<module>>
  -string SYSTEM_INSTRUCTION
  +tanya(message) Promise~Result~
  -buildContext(data) string
  -callModel(model, sys, msg)
  -callGemini(sys, msg)
  -extractReply(data) string
}
class AppError {
  <<class>>
  +int status
  +string message
  +constructor(status, message)
}
class ProdukModel {
  <<module>>
  +getAll() Promise~Produk[]~
  +search(kataKunci) Promise~Produk[]~
  +getById(id) Promise~Produk~
  +create(data) Promise~Produk~
  +update(id, data) Promise~Produk~
  +delete(id) Promise~void~
}
class ChatModel {
  <<module>>
  -Set~string~ STOPWORDS
  -string[][] VARIAN
  +tokenize(text) string[]
  +getCatalog() Promise~Produk[]~
  +searchCatalog(msg, limit)
  +searchChunks(msg, limit)
}
class DatabasePool {
  <<module>>
  +Pool pool
  +query(sql, params) Promise~Result~
  +end() Promise~void~
}
class GeminiConfig {
  <<module>>
  +string apiKey
  +string model
  +string fallbackModel
  +int timeoutMs
  +int maxMessageLength
  +float temperature
}

RouterIndex --> HomeController : GET /
RouterIndex --> ApiController : /api/produk
RouterIndex --> SecurityDemoController : /demo-keamanan
ValidateProduk --> ApiController : next()
ValidateProduk ..> SecurityDemoController : sanitasiTeks
ValidateChatInput --> ChatController : next()
HomeController --> ProdukModel : getAll / search
ApiController --> ProdukModel : CRUD / search ($1..$8)
ChatController --> GeminiService : tanya(msg)
GeminiService --> ChatModel : RAG context
GeminiService ..> AppError : throws
GeminiService ..> GeminiConfig : reads
ChatModel --> ProdukModel : getCatalog()
ProdukModel --> DatabasePool : db.query($1..$8)
ChatModel --> DatabasePool : db.query($1..$n)
ProdukModel "1" ..> "0..*" Produk : maps
ChatModel "1" ..> "0..*" FatwaChunk : queries
```

---

## S2. Component diagram

Interaksi antar-komponen termasuk middleware keamanan (`securityHeaders.js`, `validateProduk.js`, `validateChatInput.js`), halaman lab `/demo-keamanan`, pencarian aman `ProdukModel.search(q)`, dan suite pengujian `tests/security/`.

- Sumber draw.io: [S2-component-diagram.drawio](./S2-component-diagram.drawio)
- Gambar PNG: [S2-component-diagram.png](./S2-component-diagram.png)

![S2 Component Diagram](./S2-component-diagram.png)

```mermaid
flowchart LR
  subgraph BROWSER["Browser (Klien)"]
    V_IDX["views/index.ejs (Cari ?q=, <%= %> + data-*)"]
    V_CHAT["views/chat.ejs (esc, fmt, sessionStorage, Fetch API)"]
    V_DEMO["views/demo-keamanan.ejs (Lab Sanitasi & Escaping)"]
    V_CSS["Tailwind CSS (CDN) & views/partials/"]
  end
  subgraph SERVER["Server Node.js + Express.js (app.js · limit 100 KB)"]
    MW_SEC["securityHeaders.js & logger.js"]
    RT["routes/ (index, web, api, chat)"]
    MW_VP["middlewares/validateProduk.js"]
    MW_VC["middlewares/validateChatInput.js"]
    CT_H["homeController, apiController & securityDemoController"]
    CT_C["controllers/chatController.js"]
    MD_P["models/produkModel.js (search & CRUD $1..$8)"]
    SV_G["services/geminiService.js (RAG, retry, fallback)"]
    MD_C["models/chatModel.js (tokenize, fatwa_chunk)"]
    UT["utils/index.js, config/ & ErrorHandler"]
  end
  subgraph DATA["Basis Data & Berkas Lokal"]
    PG[("PostgreSQL (fiqih_ai): produk, fatwa_chunk")]
    LOGS["logs/logger.md"]
    PDF["scripts/importPdf.js (./pdf → chunk)"]
  end
  subgraph EXT["Layanan AI Eksternal"]
    GEM["Google Gemini API (HTTPS)"]
  end
  subgraph TESTS["Pengujian Otomatis (Vitest + Supertest · 93 Tes)"]
    TST["tests/unit/ (9), tests/integration/ (3), tests/security/ (1)"]
    MOCK["tests/fixtures/ & Mock pg / fetch"]
  end

  V_IDX -- "HTTP GET/CRUD" --> MW_SEC
  V_CHAT -- "POST /api/chat" --> MW_SEC
  V_DEMO -- "/demo-keamanan" --> MW_SEC
  MW_SEC --> RT
  MW_SEC -. "appendFile" .-> LOGS
  RT -- "/api/produk" --> MW_VP --> CT_H
  RT -- "POST /api/chat" --> MW_VC --> CT_C
  CT_H --> MD_P
  CT_C --> SV_G --> MD_C --> MD_P
  MD_P -- "TCP :5432 ($1..$8)" --> PG
  MD_C -- "SELECT fatwa_chunk" --> PG
  PDF -. "INSERT chunk" .-> PG
  SV_G -- "HTTPS POST" --> GEM
  TST -. "unit / integrasi / keamanan" .-> SERVER
```

---

## S3. Package diagram

Pembagian folder aplikasi `PAW-Project-FiqihChatbotAI` beserta relasi dependensi `<<use>>` antarfolder (termasuk `views/demo-keamanan.ejs`, `middlewares/securityHeaders.js`, `middlewares/validateProduk.js`, `controllers/securityDemoController.js`, dan `tests/security/`).

- Sumber draw.io: [S3-package-diagram.drawio](./S3-package-diagram.drawio)
- Gambar PNG: [S3-package-diagram.png](./S3-package-diagram.png)

![S3 Package Diagram](./S3-package-diagram.png)

```mermaid
flowchart TB
  ENTRY["root / entry<br/>(app.js, server.js, package.json, schema.sql)"]
  VIEWS["views/<br/>(index.ejs, chat.ejs, demo-keamanan.ejs, partials/)"]
  ROUTES["routes/<br/>(index.js, web.js, api.js, chat.js)"]
  MW["middlewares/<br/>(logger.js, securityHeaders.js, validateProduk.js, validateChatInput.js)"]
  CTRL["controllers/<br/>(homeController, apiController, chatController, securityDemoController)"]
  SVC["services/<br/>(geminiService.js)"]
  UTILS["utils/ & logs/<br/>(utils/index.js, logs/logger.md)"]
  MODELS["models/<br/>(produkModel.js, chatModel.js)"]
  CFG["config/<br/>(index.js, database.js, gemini.js)"]
  SCRIPTS["scripts/ & pdf/<br/>(importPdf.js, listModels.js, pdf/)"]
  TESTS["tests/ & vitest.config.js<br/>(unit/ 9, integration/ 3, security/ 1, fixtures/, setup/)"]

  ENTRY -. "<<use>>" .-> VIEWS
  ENTRY -. "<<use>>" .-> ROUTES
  ENTRY -. "<<use>> headers/logger" .-> MW
  ROUTES -. "<<use>>" .-> CTRL
  ROUTES -. "<<use>>" .-> MW
  MW -. "<<use>>" .-> UTILS
  MW -. "<<use>>" .-> MODELS
  CTRL -. "<<use>>" .-> MODELS
  CTRL -. "<<use>>" .-> SVC
  CTRL -. "<<use>>" .-> UTILS
  SVC -. "<<use>>" .-> MODELS
  SVC -. "<<use>>" .-> CFG
  MODELS -. "<<use>>" .-> CFG
  SCRIPTS -. "<<use>>" .-> CFG
  TESTS -. "<<use>> unit/integ/sec" .-> MODELS
  TESTS -. "<<use>> mock" .-> SVC
```

---

## S4. Deployment diagram

Topologi node eksekusi: perangkat klien (browser dengan CSP & `esc()`), server aplikasi Node.js + Express.js (`localhost:3000`, limit `100 KB`), PostgreSQL (`:5432`), Google Cloud AI (`HTTPS :443`), dan lingkungan pengujian Vitest (93 tes terisolasi).

- Sumber draw.io: [S4-deployment-diagram.drawio](./S4-deployment-diagram.drawio)
- Gambar PNG: [S4-deployment-diagram.png](./S4-deployment-diagram.png)

![S4 Deployment Diagram](./S4-deployment-diagram.png)

```mermaid
flowchart LR
  subgraph N1["Perangkat Klien (Browser)"]
    BR["index.ejs, chat.ejs, demo-keamanan.ejs (CSP, esc/fmt, data-*, sessionStorage)"]
  end
  subgraph N2["Server Aplikasi (localhost:3000)"]
    NODE["Node.js + Express.js (app.js · limit 100 KB, securityHeaders, validateProduk, validateChatInput)"]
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
    TEST["npm test / npm run test:security (93 tes · Mock pg & Mock fetch)"]
  end

  BR -- "HTTP :3000 (HTML & JSON)" --> NODE
  NODE -- "TCP :5432 (pg Pool)" --> PG
  NODE -- "HTTPS :443 (x-goog-api-key)" --> LLM
  TEST -. "uji terisolasi (tanpa DB/API nyata)" .-> NODE
```

## Catatan

- Seluruh diagram sudah diaudit terhadap standar OMG UML 2.5 dan disinkronkan dengan kode terbaru Week 12.
- Berkas `.drawio` dapat disunting ulang di `app.diagrams.net` atau Draw.io Desktop.
