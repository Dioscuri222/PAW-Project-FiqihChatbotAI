# Diagram Behavior — FiqihAI (`PAW-Project-FiqihChatbotAI`)

Diagram ini mengikuti standar **OMG UML 2.5** dan sudah disinkronkan dengan implementasi penuh **Week 12 (Keamanan Web)**: `middlewares/securityHeaders.js`, `middlewares/validateProduk.js` (`sanitasiTeks`, validasi batas nilai & ID), `middlewares/validateChatInput.js`, pencarian aman `ProdukModel.search(q)`, lab keamanan `/demo-keamanan`, dan pengujian keamanan `tests/security/security.test.js`.

Semua diagram tersedia dalam tiga bentuk: **Mermaid** (di bawah ini), berkas sumber **draw.io** (`.drawio`), dan ekspor gambar **PNG** (`.png`) di folder `uml/behavior/`.

---

## B1. Use case diagram

Aktor manusia (`Pengguna / Mahasiswa`, `Admin / Pengelola`, `Pengembang / Penguji`) dengan relasi **Actor Generalization** (`Admin --|> Pengguna`, sehingga Admin mewarisi `UC1` dan `UC3`), sistem eksternal `<<system>> Google Gemini API`, dan dekomposisi kontrol keamanan (`<<include>>`) yang akurat per modul.

- Sumber draw.io: [B1-use-case-diagram.drawio](./B1-use-case-diagram.drawio)
- Gambar PNG: [B1-use-case-diagram.png](./B1-use-case-diagram.png)

![B1 Use Case Diagram](./B1-use-case-diagram.png)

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
    UC4a(["UC4a. Guardrail & Validasi Chat (validateChatInput)"])
    UC4b(["UC4b. Validasi & Sanitasi Produk (validateProduk)"])
    UC5a(["UC5a. Query Produk Berparameter $1..$8 (ProdukModel)"])
    UC5b(["UC5b. Query RAG Berparameter $1 (ChatModel)"])
    UC6(["UC6. Escape Output HTML / Anti-XSS (esc, fmt, EJS)"])
    UC7(["UC7. Impor Korpus PDF Kitab (npm run import-pdf)"])
    UC8(["UC8. Jalankan Uji Otomatis & Keamanan (npm test / test:security)"])
    UC9(["UC9. Uji Lab Sanitasi & Escaping (/demo-keamanan)"])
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

## B2a. Activity diagram: `POST /api/chat` (Guardrail, RAG, & Anti-XSS)

Alur lengkap dari input di `views/chat.ejs` melalui `securityHeaders`, `logger.js`, `validateChatInput`, `ChatModel`, dan `geminiService`, dengan **Merge Node** sebelum `Activity Final`.

- Sumber draw.io: [B2a-activity-chat-rag.drawio](./B2a-activity-chat-rag.drawio)
- Gambar PNG: [B2a-activity-chat-rag.png](./B2a-activity-chat-rag.png)

![B2a Activity Diagram Chat RAG](./B2a-activity-chat-rag.png)

```mermaid
flowchart TD
  S((Mulai)) --> A1["Pengguna mengetik pertanyaan di chat.ejs & klik Kirim"]
  A1 --> D1{"Input klien valid?<br/>(tidak kosong & <= 500)"}
  D1 -- "[Tidak]" --> E1["Tampilkan pesan peringatan di UI tanpa kirim request"]
  D1 -- "[Ya]" --> A2["Kirim POST /api/chat (limit 100 KB) → securityHeaders & logger.js"]
  A2 --> D2{"validateChatInput:<br/>string valid & <= 500?"}
  D2 -- "[Tidak]" --> E2["Respons 400 Bad Request (pesan validasi)"]
  D2 -- "[Ya]" --> D3{"Lolos anti-prompt injection<br/>& topik/katalog?"}
  D3 -- "[Melanggar]" --> E3["Blokir aman (blocked: true) & balas pesan penolakan sopan"]
  D3 -- "[Lolos]" --> A3["ChatModel: searchCatalog() & searchChunks() ($1..$n)"]
  A3 --> A4["geminiService.tanya(): context & panggil Gemini API (retry + fallback)"]
  A4 --> D4{"Gemini API berhasil?"}
  D4 -- "[Gagal]" --> E4["Log detail di server saja; kirim 502/503/504 pesan umum"]
  D4 -- "[Berhasil]" --> A5["200 OK: { reply, sources } → browser render via esc() + fmt()"]
  E1 --> M{" "}
  E2 --> M
  E3 --> M
  E4 --> M
  A5 --> M
  M --> Z((Selesai))
```

---

## B2b. Activity diagram: Validasi, Pencarian & CRUD Produk (`/api/produk` & `/?q=`)

Alur pencarian katalog (`GET /?q=`, `GET /api/produk?q=`) dan CRUD produk dengan middleware `securityHeaders`, `validateProduk` (`validasiIdProduk`, `validasiBodyProduk`, `sanitasiTeks`), query berparameter `$1..$8` di `ProdukModel`, dan **Merge Node** sebelum `Activity Final`.

- Sumber draw.io: [B2b-activity-crud-produk-keamanan.drawio](./B2b-activity-crud-produk-keamanan.drawio)
- Gambar PNG: [B2b-activity-crud-produk-keamanan.png](./B2b-activity-crud-produk-keamanan.png)

![B2b Activity Diagram CRUD Produk](./B2b-activity-crud-produk-keamanan.png)

