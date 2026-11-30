# Diagram Behavior — FiqihAI (`PAW-Project-FiqihChatbotAI`)

Diagram ini diadaptasi dari standar UML Pertemuan 12 (Keamanan Web) dan disesuaikan dengan kode aktual pada `PAW-Project-FiqihChatbotAI`: validasi klien (`views/chat.ejs`), middleware logger (`middlewares/logger.js`), guardrail input (`middlewares/validateChatInput.js`), query berparameter PostgreSQL (`models/produkModel.js`, `models/chatModel.js`), layanan RAG Gemini (`services/geminiService.js`), dan pengujian otomatis (`tests/`).

Semua diagram tersedia dalam tiga bentuk: **Mermaid** (di bawah ini), berkas sumber **draw.io** (`.drawio`), dan ekspor gambar **PNG** (`.png`) di folder `uml/behavior/`.

---

## B1. Use case diagram

Aktor dan fungsi utama pada sistem **FiqihAI**, termasuk lapisan pengamanan (validasi & guardrail input, query RAG berparameter, escape HTML anti-XSS, logging HTTP) dan pengujian otomatis.

- Sumber draw.io: [B1-use-case-diagram.drawio](./B1-use-case-diagram.drawio)
- Gambar PNG: [B1-use-case-diagram.png](./B1-use-case-diagram.png)

![B1 Use Case Diagram](./B1-use-case-diagram.png)

```mermaid
flowchart LR
  P(["Pengguna / Mahasiswa"])
  A(["Admin / Pengelola"])
  T(["Pengembang / Penguji"])
  L(["Google Gemini API"])
  subgraph SYS["Sistem FiqihAI (PAW-Project-FiqihChatbotAI)"]
    UC1(["UC1. Lihat Katalog Modul Fiqih (GET /, GET /api/produk)"])
    UC2(["UC2. Kelola CRUD Produk Modul (POST, PUT, DELETE /api/produk)"])
    UC3(["UC3. Ajukan Pertanyaan Fiqih (GET /chat, POST /api/chat)"])
    UC4(["UC4. Validasi & Guardrail Input (validateChatInput)"])
    UC5(["UC5. Query RAG Berparameter $1 (ChatModel)"])
    UC6(["UC6. Escape Output HTML / Anti-XSS (esc, fmt, EJS)"])
    UC7(["UC7. Impor Korpus PDF Kitab (npm run import-pdf)"])
    UC8(["UC8. Jalankan Pengujian Otomatis (npm test)"])
    UC9(["UC9. Catat Log HTTP Request (logger.js)"])
  end
  P --> UC1
  P --> UC3
  A --> UC2
  A --> UC7
  T --> UC8
  UC1 -. "include" .-> UC6
  UC3 -. "include" .-> UC6
  UC3 -. "include" .-> UC4
  UC3 -. "include" .-> UC5
  UC2 -. "include" .-> UC5
  UC2 -. "include" .-> UC9
  UC3 --> L
```

---

## B2a. Activity diagram: `POST /api/chat` (Guardrail, RAG, & Anti-XSS)

Alur lengkap dari input pengguna di `views/chat.ejs` hingga respons JSON. Cabang `400` mengembalikan pesan validasi, cabang guardrail mengembalikan `blocked: true` tanpa memanggil Gemini API, detail error Gemini hanya dicatat di log server (`502`/`503`/`504` pesan umum), dan output di-escape dengan `esc()` sebelum dirender.

- Sumber draw.io: [B2a-activity-chat-rag.drawio](./B2a-activity-chat-rag.drawio)
- Gambar PNG: [B2a-activity-chat-rag.png](./B2a-activity-chat-rag.png)

![B2a Activity Diagram Chat RAG](./B2a-activity-chat-rag.png)

