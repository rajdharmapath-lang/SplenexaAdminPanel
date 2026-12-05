const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const questionBankRepository = require('../db/question-bank.repository');
const adminAccountRepository = require('../db/admin-account.repository');
const adminSessionRepository = require('../db/admin-session.repository');
const { getJwtSecret } = require('../middleware/auth.middleware');
const { hashPassword, verifyPassword } = require('../services/admin-password');
const feePlanRepository = require('../db/fee-plan.repository');

function getSignupAccount(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Enter all required account details.' };
  }

  const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
  const professional = body.professional;
  const mobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (
    !firstName || firstName.length > 80 ||
    !lastName || lastName.length > 80 ||
    !['Student', 'Doctor'].includes(professional) ||
    !/^\+?[0-9\s().-]{7,20}$/.test(mobile) ||
    mobile.replace(/\D/g, '').length < 7 ||
    mobile.replace(/\D/g, '').length > 15 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 12 ||
    password.length > 128
  ) {
    return { error: 'Enter valid details. Password must be 12 to 128 characters.' };
  }

  return {
    account: { firstName, lastName, professional, mobile, email, password },
  };
}

function isAdminAuthTableMissing(error) {
  return error.code === '42P01' || error.code === 'PGRST205';
}

function sendAccountTableSetupError(res, message) {
  return res.status(503).json({
    message,
  });
}

function toPublicAccount(account) {
  return {
    id: account.admin_id,
    firstName: account.first_name,
    lastName: account.last_name,
    professional: account.professional,
    email: account.email,
  };
}

async function signUpAdmin(req, res, next) {
  const result = getSignupAccount(req.body);
  if (result.error) {
    return res.status(400).json({ message: result.error });
  }

  try {
    const { password, ...account } = result.account;
    await adminAccountRepository.createAdminAccount({
      ...account,
      password_hash: await hashPassword(password),
    });
    return res.status(201).json({
      message: 'Account created. Sign in with your email and password.',
    });
  } catch (error) {
    if (isAdminAuthTableMissing(error)) {
      return sendAccountTableSetupError(
        res,
        'Signup is not set up yet. Apply the admin accounts migration in Supabase.',
      );
    }
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'An account with this email is already registered.',
      });
    }
    return next(error);
  }
}

async function loginAdmin(req, res, next) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 1 || password.length > 128) {
    return res.status(401).json({ message: 'Incorrect email or password.' });
  }

  try {
    const account = await adminAccountRepository.getAdminAccountByEmail(email);
    if (!account || !(await verifyPassword(password, account.password_hash))) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }
    const jti = randomUUID();
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
    const token = jwt.sign(
      { purpose: 'question_bank_admin', adminId: account.admin_id, jti },
      getJwtSecret(),
      { expiresIn: '8h' },
    );
    await adminSessionRepository.createAdminSession({
      jti,
      adminId: account.admin_id,
      expiresAt,
    });
    return res.json({ token, user: toPublicAccount(account) });
  } catch (error) {
    if (isAdminAuthTableMissing(error)) {
      return sendAccountTableSetupError(
        res,
        'Admin login is not set up yet. Apply the admin account and session migrations in Supabase.',
      );
    }
    return next(error);
  }
}

async function getAdminSession(req, res, next) {
  try {
    const account = await adminAccountRepository.getAdminAccountById(req.adminSession.admin_id);
    if (!account) {
      return res.status(401).json({ message: 'Account no longer exists.' });
    }
    return res.json({ authenticated: true, user: toPublicAccount(account) });
  } catch (error) {
    return next(error);
  }
}

async function logoutAdmin(req, res, next) {
  try {
    await adminSessionRepository.revokeAdminSession(req.adminSession.jti);
    return res.json({ message: 'Signed out.' });
  } catch (error) {
    return next(error);
  }
}

function isDeletionList(value, maximum) {
  return value === undefined || (
    Array.isArray(value) &&
    value.length <= maximum &&
    value.every((item) => typeof item === 'string' && item.length > 0)
  );
}

function isTopicDeletionList(value, maximum) {
  return value === undefined || (
    Array.isArray(value) &&
    value.length <= maximum &&
    value.every((item) =>
      item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      typeof item.subjectId === 'string' &&
      item.subjectId.length > 0 &&
      typeof item.name === 'string' &&
      item.name.length > 0
    )
  );
}

function isCatalog(catalog) {
  const deletions = catalog?.deletions;
  return catalog &&
    typeof catalog === 'object' &&
    !Array.isArray(catalog) &&
    Array.isArray(catalog.products) &&
    Array.isArray(catalog.subjects) &&
    Array.isArray(catalog.questions) &&
    (catalog.tests === undefined || Array.isArray(catalog.tests)) &&
    catalog.products.length <= 5000 &&
    catalog.subjects.length <= 20000 &&
    catalog.questions.length <= 50000 &&
    (catalog.tests?.length ?? 0) <= 5000 &&
    (deletions === undefined || (
      deletions &&
      typeof deletions === 'object' &&
      !Array.isArray(deletions) &&
      isDeletionList(deletions.products, 5000) &&
      isDeletionList(deletions.subjects, 20000) &&
      isDeletionList(deletions.questions, 50000) &&
      isDeletionList(deletions.tests, 5000) &&
      isTopicDeletionList(deletions.topics, 20000) &&
      isTopicDeletionList(deletions.topicIcons, 20000)
    ));
}

