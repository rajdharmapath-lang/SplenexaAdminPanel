const express = require('express');
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/video.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { requireQuestionBankAdmin } = require('../middleware/question-bank-admin.middleware');

const router = express.Router();
const adminRouter = express.Router();
const uploadIntentLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many video uploads. Please try again later.' },
});

adminRouter.use(requireQuestionBankAdmin);
adminRouter.get('/', controller.getAdminVideos);
adminRouter.get('/:videoId/preview', controller.getAdminVideoPreview);
adminRouter.post('/upload-intent', uploadIntentLimit, controller.createUploadIntent);
adminRouter.post('/:videoId/complete', controller.completeUpload);
adminRouter.patch('/:videoId', controller.updateAdminVideo);
adminRouter.delete('/:videoId', controller.deleteAdminVideo);
router.use('/admin', adminRouter);

router.get('/', requireAuth, controller.getAppVideos);
router.get('/:videoId/content', requireAuth, controller.getAppVideoContent);

module.exports = router;
