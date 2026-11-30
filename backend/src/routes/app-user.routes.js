const express = require('express');
const userController = require('../controllers/user.controller');
const { requireQuestionBankAdmin } = require('../middleware/question-bank-admin.middleware');

const router = express.Router();

router.get('/admin', requireQuestionBankAdmin, userController.listAdminAppUsers);
router.post(
  '/admin/:userId/assessment-resets',
  requireQuestionBankAdmin,
  userController.resetAdminAppUserAssessment,
);

module.exports = router;
