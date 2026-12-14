# Structure Diagram — FiqihAI (`PAW-Project-FiqihChatbotAI`)

Dokumen ini memuat **Kelompok Structure Diagram (Pemodelan Struktur)** standar **OMG UML 2.5** dalam format **Mermaid** yang telah disinkronkan dengan implementasi terbaru (Week 7–13): `middlewares/securityHeaders.js`, `middlewares/validateProduk.js`, `middlewares/validateChatInput.js`, `middlewares/chatRateLimit.js`, `models/chatModel.js` (`getChunkSources()`, `searchChunks()`), `services/geminiService.js` (`usageMetadata`, fallback model), indeks PostgreSQL `pg_trgm`, serta 16 suite pengujian Vitest (111 tes).

Struktur diagram mengikuti urutan pemodelan logis hingga infrastruktur fisik:
1. **1.1 Class Diagram**
2. **1.2 Object Diagram**
3. **1.3 Component Diagram**
4. **1.4 Deployment Diagram**

---

## 1.1 Class Diagram

Merancang struktur statis sistem berupa modul CommonJS (`<<module>>`), kelas OOP (`<<class>> AppError`), serta entitas PostgreSQL (`<<entity>> Produk`, `<<entity>> FatwaChunk`) beserta atribut, metode, dan relasinya.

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
  -int MAX_LOG_BYTES
  +logger(req, res, next)
  -escapeMarkdown(text) string
}

class ChatRateLimit {
  <<module>>
  +createRateLimiter(opts) Function
  +chatRateLimit(req, res, next)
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
  -RegExp AMBIGU_PATTERNS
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
  -extractUsage(data) object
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
  +delete(id) Promise~int~
}

class ChatModel {
  <<module>>
  -Set~string~ STOPWORDS
  -string[][] VARIAN
  +tokenize(text) string[]
  +getCatalog() Promise~Produk[]~
  +searchCatalog(msg, limit)
  +getChunkSources() Promise~string[]~
  +searchChunks(msg, limit)
}

class DatabasePool {
  <<module>>
  +Pool pool
  +query(sql, params) Promise~Result~
  +connect() Promise~Client~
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
RouterIndex --> SecurityDemoController : /demo-keamanan (non-prod)
RouterIndex --> ChatRateLimit : POST /api/chat
ChatRateLimit --> ValidateChatInput : next()
ValidateProduk --> ApiController : next()
ValidateProduk ..> SecurityDemoController : sanitasiTeks
ValidateChatInput --> ChatController : next()
ValidateChatInput ..> ChatModel : fallback catalog/chunk
HomeController --> ProdukModel : getAll / search
ApiController --> ProdukModel : CRUD / search ($1..$8)
ChatController --> GeminiService : tanya(msg)
GeminiService --> ChatModel : RAG context & sources
GeminiService ..> AppError : throws
GeminiService ..> GeminiConfig : reads
ChatModel --> ProdukModel : getAll()
ProdukModel --> DatabasePool : db.query($1..$8)
ChatModel --> DatabasePool : db.query($1..$n)
ProdukModel "1" ..> "0..*" Produk : maps
ChatModel "1" ..> "0..*" FatwaChunk : queries
```

---

## 1.2 Object Diagram

Menggambarkan contoh instansiasi nyata (snapshot objek pada satu waktu eksekusi) dari Class Diagram ketika pengguna mengajukan pertanyaan `"Bagaimana hukum zakat profesi?"` melalui `POST /api/chat` hingga menghasilkan jawaban beserta sitasi sumber dan metadata token.

```mermaid
classDiagram
direction LR

class reqChat["req1 : ChatRequest"] {
  method = "POST"
  path = "/api/chat"
  ip = "127.0.0.1"
  message = "Bagaimana hukum zakat profesi?"
}

class cfgGemini["cfg : GeminiConfig"] {
  model = "gemini-flash-lite-latest"
  fallbackModel = "gemini-3.1-flash-lite"
  timeoutMs = 15000
  temperature = 0.2
  maxMessageLength = 500
}

class chunk485["chunk1 : FatwaChunk"] {
  id = 1420
  sumber = "Hukum Zakat - Yusuf Al Qardhawi.pdf"
  halaman = 485
  isi = "Penghasilan dari pekerjaan atau profesi terbagi menjadi dua macam..."
}

class chunk487["chunk2 : FatwaChunk"] {
  id = 1426
  sumber = "Hukum Zakat - Yusuf Al Qardhawi.pdf"
  halaman = 487
  isi = "Penghasilan dari gaji dan semacamnya wajib dikeluarkan zakatnya bila mencapai nisab..."
}

class produk2["modul2 : Produk"] {
  id = 2
  nama = "Panduan Fiqih Zakat Saham, Reksadana, & Portofolio"
  kategori = "Zakat & Keuangan"
  penulis = "Dr. Yusuf Al-Qardhawi"
  harga = 72000
  stok = 42
}

class resChat["res1 : ChatResponse"] {
  httpStatus = 200
  success = true
  reply = "Berdasarkan Hukum Zakat (hlm. 485, 487), penghasilan profesi wajib dizakati bila mencapai nisab..."
  sourcesCount = 5
}

class usage1["usage1 : TokenUsage"] {
  promptTokens = 2002
  outputTokens = 246
  totalTokens = 2248
}

reqChat --> chunk485 : matched via searchChunks()
reqChat --> chunk487 : matched via searchChunks()
reqChat --> produk2 : matched via searchCatalog()
reqChat ..> cfgGemini : uses config
chunk485 --> resChat : cited in sources
chunk487 --> resChat : cited in sources
produk2 --> resChat : metadata context
resChat *-- usage1 : includes usageMetadata
```

---

## 1.3 Component Diagram

Mengelompokkan modul perangkat lunak fisik yang saling berinteraksi: antarmuka browser (EJS), server Express.js (middleware keamanan, rate limit, guardrail, controller, service, model), basis data PostgreSQL berindeks `pg_trgm`, skrip impor & evaluasi CLI, layanan Google Gemini API, dan suite pengujian Vitest.

```mermaid
flowchart LR
  subgraph BROWSER["Browser (Klien)"]
    V_IDX["views/index.ejs (Cari ?q=, CRUD modal, <%= %> + data-*)"]
    V_CHAT["views/chat.ejs (esc, fmt, sessionStorage, Fetch API)"]
    V_DEMO["views/demo-keamanan.ejs (Lab Sanitasi & Escaping · non-prod)"]
    V_CSS["Tailwind CSS (CDN) & views/partials/"]
  end

