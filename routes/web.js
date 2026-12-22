// routes/web.js
// Pemetaan halaman web (EJS): beranda, chatbot, dan lab keamanan lokal.
const express = require('express');
const homeController = require('../controllers/homeController');
const chatController = require('../controllers/chatController');
const securityDemoController = require('../controllers/securityDemoController');
const monitoringController = require('../controllers/monitoringController');

const router = express.Router();

// Memblokir akses lab keamanan di mode production kecuali ENABLE_SECURITY_DEMO=true.
function onlyNonProduction(req, res, next) {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_SECURITY_DEMO !== 'true') {
    return res.status(404).send('Halaman tidak ditemukan');
  }
  next();
}

router.get('/health', monitoringController.health);
router.get('/ready', monitoringController.ready);
router.get('/', homeController.index);
router.get('/chat', chatController.page);
router.get('/demo-keamanan', onlyNonProduction, securityDemoController.page);
router.post('/demo-keamanan', onlyNonProduction, securityDemoController.submit);

module.exports = router;
