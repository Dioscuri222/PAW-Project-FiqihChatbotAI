// utils/telegram.js
// Helper komunikasi HTTP ke Telegram Bot API agar dapat dipakai ulang oleh bot maupun controller.
const telegramConfig = require('../config/telegram');

/**
 * Mengirim permintaan POST ke endpoint metode Telegram Bot API.
 * @param {string} method - Nama metode API Telegram (mis. sendMessage, getUpdates).
 * @param {object} payload - Body JSON yang dikirim ke Telegram API.
 * @param {{ timeoutMs?: number }} [options] - Opsi timeout permintaan.
 * @returns {Promise<any>} Field `result` dari respons JSON Telegram API.
 */
async function telegramRequest(method, payload, options = {}) {
  const { token } = telegramConfig.getConfig();
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN belum dikonfigurasi.');

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs || telegramConfig.requestTimeoutMs
  );
  try {
    const response = await fetch(`${telegramConfig.apiBase}${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      throw new Error(`Telegram API ${method} gagal (HTTP ${response.status}).`);
    }
    return result.result;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Mengirim pesan teks ke chat ID Telegram dengan batas panjang aman.
 * @param {string|number} chatId - ID chat tujuan.
 * @param {string} text - Isi pesan teks.
 * @returns {Promise<object>} Respons objek pesan dari Telegram API.
 */
async function sendMessage(chatId, text) {
  return telegramRequest(
    'sendMessage',
    {
      chat_id: chatId,
      text: String(text).slice(0, telegramConfig.maxMessageLength),
      disable_web_page_preview: true,
    },
    { timeoutMs: telegramConfig.sendTimeoutMs }
  );
}

/**
 * Mengirim notifikasi aktivitas chat ke admin tanpa mengganggu alur respons web bila gagal.
 * @returns {Promise<boolean>} True jika notifikasi terkirim, false jika belum dikonfigurasi atau gagal.
 */
async function notifyChatActivity() {
  const { adminChatId } = telegramConfig.getConfig();
  if (!adminChatId) return false;

  try {
    await sendMessage(
      adminChatId,
      'Aktivitas FiqihAI: pertanyaan pengguna berhasil diproses oleh asisten.'
    );
    return true;
  } catch (err) {
    console.error('[Telegram] Gagal mengirim notifikasi aktivitas:', err.message);
    return false;
  }
}

module.exports = { telegramRequest, sendMessage, notifyChatActivity };
