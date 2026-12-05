const express = require('express');
const appConfigController = require('../controllers/app-config.controller');

const router = express.Router();

router.get('/', appConfigController.getPublicAppConfig);

module.exports = router;
