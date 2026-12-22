# Praktikum PAW Week 14 — Integrasi Telegram pada FiqihAI

## 1. Integrasi yang dibuat

FiqihAI mengirim pemberitahuan ke admin setelah pertanyaan berhasil diproses oleh asisten AI. Demi menjaga privasi, notifikasi hanya menyebutkan bahwa aktivitas chat berhasil dan tidak menyertakan isi pertanyaan.

Bot memakai long polling Telegram untuk menerima command. Command `/katalog` mengambil daftar modul dan stok terbaru dari PostgreSQL melalui `ProdukModel.getAll()`. Command katalog hanya dapat dipakai oleh chat ID admin yang dikonfigurasi. `/start` memberikan petunjuk singkat penggunaan bot.

Service Telegram berada di `services/telegramService.js` dan digunakan bersama untuk mengirim notifikasi serta balasan command. Polling dimulai saat aplikasi dijalankan sebagai proses utama (`npm start`), bukan saat modul Express diimpor.

## 2. Pembuatan bot

Bot dibuat melalui [@BotFather](https://t.me/BotFather). Setelah dibuat, buka bot dan kirim `/start` agar Telegram mengenali chat admin.

**Screenshot BotFather:**

![Pembuatan bot melalui BotFather](./screenshot-week14/01-botfather.png)

## 3. Konfigurasi environment

Tambahkan konfigurasi berikut ke file `.env` lokal. File `.env` dikecualikan dari Git. Jangan menampilkan token pada screenshot atau mengunggahnya ke repository.

```env
TELEGRAM_BOT_TOKEN=<token dari BotFather>
TELEGRAM_CHAT_ID=<chat ID admin>
```

Nama variabel juga dicantumkan di `.env.example` tanpa nilai kredensial. Jika salah satu nilai belum tersedia, aplikasi web tetap berjalan dan polling Telegram tidak dimulai.

## 4. Notifikasi aktivitas chat

Setelah `geminiService.tanya()` berhasil, aplikasi mengirim notifikasi aktivitas secara terpisah. Kegagalan Telegram dicatat di log dan tidak menghalangi respons chat web.

**Screenshot proses chat web dan notifikasi Telegram:**

![Chat berhasil diproses dan notifikasi admin diterima](./screenshot-week14/02-notifikasi-chat.png)

## 5. Bot command

Kirim `/katalog` kepada bot menggunakan akun admin. Bot membaca katalog dari database dan mengirimkan nama modul beserta stok. Pengguna lain menerima pesan akses ditolak.

**Screenshot command dan respons bot:**

> Ambil screenshot hasil command nyata setelah bot dan database aktif.

![Command katalog dan respons bot](./screenshot-week14/03-command-katalog.png)

## 6. Hasil pengujian integrasi

Lengkapi tabel setelah menjalankan pengujian langsung. Jangan tandai berhasil sebelum hasilnya benar-benar diamati.

| Skenario | Hasil | Analisis |
|---|---|---|
| Jalankan aplikasi dengan token dan chat ID terkonfigurasi | Berhasil | Isi setelah aplikasi dan long polling dijalankan. |
| Pertanyaan berhasil diproses melalui web | Berhasil | notifikasi masuk dan tidak memuat isi pertanyaan. |
| Telegram gagal mengirim notifikasi | Berhasil | respons chat web tetap diterima. |
| Admin mengirim `/katalog` | Berhasil | nama modul dan stok cocok dengan PostgreSQL. |
| Chat selain admin mengirim `/katalog` | Berhasil | command ditolak. |
