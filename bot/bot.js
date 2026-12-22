// bot/bot.js
// Controller bot Telegram yang mengelola siklus long polling dan delegasi ke handler command.
const telegramConfig = require('../config/telegram');
const { telegramRequest } = require('../utils/telegram');
const { handleUpdate } = require('./handler');

let pollingStarted = false;
let nextUpdateOffset;

async function pollOnce() {
  const payload = { timeout: telegramConfig.pollTimeoutSeconds, allowed_updates: ['message'] };
  if (nextUpdateOffset !== undefined) payload.offset = nextUpdateOffset;

  const updates = await telegramRequest('getUpdates', payload, {
    timeoutMs: (telegramConfig.pollTimeoutSeconds + 10) * 1000,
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
      await new Promise((resolve) => setTimeout(resolve, telegramConfig.retryDelayMs));
    }
  }
}

/**
 * Memulai long polling bot Telegram jika token dan chat ID admin tersedia.
 * @returns {void}
 */
function startPolling() {
  if (pollingStarted) return;
  const { token, adminChatId } = telegramConfig.getConfig();
  if (!token || !adminChatId) {
    console.warn('[Telegram] Bot belum aktif. Isi TELEGRAM_BOT_TOKEN dan TELEGRAM_CHAT_ID di .env.');
    return;
  }

  pollingStarted = true;
  console.log('[Telegram] Long polling bot dimulai.');
  pollingLoop();
}

module.exports = { startPolling, handleUpdate, pollOnce };
