const express = require('express');
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/study-file.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { requireQuestionBankAdmin } = require('../middleware/question-bank-admin.middleware');

const router = express.Router();
const adminRouter = express.Router();
const uploadIntentLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many file uploads. Please try again later.' },
});

adminRouter.use(requireQuestionBankAdmin);
adminRouter.get('/', controller.getAdminFiles);
adminRouter.post('/upload-intent', uploadIntentLimit, controller.createUploadIntent);
adminRouter.get('/:fileId/editor', controller.getAdminFileForEditor);
adminRouter.patch('/:fileId', controller.updateAdminFile);
adminRouter.delete('/:fileId', controller.deleteAdminFile);
adminRouter.post('/:fileId/edit-upload-intent', uploadIntentLimit, controller.createEditUploadIntent);
adminRouter.post('/:fileId/edit-complete', controller.completeAdminFileEdit);
adminRouter.post('/:fileId/complete', controller.completeUpload);
router.use('/admin', adminRouter);

router.get('/', requireAuth, controller.getAppFiles);
router.get('/:fileId/content', requireAuth, controller.getAppFileContent);
router.get('/:fileId/highlights', requireAuth, controller.getAppHighlights);
router.post('/:fileId/highlights', requireAuth, controller.createAppHighlight);
router.delete('/:fileId/highlights/:highlightId', requireAuth, controller.deleteAppHighlight);

module.exports = router;