```mermaid
flowchart TD
  S2((Mulai)) --> R1["Klien kirim GET /?q= atau GET/POST/PUT/DELETE /api/produk"]
  R1 --> R2["securityHeaders + express.json(100kb) + logger.js"]
  R2 --> D0{"validateProduk:<br/>id & body valid?"}
  D0 -- "[Tidak]" --> E0["400 Bad Request { sukses: false, detail: [...] }"]
  D0 -- "[Ya / GET]" --> R3["sanitasiTeks() → apiController / homeController"]
  R3 --> R4["ProdukModel: search(q) / CRUD via query berparameter $1..$8 (anti-SQLi)"]
  R4 --> D1{"Operasi DB berhasil?"}
  D1 -- "[Gagal]" --> E1["500 Internal Server Error (pesan error umum)"]
  D1 -- "[Ya]" --> D2{"Data ditemukan? (GET :id)"}
  D2 -- "[Tidak]" --> E2["404 Not Found { pesan: 'Tidak ditemukan' }"]
  D2 -- "[Ada / Sukses]" --> R5["200 / 201 JSON atau render aman index.ejs (<%= %> + data-*)"]
  E0 --> M2{" "}
  E1 --> M2
  E2 --> M2
  R5 --> M2
  M2 --> Z2((Selesai))
```

---

## B3. Sequence diagram (aplikasi)

Urutan pesan `POST /api/chat` memakai combined fragment **`alt` / `else`** resmi UML 2.5 serta peserta eksternal `<<system>> Google Gemini API`.

- Sumber draw.io: [B3-sequence-aplikasi.drawio](./B3-sequence-aplikasi.drawio)
- Gambar PNG: [B3-sequence-aplikasi.png](./B3-sequence-aplikasi.png)

![B3 Sequence Diagram Aplikasi](./B3-sequence-aplikasi.png)

```mermaid
sequenceDiagram
  autonumber
  actor U as Pengguna
  participant B as Browser (chat.ejs)
  participant L as securityHeaders + logger.js
  participant V as validateChatInput
  participant C as chatController
  participant S as geminiService
  participant D as chatModel (PostgreSQL)
  participant G as <<system>> Google Gemini API

  U->>B: Ketik pertanyaan fiqih & klik Kirim
  B->>L: POST /api/chat { message } (maks 100 KB)
  L->>V: pasang CSP/nosniff/DENY → next()
  alt Input kosong / >500 / Prompt Injection / XSS / Out-of-Context
    V-->>B: 400 atau 200 { blocked: true, reply }
  else Input valid & relevan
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

## B4. Sequence diagram (pengujian keamanan otomatis)

Urutan eksekusi `npm run test:security` (`tests/security/security.test.js`) menggunakan operator **`opt`** resmi UML 2.5.

- Sumber draw.io: [B4-sequence-pengujian.drawio](./B4-sequence-pengujian.drawio)
- Gambar PNG: [B4-sequence-pengujian.png](./B4-sequence-pengujian.png)

![B4 Sequence Diagram Pengujian](./B4-sequence-pengujian.png)

```mermaid
sequenceDiagram
  autonumber
  actor T as Pengembang / Penguji
  participant V as Vitest Runner
  participant K as security.test.js (Supertest)
  participant A as test-app.js (app.js)
  participant M as validateProduk / validateChatInput
  participant MK as Mock pg & Mock fetch

  T->>V: npm run test:security (atau npm test)
  V->>K: Muat suite tests/security/security.test.js
  K->>A: loadApp() + pasang spy mock pg & fetch
  opt Uji Validasi Server-Side & XSS Chat
    K->>M: POST /api/produk (harga ekstrem) & POST /api/chat (<script>)
    M-->>K: 400 Bad Request / 200 { blocked: true } tanpa memanggil Gemini
  end
  opt Uji SQL Injection (' OR '1'='1), Escaping & Security Headers
    K->>A: GET /api/produk?q=' OR '1'='1 & GET /chat
    A->>MK: db.query("... ILIKE $1", ["%' OR '1'='1%"])
    MK-->>A: rows: [] (parameterized, bukan seluruh tabel)
    A-->>K: 200 OK (jumlah: 0) + CSP, nosniff, DENY, tanpa X-Powered-By
  end
  K->>V: Semua 13 assertion keamanan lulus
  V-->>T: Laporan hasil uji Vitest (93/93 tes lulus)
```

---

## B5. State diagram

Perpindahan status antarmuka `views/chat.ejs` dari kondisi awal (`[*]`), validasi klien, pengiriman request ke API, hingga tampilan hasil aman, galat, atau tutup halaman (`[*]`).

- Sumber draw.io: [B5-state-diagram.drawio](./B5-state-diagram.drawio)
- Gambar PNG: [B5-state-diagram.png](./B5-state-diagram.png)

![B5 State Diagram Chat UI](./B5-state-diagram.png)

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> [*]: tutup halaman
  Idle --> DiperiksaKlien: klik Kirim / Chip
  DiperiksaKlien --> DitolakKlien: [kosong / >500]
  DitolakKlien --> Idle: ubah input
  DiperiksaKlien --> Mengirim: [lolos validasi klien]
  Mengirim --> DitolakServer: [400 / injeksi]
  DitolakServer --> Idle: ajukan ulang
  Mengirim --> GalatLayanan: [5xx / jaringan]
  GalatLayanan --> Idle: coba lagi
  Mengirim --> Menampilkan: [200 OK]
  Menampilkan --> Idle: pertanyaan baru / Hapus Chat
```

## Catatan

- Seluruh diagram sudah diaudit terhadap standar OMG UML 2.5 dan disinkronkan dengan kode terbaru Week 12.
- Berkas `.drawio` dapat disunting ulang di `app.diagrams.net` atau Draw.io Desktop.
