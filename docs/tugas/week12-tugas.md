# Laporan Implementasi & Pengujian Keamanan Web — PPAW Week 12

> **Project:** FiqihAI (`PAW-Project-FiqihChatbotAI`) — Sistem Tanya Jawab & Rujukan Fiqih Kontemporer  
> **Kelas:** E (Kelompok 4)  
> **Topik:** Validasi Input Server-Side, Sanitasi Input, HTML Escaping, SQL Injection, dan Cross-Site Scripting (XSS)

---

## Ringkasan Perbaikan Keamanan (Sebelum vs Sesudah)

Sebelum pengujian akhir, ditemukan beberapa celah pada implementasi Week 7–11 dan telah diperbaiki pada commit Week 12:

| Area | Kondisi Awal | Perbaikan yang Diterapkan | Berkas Terkait |
|---|---|---|---|
| **Validasi Server-Side (`/api/produk`)** | `POST/PUT /api/produk` dan `:id` langsung diteruskan ke model tanpa pengecekan tipe/batas. | Middleware `validasiIdProduk` & `validasiBodyProduk` menolak input kosong, tipe salah, dan nilai ekstrem (`400 Bad Request`). | `middlewares/validateProduk.js`, `routes/api.js` |
| **Sanitasi Input** | Input string produk tidak di-trim atau dibersihkan karakter kontrolnya. | `sanitasiTeks()` membuang karakter kontrol (`\u0000-\u001F`), merapikan spasi ganda, dan melakukan `trim()`. | `middlewares/validateProduk.js` |
| **HTML Escaping & Inline Event** | Tombol Edit/Hapus di `views/index.ejs` memakai `onclick="bukaModalEdit('<%= ... %>')"`. | Diganti memakai atribut `data-*` + `addEventListener`, serta penambahan halaman lab `/demo-keamanan` untuk membandingkan `<%= %>` dan `<%- %>`. | `views/index.ejs`, `controllers/securityDemoController.js`, `views/demo-keamanan.ejs` |
| **Pencarian Produk Anti-SQLi** | Belum ada fitur pencarian produk di katalog untuk menguji SQL Injection. | Pencarian `ProdukModel.search(q)` dengan parameterized query PostgreSQL (`ILIKE $1`). | `models/produkModel.js`, `controllers/homeController.js`, `controllers/apiController.js` |
| **Header Keamanan & Batas Body** | Belum ada security headers HTTP dan batas payload JSON. | Menambahkan `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Content-Security-Policy`, `limit: '100kb'` (`413`), serta error handler global. | `middlewares/securityHeaders.js`, `app.js` |

---

## 1. Pengujian Validasi Input Server-Side

- **Target Pengujian:** `POST /api/produk`, `GET /api/produk/:id`, dan `POST /api/chat`.
- **Payload yang Diuji:**
  1. Angka sangat besar pada field `harga`: `999999999999`.
  2. Field wajib dikosongkan / tidak lengkap (misal `penulis`, `deskripsi`, `format` tidak dikirim).
  3. Tipe data tidak sesuai (`harga: "seribu"`, `stok: true`).
  4. Input kosong `""` pada `POST /api/chat` dan ID non-numerik `/api/produk/abc`.
- **Hasil Pengujian:**  
  Backend menolak seluruh payload tidak valid dengan status **HTTP 400 Bad Request** dan daftar rincian kesalahan (`detail`), meskipun validasi HTML (`required`) di frontend dilewati melalui `fetch` / `curl` / DevTools. Data tidak pernah tersimpan ke PostgreSQL.
- **Status:** **AMAN** — Validasi ditegakkan di layer middleware server (`middlewares/validateProduk.js` dan `middlewares/validateChatInput.js`).

![Screenshot 1 — Validasi Input Server-Side](./screenshot-week12/01-validasi-server.png)

---

## 2. Pengujian Sanitasi Input

- **Target Pengujian:** Halaman `/demo-keamanan` (Bagian 1) dan `POST /api/produk`.
- **Payload yang Diuji:**
  1. `"   Rizki Ramadan   "` (spasi berlebih di awal dan akhir).
  2. `"  <b>tes</b>  "` (spasi berlebih + karakter markup HTML).
- **Hasil Pengujian:**  
  - **Sebelum Sanitasi:** `"   Rizki Ramadan   "` (panjang 19 karakter), `"  <b>tes</b>  "` (panjang 14 karakter).
  - **Sesudah Sanitasi (`sanitasiTeks`):** `"Rizki Ramadan"` (panjang 13 karakter; spasi awal/akhir dan spasi ganda dibersihkan), `"<b>tes</b>"` (panjang 10 karakter).
  - **Sesudah Escape HTML:** `&lt;b&gt;tes&lt;/b&gt;` sehingga tidak dieksekusi sebagai tag HTML saat ditampilkan kembali, sementara makna data input yang valid tetap terjaga.
