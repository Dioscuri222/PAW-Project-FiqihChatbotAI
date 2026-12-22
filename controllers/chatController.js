// controllers/chatController.js
const geminiService = require('../services/geminiService');
const telegramService = require('../services/telegramService');
const config = require('../config/app');
const gemini = require('../config/gemini');

// GET /chat — halaman AI Assistant
exports.page = (req, res) => {
  res.render('chat', {
    judul: `${config.appName} - Tanya Fiqih (AI Assistant)`,
    config,
    maxLength: gemini.maxMessageLength,
  });
};

// POST /api/chat
exports.chat = async (req, res) => {
  try {
    const { reply, sources, usage } = await geminiService.tanya(req.body.message);
    const data = usage ? { reply, sources, usage } : { reply, sources };
    // Notifikasi berjalan terpisah agar gangguan Telegram tidak menahan balasan chat.
    telegramService.notifyChatActivity().catch((err) => {
      console.error('[Telegram] Notifikasi aktivitas gagal:', err.message);
    });
    res.json({ success: true, data });
  } catch (err) {
    const status = err.status || 500;
    if (!err.status) console.error('[chat] Error tak terduga:', err);
    res.status(status).json({
      success: false,
      message: err.status ? err.message : 'Terjadi kesalahan pada server.',
    });
  }
};
