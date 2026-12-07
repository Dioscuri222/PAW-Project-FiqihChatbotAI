const express = require('express');
const chatController = require('../controllers/chatController');
const validateChatInput = require('../middlewares/validateChatInput');
const { chatRateLimit } = require('../middlewares/chatRateLimit');

const router = express.Router();

// Dipasang di /api  =>  POST /api/chat
router.post('/chat', chatRateLimit, validateChatInput, chatController.chat);

module.exports = router;