  subgraph SERVER["Server Node.js + Express.js (app.js · limit 100 KB)"]
    MW_SEC["securityHeaders.js & logger.js (maks 5 MB)"]
    RT["routes/ (index, web, api, chat)"]
    MW_VP["middlewares/validateProduk.js"]
    MW_RL["middlewares/chatRateLimit.js (20 req/mnt)"]
    MW_VC["middlewares/validateChatInput.js (guardrail + ambigu)"]
    CT_H["homeController, apiController & securityDemoController"]
    CT_C["controllers/chatController.js"]
    MD_P["models/produkModel.js (search & CRUD $1..$8)"]
    SV_G["services/geminiService.js (RAG, retry, fallback, usage)"]
    MD_C["models/chatModel.js (tokenize, getChunkSources, searchChunks)"]
    UT["utils/index.js, config/ & ErrorHandler"]
  end

  subgraph DATA["Basis Data, Berkas & Utilitas CLI"]
    PG[("PostgreSQL (fiqih_ai): produk, fatwa_chunk + indeks pg_trgm")]
    LOGS["logs/logger.md"]
    PDF["scripts/importPdf.js (./pdf .pdf/.md → transaksi batch)"]
    EVAL["scripts/evaluateAi.js & evaluateRag.js (Recall@5)"]
  end

  subgraph EXT["Layanan AI Eksternal"]
    GEM["Google Gemini API (HTTPS)"]
  end

  subgraph TESTS["Pengujian Otomatis (Vitest + Supertest · 16 Suite / 111 Tes)"]
    TST["unit/ (10), integration/ (3), security/ (1), evaluation/ (2)"]
    MOCK["tests/fixtures/ & Mock pg / fetch"]
  end

  V_IDX -- "HTTP GET/CRUD" --> MW_SEC
  V_CHAT -- "POST /api/chat" --> MW_SEC
  V_DEMO -- "/demo-keamanan" --> MW_SEC
  MW_SEC --> RT
  MW_SEC -. "appendFile" .-> LOGS
  RT -- "/api/produk" --> MW_VP --> CT_H
  RT -- "POST /api/chat" --> MW_RL --> MW_VC --> CT_C
  CT_H --> MD_P
  CT_C --> SV_G --> MD_C --> MD_P
  MD_P -- "TCP :5432 ($1..$8)" --> PG
  MD_C -- "SELECT fatwa_chunk (pg_trgm)" --> PG
  PDF -. "BEGIN/INSERT/COMMIT" .-> PG
  EVAL -. "benchmark RAG & AI" .-> SERVER
  SV_G -- "HTTPS POST" --> GEM
  TST -. "unit / integrasi / keamanan / AI" .-> SERVER
```

---

## 1.4 Deployment Diagram

Memetakan penempatan komponen perangkat lunak ke dalam node infrastruktur eksekusi: perangkat klien (browser), server aplikasi Node.js (`localhost:3000`), server basis data PostgreSQL (`:5432`), layanan eksternal Google Cloud AI (`HTTPS :443`), serta lingkungan pengujian lokal Vitest.

```mermaid
flowchart LR
  subgraph N1["Node: Perangkat Klien (Browser)"]
    BR["index.ejs, chat.ejs, demo-keamanan.ejs (CSP, esc/fmt, data-*, sessionStorage)"]
  end

  subgraph N2["Node: Server Aplikasi (localhost:3000)"]
    NODE["Node.js + Express.js (app.js · limit 100 KB, securityHeaders, chatRateLimit, validateProduk, validateChatInput)"]
    ENV[".env (rahasia lokal: DB_*, GEMINI_API_KEY)"]
    LOGPDF["logs/logger.md & ./pdf (.pdf/.md) + importPdf.js"]
  end

  subgraph N3["Node: Server Basis Data PostgreSQL"]
    PG[("Database fiqih_ai (:5432): produk, fatwa_chunk (GIN pg_trgm & B-tree sumber)")]
  end

  subgraph N4["Node: Google Cloud AI (External)"]
    LLM["generativelanguage.googleapis.com (gemini-flash-lite-latest + gemini-3.1-flash-lite)"]
  end

  subgraph N5["Node: Lingkungan Pengujian & Evaluasi (Lokal)"]
    TEST["npm test (111 tes · Mock pg & fetch) & npm run eval:rag / eval:ai"]
  end

  BR -- "HTTP :3000 (HTML & JSON)" --> NODE
  NODE -- "TCP :5432 (pg Pool + error handler)" --> PG
  NODE -- "HTTPS :443 (x-goog-api-key)" --> LLM
  TEST -. "uji terisolasi & benchmark" .-> NODE
```
