const express = require('express');
const { requireAuth } = require('../middleware/auth.middleware');
const userController = require('../controllers/user.controller');
const assessmentResultController = require('../controllers/assessment-result.controller');

const router = express.Router();

router.use(requireAuth);
router.get('/me', userController.getMe);
router.patch('/profile', userController.updateProfile);
router.post('/assessment-resets/:assessmentId/consume', userController.consumeAssessmentReset);
router.post('/assessments/:assessmentId/results', assessmentResultController.submitAssessmentResult);
router.get('/assessments/:assessmentId/leaderboard', assessmentResultController.getAssessmentLeaderboard);

module.exports = router;
