# Behaviour Diagram — FiqihAI (`PAW-Project-FiqihChatbotAI`)

Dokumen ini memuat **Kelompok Behaviour Diagram (Pemodelan Perilaku)** standar **OMG UML 2.5** dalam format **Mermaid** yang telah disinkronkan dengan implementasi terbaru (Week 7–13): `middlewares/securityHeaders.js`, `middlewares/validateProduk.js`, `middlewares/chatRateLimit.js`, `middlewares/validateChatInput.js` (guardrail 2 lapis + fallback `fatwa_chunk` + `AMBIGU_PATTERNS`), `services/geminiService.js` (fallback model + `usageMetadata`), impor PDF/Markdown transaksional, serta 16 suite pengujian Vitest (111 tes).

Urutan diagram mengikuti alur dari fungsionalitas pengguna menuju detail interaksi antar-objek:
1. **2.1 Use Case Diagram**
2. **2.2 Activity Diagram** (`POST /api/chat` dan CRUD Produk)
3. **2.3 Sequence Diagram** (Aplikasi & Pengujian Otomatis)
4. **2.4 State Machine Diagram**

---

## 2.1 Use Case Diagram

Menentukan batasan sistem, aktor (`Pengguna / Mahasiswa`, `Admin / Pengelola`, `Pengembang / Penguji`), relasi generalisasi aktor (`Admin --|> Pengguna`), sistem eksternal `<<system>> Google Gemini API`, dan relasi `<<include>>` untuk kontrol keamanan serta RAG.

```mermaid
flowchart LR
  P(["Pengguna / Mahasiswa"])
  A(["Admin / Pengelola"])
  T(["Pengembang / Penguji"])
  L["&lt;&lt;system&gt;&gt;<br/>Google Gemini API"]
  A -- "mewarisi peran" --> P
  subgraph SYS["Sistem FiqihAI (PAW-Project-FiqihChatbotAI)"]
    UC1(["UC1. Lihat & Cari Katalog Modul (GET /, /api/produk?q=)"])
    UC2(["UC2. Kelola CRUD Produk Modul (POST/PUT/DELETE /api/produk)"])
    UC3(["UC3. Ajukan Pertanyaan Fiqih (GET /chat, POST /api/chat)"])
    UC4a(["UC4a. Rate Limit & Guardrail Chat (chatRateLimit, validateChatInput)"])
    UC4b(["UC4b. Validasi & Sanitasi Produk (validateProduk)"])
    UC5a(["UC5a. Query Produk Berparameter $1..$8 (ProdukModel)"])
    UC5b(["UC5b. Query RAG pg_trgm & Daftar Kitab (ChatModel)"])
    UC6(["UC6. Escape Output HTML / Anti-XSS (esc, fmt, EJS)"])
    UC7(["UC7. Impor Korpus PDF & MD Transaksional (importPdf.js)"])
    UC8(["UC8. Jalankan Uji Otomatis & Evaluasi AI/RAG (npm test, eval:rag, eval:ai)"])
    UC9(["UC9. Uji Lab Sanitasi & Escaping (/demo-keamanan · non-prod)"])
  end
  P --> UC1
  P --> UC3
  A --> UC2
  A --> UC7
  T --> UC9
  T --> UC8
  UC1 -. "include" .-> UC6
  UC1 -. "include" .-> UC5a
  UC3 -. "include" .-> UC6
  UC3 -. "include" .-> UC4a
  UC3 -. "include" .-> UC5b
  UC2 -. "include" .-> UC4b
  UC2 -. "include" .-> UC5a
  UC3 -- "HTTPS POST" --> L
```

> **Catatan Standar UML:** `securityHeaders.js` (CSP, `nosniff`, `DENY`) dan `logger.js` berlaku global untuk seluruh endpoint HTTP.

---

## 2.2 Activity Diagram

### 2.2a Activity Diagram: `POST /api/chat` (Rate Limit, Guardrail, RAG, & Anti-XSS)

Alur lengkap dari input di `views/chat.ejs` melalui `securityHeaders`, `logger.js`, `chatRateLimit`, `validateChatInput` (termasuk deteksi ambigu & fallback `fatwa_chunk`), `ChatModel`, dan `geminiService`, dengan **Merge Node** sebelum `Activity Final`.

