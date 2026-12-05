const feePlanRepository = require('../db/fee-plan.repository');
const questionBankRepository = require('../db/question-bank.repository');
const userRepository = require('../db/user.repository');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BUILT_IN_PRODUCTS = new Set(['pdf-library', 'image-based-test', 'video-library']);
const BUILT_IN_PRODUCT_NAMES = {
  'pdf-library': 'PDF',
  'image-based-test': 'Image Bank',
  'video-library': 'Video',
};

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizePlan(body) {
  if (!isObject(body)) return { error: 'Fee plan data must be an object.' };
  if (body.id !== undefined && (typeof body.id !== 'string' || !UUID_PATTERN.test(body.id))) {
    return { error: 'Fee plan ID is invalid.' };
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const productIds = body.productIds;
  const productSubjects = body.productSubjects ?? {};
  const productTests = body.productTests ?? {};
  const paymentMode = body.paymentMode === 'One-time payment' ? 'One-time' : body.paymentMode;
  const status = body.status;
  if (!name || name.length > 100 || description.length > 300) {
    return { error: 'Enter a plan name up to 100 characters and a description up to 300 characters.' };
  }
  if (
    !Array.isArray(productIds) || productIds.length < 1 || productIds.length > 200 ||
    productIds.some((id) => typeof id !== 'string' || !id.trim()) ||
    new Set(productIds).size !== productIds.length
  ) {
    return { error: 'Add at least one valid, unique product to the fee plan.' };
  }
  if (!isObject(productSubjects) || !isObject(productTests)) {
    return { error: 'Fee plan product selections are invalid.' };
  }
  if (!['One-time', 'Installments', 'Subscription'].includes(paymentMode)) {
    return { error: 'Select a valid payment model.' };
  }
  if (!['Draft', 'Published'].includes(status)) {
    return { error: 'Select a valid fee plan status.' };
  }
  if (!Array.isArray(body.pricingOptions) || body.pricingOptions.length < 1 || body.pricingOptions.length > 24) {
    return { error: 'Add between 1 and 24 duration prices.' };
  }

  const pricingOptions = body.pricingOptions.map((option) => ({
    months: Number(option?.months),
    actualPrice: Number(option?.actualPrice),
    offerPrice: Number(option?.offerPrice),
  }));
  const deletedPricingMonths = body.deletedPricingMonths ?? [];
  if (
    !Array.isArray(deletedPricingMonths) ||
    deletedPricingMonths.length > 24 ||
    deletedPricingMonths.some((months) => !Number.isInteger(months) || months < 1 || months > 120) ||
    new Set(deletedPricingMonths).size !== deletedPricingMonths.length ||
    deletedPricingMonths.some((months) => pricingOptions.some((option) => option.months === months))
  ) {
    return { error: 'Deleted plan durations must be unique valid months and cannot also be saved.' };
  }
  if (pricingOptions.some((option) =>
    !Number.isInteger(option.months) || option.months < 1 || option.months > 120 ||
    !Number.isFinite(option.actualPrice) || option.actualPrice < 0 ||
    !Number.isFinite(option.offerPrice) || option.offerPrice < 0 ||
    Math.round(option.actualPrice * 100) !== option.actualPrice * 100 ||
    Math.round(option.offerPrice * 100) !== option.offerPrice * 100
  )) {
    return { error: 'Enter valid duration, actual price, and offer price values.' };
  }
  if (pricingOptions.some((option) => option.offerPrice > option.actualPrice)) {
    return { error: 'Offer price cannot be greater than actual price.' };
  }
  if (new Set(pricingOptions.map((option) => option.months)).size !== pricingOptions.length) {
    return { error: 'Each plan duration must be unique.' };
  }
  if (status === 'Published' && pricingOptions.some((option) => option.actualPrice <= 0 || option.offerPrice <= 0)) {
    return { error: 'Set both prices above ₹0 for every duration before publishing this plan.' };
  }

  return {
    plan: {
      id: body.id,
      name,
      description,
      productIds,
      productSubjects,
      productTests,
      paymentMode,
      status,
      pricingOptions,
      deletedPricingMonths,
    },
  };
}

function isFeePlanSchemaMissing(error) {
  return ['42P01', 'PGRST205', 'PGRST202'].includes(error.code);
}

function sendMigrationRequired(res) {
  return res.status(503).json({
    message: 'Fee plan storage is not set up yet. Apply the fee plans and checkout migration in Supabase.',
  });
}

function getPaymentSummaryWindow(query = {}) {
  const range = query.range || '30';
  const now = Date.now();
  if (range === 'all') return { window: { from: null, to: null } };

  if (range === 'custom') {
    const { from, to } = query;
    const isValidDate = (value) => {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(`${value}T00:00:00.000Z`);
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    if (!isValidDate(from) || !isValidDate(to) || from > to) {
      return { error: 'Choose a valid custom payment date range.' };
    }
    const fromDate = new Date(`${from}T00:00:00.000Z`);
    const toDate = new Date(`${to}T00:00:00.000Z`);
    toDate.setUTCDate(toDate.getUTCDate() + 1);
    return {
      window: {
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
      },
    };
  }

  if (!['7', '30', '90'].includes(range)) {
    return { error: 'Select a valid payment reporting period.' };
  }
  const start = new Date(now - Number(range) * 86400000);
  return {
    window: {
      from: start.toISOString(),
      to: new Date(now).toISOString(),
    },
  };
}

async function getAdminPaymentSummary(req, res, next) {
  const result = getPaymentSummaryWindow(req.query);
  if (result.error) return res.status(400).json({ message: result.error });

  try {
    return res.json(await feePlanRepository.getAdminPaymentSummary(result.window));
  } catch (error) {
    if (['42P01', 'PGRST205'].includes(error.code)) {
      return res.status(503).json({
        message: 'Payment reporting is not set up yet. Apply the fee plans and checkout migration in Supabase.',
      });
    }
    return next(error);
  }
}

async function getPublicPlans(_req, res, next) {
  try {
    return res.json({ plans: await feePlanRepository.getPublishedPlans() });
  } catch (error) {
    if (isFeePlanSchemaMissing(error)) return sendMigrationRequired(res);
    return next(error);
  }
}

async function getAdminPlans(_req, res, next) {
  try {
    return res.json({ plans: await feePlanRepository.getAdminPlans() });
  } catch (error) {
    if (isFeePlanSchemaMissing(error)) return sendMigrationRequired(res);
    return next(error);
  }
}

async function saveAdminPlan(req, res, next) {
  const result = normalizePlan(req.body);
  if (result.error) return res.status(400).json({ message: result.error });
  if (req.params.id && req.params.id !== result.plan.id) {
    return res.status(400).json({ message: 'Fee plan ID does not match the request.' });
  }
  if (req.params.id && !UUID_PATTERN.test(req.params.id)) {
    return res.status(400).json({ message: 'Fee plan ID is invalid.' });
  }

  try {
    const plan = await feePlanRepository.savePlan(result.plan);
    return res.status(result.plan.id ? 200 : 201).json({ plan });
  } catch (error) {
    if (isFeePlanSchemaMissing(error)) return sendMigrationRequired(res);
    if (error.code === '23505') {
      return res.status(409).json({ message: 'A fee plan already exists with that name.' });
    }
    if (error.code === '22023') {
      return res.status(400).json({ message: error.message });
    }
    return next(error);
  }
}

async function deleteAdminPlan(req, res, next) {
  if (!UUID_PATTERN.test(req.params.id)) {
    return res.status(400).json({ message: 'Fee plan ID is invalid.' });
  }
  try {
    const deleted = await feePlanRepository.deletePlan(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Fee plan not found.' });
    return res.json({ deleted: true });
  } catch (error) {
    if (isFeePlanSchemaMissing(error)) return sendMigrationRequired(res);
    return next(error);
  }
}

function normalizeAccessGrantRequest(body, { allowEmptyProducts = false } = {}) {
  if (!isObject(body)) return { error: 'Access grant data must be an object.' };
  const { userIds, productGrants, startsAt, validityDays } = body;
  if (
    !Array.isArray(userIds) || userIds.length < 1 || userIds.length > 1000 ||
    userIds.some((id) => typeof id !== 'string' || !UUID_PATTERN.test(id)) ||
    new Set(userIds).size !== userIds.length
  ) {
    return { error: 'Select between 1 and 1,000 valid, unique App users.' };
  }
  if (
    !Array.isArray(productGrants) ||
    (!allowEmptyProducts && productGrants.length < 1) ||
    productGrants.length > 200 ||
    userIds.length * productGrants.length > 5000
  ) {
    return { error: 'Select products for a valid number of students.' };
  }
  if (
    typeof startsAt !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(startsAt) ||
    !Number.isSafeInteger(validityDays) || validityDays < 1
  ) {
    return { error: 'Enter a valid activation date and a validity period of at least one day.' };
  }
  const startsAtMs = Date.parse(startsAt);
  if (!Number.isFinite(startsAtMs) || new Date(startsAtMs).toISOString() !== startsAt) {
    return { error: 'Activation date is invalid.' };
  }
  const validUntilMs = startsAtMs + validityDays * 86400000;
  if (!Number.isFinite(validUntilMs) || !Number.isFinite(new Date(validUntilMs).getTime())) {
    return { error: 'Validity period is too long.' };
  }
  if ((!allowEmptyProducts || productGrants.length > 0) && validUntilMs <= Date.now()) {
    return { error: 'This access period has already expired. Choose a future expiry date.' };
  }

  const productIds = new Set();
  const grants = [];
  for (const grant of productGrants) {
    if (!isObject(grant) || typeof grant.productId !== 'string' || !grant.productId.trim() || grant.productId.length > 200) {
      return { error: 'One or more selected products are invalid.' };
    }
    if (productIds.has(grant.productId)) {
      return { error: 'Each product can only be selected once per grant.' };
    }
    productIds.add(grant.productId);
    for (const field of ['subjectNames', 'testIds']) {
      const values = grant[field];
      if (values !== undefined && values !== null && (
        !Array.isArray(values) || values.length > 2000 ||
        values.some((value) => typeof value !== 'string' || !value.trim() || value.length > 200) ||
        new Set(values).size !== values.length
      )) {
        return { error: `One or more selected ${field === 'testIds' ? 'assessments' : 'subjects'} are invalid.` };
      }
    }
    grants.push({
      productId: grant.productId,
      subjectNames: grant.subjectNames ?? null,
      testIds: grant.testIds ?? null,
    });
  }

  return {
    request: {
      userIds,
      grants,
      startsAt: new Date(startsAtMs).toISOString(),
      validUntil: new Date(validUntilMs).toISOString(),
    },
  };
}

function validateAccessGrantProducts(grants, catalog, existingProductIds = new Set()) {
  for (const grant of grants) {
    const product = catalog.products.find((item) => String(item.id) === grant.productId);
    if (!product && !BUILT_IN_PRODUCTS.has(grant.productId)) {
      return 'One or more selected products are no longer available.';
    }
    if (product && product.isActive !== true && !existingProductIds.has(grant.productId)) {
      return 'Inactive products cannot be granted.';
    }
    if (!product && (grant.subjectNames !== null || grant.testIds !== null)) {
      return 'Only Question Bank products can be limited by subject or assessment.';
    }
    if (grant.subjectNames && grant.subjectNames.some((name) =>
      !catalog.subjects.some((subject) =>
        String(subject.productId) === grant.productId && subject.name === name,
      ),
    )) {
      return 'One or more selected subjects do not belong to this product.';
    }
    if (grant.testIds && grant.testIds.some((id) =>
      !catalog.tests.some((test) =>
        String(test.productId) === grant.productId && String(test.id) === id,
      ),
    )) {
      return 'One or more selected assessments do not belong to this product.';
    }
  }
  return null;
}

async function createAdminAccessGrants(req, res, next) {
  const result = normalizeAccessGrantRequest(req.body);
  if (result.error) return res.status(400).json({ message: result.error });

  let users;
  let catalog;
  try {
    [users, catalog] = await Promise.all([
      userRepository.listAppUsers(),
      questionBankRepository.getCatalog(),
    ]);
  } catch (error) {
    return next(error);
  }

  const knownUserIds = new Set(users.map((user) => String(user.id)));
  if (result.request.userIds.some((id) => !knownUserIds.has(id))) {
    return res.status(400).json({ message: 'One or more selected App users no longer exist.' });
  }
  const invalidProductMessage = validateAccessGrantProducts(result.request.grants, catalog);
  if (invalidProductMessage) return res.status(400).json({ message: invalidProductMessage });

  const rows = result.request.userIds.flatMap((userId) => result.request.grants.map((grant) => ({
    userId,
    ...grant,
    startsAt: result.request.startsAt,
    validUntil: result.request.validUntil,
  })));
  try {
    const grantCount = await feePlanRepository.createAdminAccessGrants(rows);
    return res.status(201).json({
      grantCount,
      startsAt: result.request.startsAt,
      validUntil: result.request.validUntil,
    });
  } catch (error) {
    if (['42P01', 'PGRST205'].includes(error.code)) {
      return res.status(503).json({
        message: 'Admin access grants are not set up yet. Apply the admin product access grants migration in Supabase.',
      });
    }
    if (error.code === '23503') {
      return res.status(400).json({ message: 'One or more selected App users no longer exist.' });
    }
    return next(error);
  }
}

async function updateAdminAccessGrants(req, res, next) {
  const userId = req.params.userId;
  if (!UUID_PATTERN.test(userId || '')) {
    return res.status(400).json({ message: 'App user ID is invalid.' });
  }
  const result = normalizeAccessGrantRequest({
    ...req.body,
    userIds: [userId],
  }, { allowEmptyProducts: true });
  if (result.error) return res.status(400).json({ message: result.error });

  let user;
  let catalog;
  let existingProductIds;
  try {
    [user, catalog, existingProductIds] = await Promise.all([
      userRepository.getUserById(userId),
      questionBankRepository.getCatalog(),
      feePlanRepository.getAdminAccessGrantProductIds(userId),
    ]);
  } catch (error) {
    return next(error);
  }
  if (!user) return res.status(404).json({ message: 'App user not found.' });
  const invalidProductMessage = validateAccessGrantProducts(
    result.request.grants,
    catalog,
    new Set(existingProductIds),
  );
  if (invalidProductMessage) return res.status(400).json({ message: invalidProductMessage });

  const grants = result.request.grants.map((grant) => ({
    ...grant,
    startsAt: result.request.startsAt,
    validUntil: result.request.validUntil,
  }));
  try {
    await feePlanRepository.reconcileAdminAccessGrants(userId, grants);
    return res.json({
      updated: true,
      productCount: grants.length,
      startsAt: result.request.startsAt,
      validUntil: result.request.validUntil,
    });
  } catch (error) {
    if (['42P01', 'PGRST202', 'PGRST205'].includes(error.code)) {
      return res.status(503).json({
        message: 'Access editing is not set up yet. Apply the admin product access management migration in Supabase.',
      });
    }
    return next(error);
  }
}

async function getAdminAccessGrants(_req, res, next) {
  try {
    const [grants, users, catalog] = await Promise.all([
      feePlanRepository.getAdminAccessGrants(),
      userRepository.listAppUsers(),
      questionBankRepository.getCatalog(),
    ]);
    const usersById = new Map(users.map((user) => [String(user.id), user]));
    const productNames = new Map([
      ...Object.entries(BUILT_IN_PRODUCT_NAMES),
      ...catalog.products.map((product) => [String(product.id), product.name]),
    ]);
    const testNames = new Map(catalog.tests.map((test) => [String(test.id), test.title]));
    const now = Date.now();
    return res.json({
      grants: grants.map((grant) => {
        const user = usersById.get(String(grant.user_id));
        const startsAt = grant.starts_at;
        const validUntil = grant.valid_until;
        const status = grant.revoked_at
          ? 'Revoked'
          : Date.parse(validUntil) <= now
            ? 'Expired'
            : Date.parse(startsAt) > now
              ? 'Scheduled'
              : 'Active';
        return {
          id: grant.id,
          userId: grant.user_id,
          studentName: user?.name || 'Unknown student',
          mobile: user ? `${user.dialCode ? `+${user.dialCode} ` : ''}${user.phone}` : '',
          productName: productNames.get(String(grant.product_id)) || String(grant.product_id),
          productId: grant.product_id,
          subjectNames: Array.isArray(grant.subject_names) ? grant.subject_names : null,
          testIds: Array.isArray(grant.test_ids) ? grant.test_ids.map(String) : null,
          tests: (Array.isArray(grant.test_ids) ? grant.test_ids : [])
            .map((id) => testNames.get(String(id)) || String(id)),
          startsAt,
          validUntil,
          validityDays: Math.max(1, Math.round(
            (Date.parse(`${validUntil.slice(0, 10)}T00:00:00.000Z`) -
              Date.parse(`${startsAt.slice(0, 10)}T00:00:00.000Z`)) / 86400000,
          )),
          status,
        };
      }),
    });
  } catch (error) {
    if (['42P01', 'PGRST205'].includes(error.code)) {
      return res.status(503).json({
        message: 'Admin access grants are not set up yet. Apply the admin product access grants migration in Supabase.',
      });
    }
    if (isFeePlanSchemaMissing(error)) return sendMigrationRequired(res);
    return next(error);
  }
}

async function updateAdminAccessGrant(req, res, next) {
  if (!UUID_PATTERN.test(req.params.id || '')) {
    return res.status(400).json({ message: 'Access grant ID is invalid.' });
  }
  const validUntil = req.body?.validUntil;
  if (
    typeof validUntil !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(validUntil) ||
    !Number.isFinite(Date.parse(validUntil)) ||
    new Date(Date.parse(validUntil)).toISOString() !== validUntil
  ) {
    return res.status(400).json({ message: 'Choose a valid expiry date.' });
  }
  try {
    const grant = await feePlanRepository.getAdminAccessGrant(req.params.id);
    if (!grant) return res.status(404).json({ message: 'Access grant not found.' });
    if (grant.revoked_at) return res.status(409).json({ message: 'Revoked access cannot be edited.' });
    if (Date.parse(validUntil) <= Math.max(Date.now(), Date.parse(grant.starts_at))) {
      return res.status(400).json({ message: 'Expiry must be in the future and after the activation date.' });
    }
    const updated = await feePlanRepository.updateAdminAccessGrantExpiry(req.params.id, validUntil);
    if (!updated) return res.status(409).json({ message: 'Access grant changed before it could be updated.' });
    return res.json({ updated: true, validUntil });
  } catch (error) {
    if (['42P01', 'PGRST205'].includes(error.code)) {
      return res.status(503).json({
        message: 'Admin access grants are not set up yet. Apply the admin product access grants migration in Supabase.',
      });
    }
    return next(error);
  }
}

async function revokeAdminAccessGrant(req, res, next) {
  if (!UUID_PATTERN.test(req.params.id || '')) {
    return res.status(400).json({ message: 'Access grant ID is invalid.' });
  }
  try {
    const revoked = await feePlanRepository.revokeAdminAccessGrant(req.params.id);
    if (!revoked) return res.status(404).json({ message: 'Active access grant not found.' });
    return res.json({ revoked: true });
  } catch (error) {
    if (['42P01', 'PGRST205'].includes(error.code)) {
      return res.status(503).json({
        message: 'Admin access grants are not set up yet. Apply the admin product access grants migration in Supabase.',
      });
    }
    return next(error);
  }
}

module.exports = {
  getPublicPlans,
  getAdminPaymentSummary,
  getPaymentSummaryWindow,
  getAdminPlans,
  saveAdminPlan,
  deleteAdminPlan,
  createAdminAccessGrants,
  updateAdminAccessGrants,
  getAdminAccessGrants,
  updateAdminAccessGrant,
  revokeAdminAccessGrant,
  normalizeAccessGrantRequest,
  normalizePlan,
};