- **Status:** **AMAN**.

![Screenshot 2 — Sanitasi Input Before vs After](./screenshot-week12/02-sanitasi-input.png)

---

## 3. Pengujian HTML Escaping (`<%= %>` vs `<%- %>`)

- **Target Pengujian:** Halaman praktikum lokal `/demo-keamanan` (Bagian 2).
- **Payload yang Diuji:**
  1. `<b>apa gitu</b>`
  2. `<img src=x onerror=alert(1)>`
- **Perbandingan Hasil:**
  - **Auto-Escape (`<%= input %>`):** Tag `<b>apa gitu</b>` dan `<img src=x onerror=alert(1)>` ditampilkan **sebagai teks literal** di layar (`&lt;b&gt;...`, `&lt;img ...&gt;`). Teks tidak menjadi tebal dan `alert(1)` tidak dijalankan.
  - **Raw HTML (`<%- input %>`) [Simulasi Lokal]:** Browser memproses `<b>apa gitu</b>` menjadi teks **tebal**, serta merender elemen `<img>` dan mengeksekusi `onerror=alert(1)`!
- **Analisis:**  
  Output yang berasal dari pengguna **wajib menggunakan auto-escape (`<%= %>`) secara default** agar browser memperlakukan input sebagai teks, bukan markup HTML atau kode JavaScript yang dapat dieksekusi.
- **Status:** **AMAN pada seluruh halaman aplikasi utama (`views/index.ejs`, `views/chat.ejs`)** karena seluruh output pengguna memakai `<%= %>` atau fungsi `esc()`.

![Screenshot 3 — Perbandingan HTML Escaping](./screenshot-week12/03-html-escaping.png)

---

## 4. Pengujian SQL Injection

- **Target Pengujian:** Kolom pencarian katalog modul di `GET /?q=...` dan `GET /api/produk?q=...`.
- **Payload yang Diuji:**
  ```sql
  ' OR '1'='1
  ```
- **Hasil Pengujian:**  
  Aplikasi mengembalikan **0 modul ditemukan** (`Tidak ada modul yang cocok dengan kata kunci pencarian tersebut` / `jumlah: 0, data: []`) dan menampilkan kata kunci secara aman dengan auto-escape.
- **Analisis:**  
  Backend (`models/produkModel.js` dan `models/chatModel.js`) menggunakan **parameterized query** PostgreSQL (`ILIKE $1` dengan array parameter `[pola]`), bukan penggabungan string SQL manual. Akibatnya, payload `' OR '1'='1` selalu diperlakukan oleh database sebagai **data teks pencarian biasa**, bukan logika SQL.
- **Status:** **AMAN**.

![Screenshot 4 — Pengujian SQL Injection](./screenshot-week12/04-sql-injection.png)

---

## 5. Pengujian XSS (Cross-Site Scripting)

- **Target Pengujian:** Fitur Chatbot AI (`/chat` → `POST /api/chat`) dan pencarian (`/?q=...`).
- **Payload yang Diuji:**
  ```html
  <script>alert('XSS dari ' + document.cookie)</script>
  ```
- **Hasil Pengujian:**  
  1. Saat dikirim di `/chat`, middleware `middlewares/validateChatInput.js` mendeteksi input di luar konteks/guardrail dan memblokirnya dengan respons aman (`blocked: true`) tanpa memanggil Gemini API.
  2. Pada sisi klien (`views/chat.ejs`), fungsi `esc()` mengonversi karakter `<`, `>`, `"`, `'`, dan `&` sebelum pesan pengguna maupun balasan AI dimasukkan ke DOM, sehingga tag `<script>` hanya tampil sebagai teks biasa dan **tidak mengeksekusi JavaScript**.
  3. Seluruh halaman juga dilengkapi security headers dari `middlewares/securityHeaders.js`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, dan `Content-Security-Policy`.
- **Status:** **AMAN**.

![Screenshot 5 — Pengujian XSS pada Chat AI](./screenshot-week12/05-xss-chat.png)

---

## 6. Verifikasi Pengujian Otomatis (`npm test` & `npm run test:security`)

Selain pengujian manual melalui browser, seluruh skenario keamanan di atas juga diverifikasi secara otomatis menggunakan **Vitest + Supertest** pada berkas `tests/security/security.test.js`:

- `npm run test:security`: **1 file, 13 test case keamanan lulus** (validasi server-side, `413` body limit, sanitasi, auto-escape HTML, SQLi `' OR '1'='1`, XSS guardrail, dan security headers).
- `npm test`: **13 file, 93 test case lulus** (seluruh unit, integration, dan security tests).