```mermaid
flowchart TD
  S((Mulai)) --> A1["Pengguna mengetik pertanyaan di chat.ejs & klik Kirim"]
  A1 --> D1{"Input klien valid?<br/>(tidak kosong & <= 500)"}
  D1 -- "Tidak" --> E1["Tampilkan pesan peringatan di UI tanpa kirim request"]
  D1 -- "Ya" --> A2["Kirim POST /api/chat (JSON) → dicatat logger.js"]
  A2 --> D2{"validateChatInput:<br/>string valid & <= 500?"}
  D2 -- "Tidak" --> E2["Respons 400 Bad Request (pesan validasi)"]
  D2 -- "Ya" --> D3{"Lolos anti-prompt injection<br/>& topik/katalog?"}
  D3 -- "Melanggar" --> E3["Blokir aman (blocked: true) & balas pesan penolakan sopan"]
  D3 -- "Lolos" --> A3["ChatModel: searchCatalog() & searchChunks() dengan query berparameter ($1..$n)"]
  A3 --> A4["geminiService.tanya(): susun context & panggil Gemini API (retry + fallback model)"]
  A4 --> D4{"Gemini API berhasil?"}
  D4 -- "Gagal" --> E4["Log detail di server saja; kirim 502/503/504 pesan umum"]
  D4 -- "Berhasil" --> A5["200 OK: { reply, sources } → browser render via esc() + fmt()"]
  E1 --> Z((Selesai))
  E2 --> Z
  E3 --> Z
  E4 --> Z
  A5 --> Z
```

---

## B2b. Activity diagram: CRUD Katalog Produk & Keamanan Query (`/api/produk`)

Alur endpoint katalog produk (`GET`, `POST`, `PUT`, `DELETE /api/produk`) yang menggunakan query berparameter `$1..$8` di `models/produkModel.js` untuk mencegah SQL Injection dan tag EJS `<%= %>` untuk auto-escape HTML di `views/index.ejs`.

- Sumber draw.io: [B2b-activity-crud-produk-keamanan.drawio](./B2b-activity-crud-produk-keamanan.drawio)
- Gambar PNG: [B2b-activity-crud-produk-keamanan.png](./B2b-activity-crud-produk-keamanan.png)

![B2b Activity Diagram CRUD Produk](./B2b-activity-crud-produk-keamanan.png)

```mermaid
flowchart TD
  S2((Mulai)) --> R1["Klien mengirim request GET / POST / PUT / DELETE /api/produk"]
  R1 --> R2["logger.js mencatat method, URL, status, durasi & IP ke logs/logger.md"]
  R2 --> R3["apiController memanggil metode ProdukModel (getAll/getById/create/update/delete)"]
  R3 --> R4["PostgreSQL Pool: eksekusi query berparameter $1..$8 (anti-SQLi)"]
  R4 --> D1{"Operasi DB berhasil?"}
  D1 -- "Gagal" --> E1["500 Internal Server Error (kirim JSON error)"]
  D1 -- "Ya" --> D2{"Data ditemukan? (khusus GET :id)"}
  D2 -- "Tidak" --> E2["404 Not Found { pesan: 'Tidak ditemukan' }"]
  D2 -- "Ada / Sukses" --> R5["200 / 201 JSON & render aman di index.ejs dengan tag EJS <%= %>"]
  E1 --> Z2((Selesai))
  E2 --> Z2
  R5 --> Z2
```

---

## B3. Sequence diagram (aplikasi)

Urutan pesan saat pengguna mengajukan pertanyaan fiqih melalui `POST /api/chat`. Teks jawaban dari server selalu di-escape di browser memakai `esc()` dan `fmt()` sebelum dipasang ke DOM.

- Sumber draw.io: [B3-sequence-aplikasi.drawio](./B3-sequence-aplikasi.drawio)
- Gambar PNG: [B3-sequence-aplikasi.png](./B3-sequence-aplikasi.png)

![B3 Sequence Diagram Aplikasi](./B3-sequence-aplikasi.png)

