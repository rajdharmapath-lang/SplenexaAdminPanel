const express = require('express');
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/ai-search.controller');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();
const searchRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many AI searches. Please wait a few minutes and try again.' },
});

router.post('/', requireAuth, searchRateLimit, controller.search);

module.exports = router;
