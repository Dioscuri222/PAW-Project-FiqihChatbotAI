// config/telegram.js
// Konfigurasi koneksi dan batas pesan untuk bot Telegram FiqihAI.
module.exports = {
  apiBase: 'https://api.telegram.org/bot',
  pollTimeoutSeconds: 25,
  requestTimeoutMs: 35_000,
  sendTimeoutMs: 8_000,
  retryDelayMs: 3_000,
  maxMessageLength: 4000,
  /**
   * Mengambil kredensial bot Telegram dari environment variable saat runtime.
   * @returns {{ token: string|undefined, adminChatId: string|undefined }}
   */
  getConfig() {
    return {
      token: process.env.TELEGRAM_BOT_TOKEN,
      adminChatId: process.env.TELEGRAM_CHAT_ID,
    };
  },
};
