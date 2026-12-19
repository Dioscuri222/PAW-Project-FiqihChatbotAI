// Komunikasi Telegram bersama untuk notifikasi aktivitas dan command admin.
const ProdukModel = require('../models/produkModel');

const API_BASE = 'https://api.telegram.org/bot';
const POLL_TIMEOUT_SECONDS = 25;
const REQUEST_TIMEOUT_MS = 35_000;
const RETRY_DELAY_MS = 3_000;
const MAX_MESSAGE_LENGTH = 4000;

let pollingStarted = false;
let nextUpdateOffset;

function getConfig() {
  return {
    token: process.env.TELEGRAM_BOT_TOKEN,
    adminChatId: process.env.TELEGRAM_CHAT_ID,
  };
}

async function telegramRequest(method, payload, options = {}) {
  const { token } = getConfig();
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN belum dikonfigurasi.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE}${token}/${method}`, {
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

async function sendMessage(chatId, text) {
  return telegramRequest('sendMessage', {
    chat_id: chatId,
    text: String(text).slice(0, MAX_MESSAGE_LENGTH),
    disable_web_page_preview: true,
  }, { timeoutMs: 8_000 });
}

async function notifyChatActivity() {
  const { adminChatId } = getConfig();
  if (!adminChatId) return false;

  try {
    await sendMessage(adminChatId, 'Aktivitas FiqihAI: pertanyaan pengguna berhasil diproses oleh asisten.');
    return true;
  } catch (err) {
    // Jangan biarkan kegagalan layanan Telegram mengganggu respons aplikasi web.
    console.error('[Telegram] Gagal mengirim notifikasi aktivitas:', err.message);
    return false;
  }
}

async function handleUpdate(update) {
  const message = update && update.message;
  const text = message && message.text;
  if (!text || !message.chat) return;

  const { adminChatId } = getConfig();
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
  const header = `KATALOG FIQIHAI (${produk.length} modul)\n\n`;
  let chunk = header;
  for (const line of lines) {
    if ((chunk + line + '\n\n').length > MAX_MESSAGE_LENGTH) {
      await sendMessage(chatId, chunk.trimEnd());
      chunk = '';
    }
    chunk += `${line}\n\n`;
  }
  if (chunk.trim()) await sendMessage(chatId, chunk.trimEnd());
}

async function pollOnce() {
  const payload = { timeout: POLL_TIMEOUT_SECONDS, allowed_updates: ['message'] };
  if (nextUpdateOffset !== undefined) payload.offset = nextUpdateOffset;
  const updates = await telegramRequest('getUpdates', payload, {
    timeoutMs: (POLL_TIMEOUT_SECONDS + 10) * 1000,
  });

  for (const update of updates) {
    nextUpdateOffset = update.update_id + 1;
    try {
      await handleUpdate(update);
    } catch (err) {
      console.error('[Telegram] Gagal memproses update:', err.message);
    }
  }
}

async function pollingLoop() {
  while (pollingStarted) {
    try {
      await pollOnce();
    } catch (err) {
      console.error('[Telegram] Long polling gagal; mencoba kembali:', err.message);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}

function startPolling() {
  if (pollingStarted) return;
  const { token, adminChatId } = getConfig();
  if (!token || !adminChatId) {
    console.warn('[Telegram] Bot belum aktif. Isi TELEGRAM_BOT_TOKEN dan TELEGRAM_CHAT_ID di .env.');
    return;
  }

  pollingStarted = true;
  console.log('[Telegram] Long polling bot dimulai.');
  pollingLoop();
}

module.exports = { notifyChatActivity, startPolling, handleUpdate };