async function getAppCatalog(req, res, next) {
  try {
    const [catalog, entitlements] = await Promise.all([
      questionBankRepository.getCatalog(),
      feePlanRepository.getUserEntitlements(req.user.id),
    ]);
    const activeProducts = catalog.products.filter((product) => product?.isActive === true);
    const subjectsById = new Map(catalog.subjects.map((subject) => [String(subject.id), subject]));
    const productAccess = new Map();
    const products = activeProducts.map((product) => {
      const productId = String(product.id);
      const scopes = entitlements
        .filter((entitlement) => (entitlement.productIds || []).map(String).includes(productId))
        .map((entitlement) => ({
          subjects: Object.prototype.hasOwnProperty.call(entitlement.productSubjects || {}, productId)
            ? entitlement.productSubjects[productId]
            : null,
          tests: Object.prototype.hasOwnProperty.call(entitlement.productTests || {}, productId)
            ? entitlement.productTests[productId]
            : null,
        }));
      const fullAccess = String(product.accessType || '').toLowerCase() === 'free' ||
        scopes.some((scope) => scope.subjects === null && scope.tests === null);
      const allowedSubjects = new Set();
      const allowedTests = new Set();
      const allowedQuestions = new Set();
      if (!fullAccess) {
        const productTests = catalog.tests.filter((test) => String(test.productId) === productId);
        scopes.forEach((scope) => {
          const matchingTests = productTests.filter((test) => {
            const subjectName = subjectsById.get(String(test.subjectId))?.name;
            return (scope.tests === null || scope.tests.includes(String(test.id))) &&
              (scope.subjects === null || scope.subjects.includes(subjectName));
          });
          matchingTests.forEach((test) => allowedTests.add(String(test.id)));
          if (scope.subjects !== null) {
            scope.subjects.forEach((name) => {
              const hasTestRestriction = scope.tests !== null;
              if (!hasTestRestriction || matchingTests.some((test) =>
                String(subjectsById.get(String(test.subjectId))?.name) === name,
              )) {
                allowedSubjects.add(name);
              }
            });
          } else {
            matchingTests.forEach((test) => {
              const subjectName = subjectsById.get(String(test.subjectId))?.name;
              if (subjectName) allowedSubjects.add(subjectName);
            });
          }

          if (scope.tests === null && scope.subjects !== null) {
            catalog.questions
              .filter((question) =>
                String(question.productId) === productId &&
                scope.subjects.includes(question.subject) &&
                String(question.status || 'Active').toLowerCase() === 'active',
              )
              .forEach((question) => allowedQuestions.add(String(question.id)));
          } else {
            matchingTests.forEach((test) => {
              const subjectName = subjectsById.get(String(test.subjectId))?.name;
              if (!subjectName) return;
              catalog.questions
                .filter((question) =>
                  String(question.productId) === productId &&
                  question.subject === subjectName &&
                  (test.topic ? String(question.topic || '') === String(test.topic) : !question.topic) &&
                  String(question.status || 'Active').toLowerCase() === 'active' &&
                  (!test.questionSelectionEnabled ||
                    (test.questionIds || []).map(String).includes(String(question.id))),
                )
                .forEach((question) => allowedQuestions.add(String(question.id)));
            });
          }
        });
      }
      const hasAccess = fullAccess || allowedSubjects.size > 0 || allowedTests.size > 0;
      productAccess.set(productId, {
        fullAccess,
        hasAccess,
        allowedSubjects,
        allowedTests,
        allowedQuestions,
      });
      return { ...product, hasAccess };
    });
    const accessibleProductIds = new Set(products
      .filter((product) => productAccess.get(String(product.id))?.hasAccess)
      .map((product) => String(product.id)));
    return res.json({
      products,
      subjects: catalog.subjects.filter((subject) => {
        const access = productAccess.get(String(subject?.productId));
        return accessibleProductIds.has(String(subject?.productId)) &&
          (access.fullAccess || access.allowedSubjects.has(subject.name));
      }),
      questions: catalog.questions.filter((question) =>
        String(question?.status || 'Active').toLowerCase() === 'active' &&
        (productAccess.get(String(question?.productId))?.fullAccess ||
          productAccess.get(String(question?.productId))?.allowedQuestions.has(String(question?.id))),
      ),
      tests: catalog.tests.filter((test) => {
        const access = productAccess.get(String(test?.productId));
        return accessibleProductIds.has(String(test?.productId)) &&
          (access.fullAccess || access.allowedTests.has(String(test?.id)));
      }),
    });
  } catch (error) {
    return next(error);
  }
}

async function getAppProductNames(_req, res, next) {
  try {
    return res.json({ products: await questionBankRepository.getProductNames() });
  } catch (error) {
    return next(error);
  }
}

async function getAdminCatalog(_req, res, next) {
  try {
    return res.json(await questionBankRepository.getCatalog());
  } catch (error) {
    return next(error);
  }
}

async function saveAdminCatalog(req, res, next) {
  if (!isCatalog(req.body)) {
    return res.status(400).json({
      message: 'Question Bank data must contain product, subject, and question arrays within the supported limits.',
    });
  }

  try {
    const catalog = await questionBankRepository.saveCatalog({
      products: req.body.products,
      subjects: req.body.subjects,
      questions: req.body.questions,
      tests: req.body.tests,
      deletions: req.body.deletions,
    });
    return res.json(catalog);
  } catch (error) {
    if (
      error.code === '23505' &&
      error.message === 'Question text must be unique across the Question Bank.'
    ) {
      return res.status(409).json({ message: error.message });
    }
    return next(error);
  }
}

module.exports = {
  signUpAdmin,
  loginAdmin,
  getAdminSession,
  logoutAdmin,
  getAppCatalog,
  getAppProductNames,
  getAdminCatalog,
  saveAdminCatalog,
};