```mermaid
flowchart TD
  S((Mulai)) --> A1["Pengguna mengetik pertanyaan di chat.ejs & klik Kirim"]
  A1 --> D1{"Input klien valid?<br/>(tidak kosong & <= 500)"}
  D1 -- "[Tidak]" --> E1["Tampilkan pesan peringatan di UI tanpa kirim request"]
  D1 -- "[Ya]" --> A2["Kirim POST /api/chat (limit 100 KB) → securityHeaders & logger.js"]
  A2 --> D_RL{"Lolos chatRateLimit<br/>(<= 20 req/menit per IP)?"}
  D_RL -- "[Melebihi]" --> E_RL["Respons 429 Too Many Requests"]
  D_RL -- "[Lolos]" --> D2{"validateChatInput:<br/>string valid & <= 500?"}
  D2 -- "[Tidak]" --> E2["Respons 400 Bad Request (pesan validasi)"]
  D2 -- "[Ya]" --> D3{"Lolos anti-injection, cek ambigu,<br/>& relevansi topik/katalog/fatwa_chunk?"}
  D3 -- "[Ambigu / Melanggar]" --> E3["Balas aman (blocked: true: ambiguous / injection / out_of_context)"]
  D3 -- "[Lolos]" --> A3["ChatModel: searchCatalog(), searchChunks(Top-5), & getChunkSources()"]
  A3 --> A4["geminiService.tanya(): pisahkan konteks kitab vs katalog & panggil Gemini API"]
  A4 --> D4{"Gemini API berhasil?"}
  D4 -- "[Gagal]" --> E4["Log detail di server; kirim 429/502/503/504 pesan informatif"]
  D4 -- "[Berhasil]" --> A5["200 OK: { reply, sources, usage } → render aman via esc() + fmt()"]
  E1 --> M{" "}
  E_RL --> M
  E2 --> M
  E3 --> M
  E4 --> M
  A5 --> M
  M --> Z((Selesai))
```

### 2.2b Activity Diagram: Validasi, Pencarian & CRUD Produk (`/api/produk` & `/?q=`)

Alur pencarian katalog (`GET /?q=`, `GET /api/produk?q=`) dan CRUD produk dengan middleware `securityHeaders`, `validateProduk`, query berparameter `$1..$8` di `ProdukModel` (termasuk escape wildcard `%`/`_`), respons `404` untuk ID tak ditemukan, serta pesan error generik.

```mermaid
flowchart TD
  S2((Mulai)) --> R1["Klien kirim GET /?q= atau GET/POST/PUT/DELETE /api/produk"]
  R1 --> R2["securityHeaders + express.json(100kb) + logger.js"]
  R2 --> D0{"validateProduk:<br/>id & body valid?"}
  D0 -- "[Tidak]" --> E0["400 Bad Request { sukses: false, detail: [...] }"]
  D0 -- "[Ya / GET]" --> R3["sanitasiTeks() → apiController / homeController"]
  R3 --> R4["ProdukModel: search(q) / CRUD via query berparameter $1..$8 (anti-SQLi)"]
  R4 --> D1{"Operasi DB berhasil?"}
  D1 -- "[Gagal]" --> E1["Log server + 500 Internal Server Error (pesan generik)"]
  D1 -- "[Ya]" --> D2{"Data ditemukan? (GET/PUT/DELETE :id)"}
  D2 -- "[Tidak]" --> E2["404 Not Found { pesan: 'Tidak ditemukan' }"]
  D2 -- "[Ada / Sukses]" --> R5["200 / 201 JSON atau render aman index.ejs (<%= %> + data-*)"]
  E0 --> M2{" "}
  E1 --> M2
  E2 --> M2
  R5 --> M2
  M2 --> Z2((Selesai))
```

---

## 2.3 Sequence Diagram

### 2.3a Sequence Diagram Aplikasi (`POST /api/chat`)

Urutan komunikasi antar-komponen saat memproses pesan chat memakai combined fragment **`alt` / `else`** resmi UML 2.5 serta peserta eksternal `<<system>> Google Gemini API`.

