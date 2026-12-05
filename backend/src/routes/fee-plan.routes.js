const express = require('express');
const feePlanController = require('../controllers/fee-plan.controller');
const { requireQuestionBankAdmin } = require('../middleware/question-bank-admin.middleware');

const router = express.Router();
const adminRouter = express.Router();

router.get('/', feePlanController.getPublicPlans);

adminRouter.use(requireQuestionBankAdmin);
adminRouter.get('/', feePlanController.getAdminPlans);
adminRouter.get('/payment-summary', feePlanController.getAdminPaymentSummary);
adminRouter.post('/', feePlanController.saveAdminPlan);
adminRouter.post('/access-grants', feePlanController.createAdminAccessGrants);
adminRouter.get('/access-grants', feePlanController.getAdminAccessGrants);
adminRouter.put('/access-grants/users/:userId', feePlanController.updateAdminAccessGrants);
adminRouter.patch('/access-grants/:id', feePlanController.updateAdminAccessGrant);
adminRouter.delete('/access-grants/:id', feePlanController.revokeAdminAccessGrant);
adminRouter.put('/:id', feePlanController.saveAdminPlan);
adminRouter.delete('/:id', feePlanController.deleteAdminPlan);
router.use('/admin', adminRouter);

module.exports = router;
