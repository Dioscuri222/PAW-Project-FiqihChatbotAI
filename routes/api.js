const express = require('express');
const apiController = require('../controllers/apiController');
const monitoringController = require('../controllers/monitoringController');
const { validasiIdProduk, validasiBodyProduk } = require('../middlewares/validateProduk');
const router = express.Router();

router.get('/status', apiController.status);
router.get('/metrics', monitoringController.metrics);
router.get('/produk', apiController.produk);
router.get('/produk/:id', validasiIdProduk, apiController.getProdukById);
router.post('/produk', validasiBodyProduk, apiController.createProduk);
router.put('/produk/:id', validasiIdProduk, validasiBodyProduk, apiController.updateProduk);
router.delete('/produk/:id', validasiIdProduk, apiController.deleteProduk);

module.exports = router;