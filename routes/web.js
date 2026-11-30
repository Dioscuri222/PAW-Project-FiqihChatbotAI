const express = require('express');
const homeController = require('../controllers/homeController');
const chatController = require('../controllers/chatController');
const securityDemoController = require('../controllers/securityDemoController');

const router = express.Router();

router.get('/', homeController.index);
router.get('/chat', chatController.page);
router.get('/demo-keamanan', securityDemoController.page);
router.post('/demo-keamanan', securityDemoController.submit);

module.exports = router;
