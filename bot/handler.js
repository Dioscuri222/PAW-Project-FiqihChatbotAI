// bot/handler.js
// Menangani command yang diterima bot Telegram (/start dan /katalog khusus admin).
const ProdukModel = require('../models/produkModel');
const telegramConfig = require('../config/telegram');
const { sendMessage } = require('../utils/telegram');

/**
 * Memproses satu objek update pesan dari Telegram API.
 * @param {object} update - Payload update dari `getUpdates`.
 * @returns {Promise<void>}
 */
async function handleUpdate(update) {
  const message = update && update.message;
  const text = message && message.text;
  if (!text || !message.chat) return;

  const { adminChatId } = telegramConfig.getConfig();
  const chatId = String(message.chat.id);
  const command = text.trim().split(/\s+/)[0].split('@')[0].toLowerCase();

  if (command === '/start') {
    await sendMessage(chatId, 'FiqihAI Bot aktif. Command admin yang tersedia: /katalog');
    return;
  }

  if (command !== '/katalog') return;
  if (!adminChatId || chatId !== String(adminChatId)) {
    await sendMessage(chatId, 'Akses ditolak. Command ini hanya tersedia untuk admin.');
    return;
  }

  const produk = await ProdukModel.getAll();
  if (!produk.length) {
    await sendMessage(chatId, 'Katalog FiqihAI saat ini kosong.');
    return;
  }

  const lines = produk.map((item, index) => {
    const stok = item.stok == null ? 'tidak tersedia' : item.stok;
    return `${index + 1}. ${item.nama}\n   Stok: ${stok}`;
  });
  let chunk = `KATALOG FIQIHAI (${produk.length} modul)\n\n`;
  for (const line of lines) {
    if ((chunk + line + '\n\n').length > telegramConfig.maxMessageLength) {
      await sendMessage(chatId, chunk.trimEnd());
      chunk = '';
    }
    chunk += `${line}\n\n`;
  }
  if (chunk.trim()) await sendMessage(chatId, chunk.trimEnd());
}

module.exports = { handleUpdate };