```mermaid
sequenceDiagram
  autonumber
  actor U as Pengguna
  participant B as Browser (chat.ejs)
  participant L as logger.js
  participant V as validateChatInput
  participant C as chatController
  participant S as geminiService
  participant D as chatModel (PostgreSQL)
  participant G as Google Gemini API

  U->>B: Ketik pertanyaan fiqih & klik Kirim
  B->>L: POST /api/chat { message }
  L->>V: teruskan ke validateChatInput
  alt Input kosong / >500 / Prompt Injection / Out-of-Context
    V-->>B: 400 atau 200 { blocked: true, reply }
  else Input valid
    V->>C: next() → chatController.chat(req, res)
    C->>S: geminiService.tanya(message)
    S->>D: searchCatalog() & searchChunks($1..$n)
    D-->>S: catalog, hasilKatalog, chunks
    S->>G: POST generateContent (SYSTEM_INSTRUCTION + context)
    G-->>S: JSON candidates (atau fallback model jika 429/5xx)
    S-->>C: { reply, sources } (filter [[TIDAK_ADA]])
    C-->>B: 200 OK { success: true, data }
  end
  Note over B: Render aman via esc() & fmt() (Anti-XSS) dan simpan ke sessionStorage
  B-->>U: Tampilkan jawaban & daftar rujukan
```

---

## B4. Sequence diagram (pengujian otomatis & keamanan)

Urutan saat pengembang/penguji menjalankan `npm test` atau `npm run test:coverage` pada suite integrasi `tests/integration/chat.test.js` menggunakan Vitest dan Supertest dengan isolasi mock database (`pg`) serta mock Gemini `fetch`.

- Sumber draw.io: [B4-sequence-pengujian.drawio](./B4-sequence-pengujian.drawio)
- Gambar PNG: [B4-sequence-pengujian.png](./B4-sequence-pengujian.png)

![B4 Sequence Diagram Pengujian](./B4-sequence-pengujian.png)

```mermaid
sequenceDiagram
  autonumber
  actor T as Pengembang / Penguji
  participant V as Vitest Runner
  participant K as chat.test.js (Supertest)
  participant A as test-app.js (Express)
  participant M as validateChatInput + chatController
  participant MK as Mock pg & Mock fetch

  T->>V: npm test / npm run test:coverage
  V->>K: Muat suite tests/integration/chat.test.js
  K->>A: buatTestApp() + pasang mock pg & fetch
  rect rgb(254, 249, 195)
    Note over K,M: Skenario A: Uji Keamanan Input (Prompt Injection / Kosong / >500 karakter)
    K->>M: Supertest POST /api/chat (payload injeksi / invalid)
    M-->>K: 400 atau 200 { blocked: true } tanpa memanggil Gemini
  end
  rect rgb(236, 253, 245)
    Note over K,MK: Skenario B: Uji Alur Normal RAG + Rujukan
    K->>M: Supertest POST /api/chat ("hukum zakat profesi")
    M->>MK: Query mock pg & fetch mock Gemini
    MK-->>M: Fixture katalog & respons JSON mock
    M-->>K: 200 OK { reply, sources }
  end
  K->>V: expect(res.status) & expect(res.body) lulus
  V-->>T: Laporan hasil tes & V8 Code Coverage
```

---

## B5. State diagram

Perpindahan status antarmuka `views/chat.ejs` dari kondisi awal (`Idle`), validasi sisi klien, pemanggilan API, hingga menampilkan jawaban aman atau menangani penolakan/galat.

- Sumber draw.io: [B5-state-diagram.drawio](./B5-state-diagram.drawio)
- Gambar PNG: [B5-state-diagram.png](./B5-state-diagram.png)

![B5 State Diagram Chat UI](./B5-state-diagram.png)

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> DiperiksaKlien: klik Kirim / Chip
  DiperiksaKlien --> DitolakKlien: kosong / >500
  DitolakKlien --> Idle: ubah input
  DiperiksaKlien --> Mengirim: lolos validasi klien
  Mengirim --> DitolakServer: 400 / injeksi
  DitolakServer --> Idle: ajukan ulang
  Mengirim --> GalatLayanan: 5xx / jaringan
  GalatLayanan --> Idle: coba lagi
  Mengirim --> Menampilkan: 200 OK (esc/fmt + sessionStorage)
  Menampilkan --> Idle: pertanyaan baru / Hapus Chat
```

## Catatan

- Nama fungsi, endpoint, dan berkas mengikuti implementasi aktual di `PAW-Project-FiqihChatbotAI`.
- Seluruh berkas `.drawio` dapat dibuka dan disunting langsung di `app.diagrams.net`, Draw.io Desktop, maupun ekstensi Draw.io di VS Code.