```mermaid
sequenceDiagram
  autonumber
  actor U as Pengguna
  participant B as Browser (chat.ejs)
  participant L as securityHeaders + logger + chatRateLimit
  participant V as validateChatInput
  participant C as chatController
  participant S as geminiService
  participant D as chatModel (PostgreSQL)
  participant G as <<system>> Google Gemini API

  U->>B: Ketik pertanyaan fiqih & klik Kirim
  B->>L: POST /api/chat { message } (maks 100 KB)
  alt Melebihi rate limit (>20 req/menit)
    L-->>B: 429 Too Many Requests
  else Lolos rate limit
    L->>V: pasang header keamanan → next()
    alt Input kosong / >500 / Ambigu / Prompt Injection / Out-of-Context
      V-->>B: 400 atau 200 { blocked: true, reason, reply }
    else Input valid & relevan (TOPIK / katalog / fatwa_chunk)
      V->>C: next() → chatController.chat(req, res)
      C->>S: geminiService.tanya(message)
      S->>D: searchCatalog(), searchChunks(Top-5), getChunkSources()
      D-->>S: catalog, hasilKatalog, chunks, chunkSources
      S->>G: POST generateContent (SYSTEM_INSTRUCTION + context)
      G-->>S: JSON candidates + usageMetadata (fallback jika 429/5xx)
      S-->>C: { reply, sources, usage } (filter [[TIDAK_ADA]])
      C-->>B: 200 OK { success: true, data }
    end
  end
  Note over B: Render aman via esc() & fmt() (Anti-XSS) dan simpan ke sessionStorage
  B-->>U: Tampilkan jawaban & daftar rujukan
```

### 2.3b Sequence Diagram Pengujian Otomatis (`npm test` & `npm run eval:rag`)

Urutan eksekusi pengujian otomatis (unit, integration, security, AI evaluation, dan golden QA) menggunakan operator **`opt`** resmi UML 2.5.

```mermaid
sequenceDiagram
  autonumber
  actor T as Pengembang / Penguji
  participant V as Vitest Runner
  participant K as Test Suites (Supertest)
  participant A as test-app.js (app.js)
  participant M as Middlewares (RateLimit, Produk, Chat)
  participant MK as Mock pg & Mock fetch

  T->>V: npm test (16 suite / 111 tes)
  V->>K: Muat unit/, integration/, security/, evaluation/
  K->>A: loadApp() + pasang spy mock pg & fetch
  opt Uji Validasi, SQLi, XSS, & Gate /demo-keamanan
    K->>M: POST /api/produk, GET /api/produk?q=' OR '1'='1, POST /demo-keamanan (prod)
    M-->>K: 400 / 200 (parameterized) / 404 (production gate)
  end
  opt Uji Guardrail AI, Rate Limit, & Error Handling (503 / 429)
    K->>M: POST /api/chat (normal, ambigu, injection, API key kosong, kuota 429)
    M->>MK: Mock DB & Mock Gemini API (tanpa kuota nyata)
    MK-->>K: Respons terverifikasi (tanpa kebocoran API key)
  end
  K->>V: Seluruh 111 assertion lulus
  V-->>T: Laporan hasil uji Vitest (16/16 suite lulus)
```

---

## 2.4 State Machine Diagram

Mendefinisikan perubahan status (`state`) antarmuka `views/chat.ejs` akibat kejadian (`event`) pengguna dan respons server.

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> [*]: tutup halaman
  Idle --> DiperiksaKlien: klik Kirim / Chip
  DiperiksaKlien --> DitolakKlien: [kosong / >500]
  DitolakKlien --> Idle: ubah input
  DiperiksaKlien --> Mengirim: [lolos validasi klien]
  Mengirim --> DitolakServer: [400 / 429 rate-limit / injeksi]
  DitolakServer --> Idle: ajukan ulang
  Mengirim --> GalatLayanan: [429 kuota / 5xx / jaringan]
  GalatLayanan --> Idle: coba lagi
  Mengirim --> Menampilkan: [200 OK (jawaban / klarifikasi)]
  Menampilkan --> Idle: pertanyaan baru / Hapus Chat
```
