const feePlanRepository = require('../db/fee-plan.repository');
const questionBankRepository = require('../db/question-bank.repository');
const assessmentResultRepository = require('../db/assessment-result.repository');

function getAssessmentQuestions(catalog, test) {
  const subject = catalog.subjects.find((item) => String(item.id) === String(test.subjectId));
  if (!subject) return [];
  const questions = catalog.questions.filter((question) =>
    String(question.productId) === String(test.productId) &&
    String(question.subject) === String(subject.name) &&
    (test.topic ? String(question.topic || '') === String(test.topic) : !question.topic) &&
    String(question.status || 'Active').toLowerCase() === 'active',
  );
  if (!test.questionSelectionEnabled) return questions;
  const selectedIds = new Set((test.questionIds || []).map(String));
  return questions.filter((question) => selectedIds.has(String(question.id)));
}

function calculateAssessmentResult(test, questions, answers, timeSpentSeconds) {
  if (
    !Array.isArray(answers) ||
    answers.length > 1000 ||
    answers.length !== questions.length ||
    !questions.length
  ) {
    throw new Error('The submitted answers do not match this assessment.');
  }
  if (!Number.isInteger(timeSpentSeconds) || timeSpentSeconds < 0 || timeSpentSeconds > 86400) {
    throw new Error('The assessment duration is invalid.');
  }

  const answersById = new Map();
  answers.forEach((answer) => {
    if (
      !answer ||
      typeof answer.questionId !== 'string' ||
      !answer.questionId.trim() ||
      answersById.has(answer.questionId)
    ) {
      throw new Error('The submitted answers contain an invalid question.');
    }
    answersById.set(answer.questionId, answer.selectedAnswerIndex);
  });

  const questionIds = new Set(questions.map((question) => String(question.id)));
  if (
    answersById.size !== questions.length ||
    [...answersById.keys()].some((questionId) => !questionIds.has(questionId))
  ) {
    throw new Error('The submitted answers do not match this assessment.');
  }

  let correct = 0;
  let incorrect = 0;
  let unscored = 0;
  let unanswered = 0;
  const scorableQuestions = questions.filter((question) => {
    const options = Array.isArray(question.options) ? question.options : [];
    const answerValue = question.answer === null ||
      question.answer === undefined ||
      String(question.answer).trim() === ''
      ? null
      : Number(question.answer);
    return Number.isInteger(answerValue) && answerValue >= 0 && answerValue < options.length;
  }).length;
  questions.forEach((question) => {
    const selectedAnswerIndex = answersById.get(String(question.id));
    const options = Array.isArray(question.options) ? question.options : [];
    if (
      selectedAnswerIndex !== null &&
      (!Number.isInteger(selectedAnswerIndex) ||
        selectedAnswerIndex < 0 ||
        selectedAnswerIndex >= options.length)
    ) {
      throw new Error('A selected answer is invalid.');
    }
    if (selectedAnswerIndex === null) {
      unanswered += 1;
      return;
    }

    const answerValue = question.answer === null ||
      question.answer === undefined ||
      String(question.answer).trim() === ''
      ? null
      : Number(question.answer);
    if (
      answerValue === null ||
      !Number.isInteger(answerValue) ||
      answerValue < 0 ||
      answerValue >= options.length
    ) {
      unscored += 1;
      return;
    }

    if (selectedAnswerIndex === answerValue) correct += 1;
    else incorrect += 1;
  });

  const marksPerQuestion = test.marksEnabled ? Number(test.marksPerQuestion) || 0 : 1;
  const negativeMarking = test.negativeMarkingEnabled ? Number(test.negativeMarking) || 0 : 0;
  const totalMarks = scorableQuestions * marksPerQuestion;
  const score = correct * marksPerQuestion - incorrect * negativeMarking;
  const scoredAttempted = correct + incorrect;
  return {
    score,
    total_marks: totalMarks,
    percentage: totalMarks ? (score / totalMarks) * 100 : 0,
    correct,
    incorrect,
    unscored,
    unanswered,
    time_spent_seconds: timeSpentSeconds,
    accuracy: scoredAttempted ? (correct / scoredAttempted) * 100 : 0,
  };
}

async function getAccessibleScheduledAssessment(userId, assessmentId) {
  const [catalog, entitlements] = await Promise.all([
    questionBankRepository.getCatalog(),
    feePlanRepository.getUserEntitlements(userId),
  ]);
  const test = catalog.tests.find((item) => String(item.id) === assessmentId);
  if (!test) {
    return { status: 404, message: 'Scheduled assessment not found.' };
  }
  const isScheduled = Boolean(
    (test.startDateTimeEnabled && test.startAt) ||
    (test.endDateTimeEnabled && test.endAt)
  );
  if (!isScheduled) {
    return { status: 404, message: 'Scheduled assessment not found.' };
  }
  const product = catalog.products.find((item) => String(item.id) === String(test.productId));
  if (!product || product.isActive !== true) {
    return { status: 404, message: 'Scheduled assessment not found.' };
  }
  const subjectName = catalog.subjects
    .find((subject) => String(subject.id) === String(test.subjectId))?.name;
  const isEntitled = entitlements.some((entitlement) => {
    if (!(entitlement.productIds || []).some((productId) => String(productId) === String(product.id))) {
      return false;
    }
    const productId = String(product.id);
    const subjectScope = Object.prototype.hasOwnProperty.call(entitlement.productSubjects || {}, productId)
      ? entitlement.productSubjects[productId]
      : null;
    const testScope = Object.prototype.hasOwnProperty.call(entitlement.productTests || {}, productId)
      ? entitlement.productTests[productId]
      : null;
    return (subjectScope === null || subjectScope.includes(subjectName)) &&
      (testScope === null || testScope.includes(String(test.id)));
  });
  if (
    String(product.accessType || '').toLowerCase() !== 'free' &&
    !isEntitled
  ) {
    return { status: 403, message: 'Upgrade access to view this leaderboard.' };
  }
  if (test.startDateTimeEnabled) {
    const startTime = Date.parse(test.startAt || '');
    if (!Number.isFinite(startTime)) {
      return { status: 400, message: 'The assessment schedule is invalid.' };
    }
    if (Date.now() < startTime) {
      return { status: 403, message: 'This assessment has not started yet.' };
    }
  }
  const questions = getAssessmentQuestions(catalog, test);
  if (!questions.length) {
    return { status: 400, message: 'This assessment has no active questions.' };
  }
  return { test, questions };
}

function toLeaderboardResponse(rows, userId) {
  const leaderboard = rows
    .filter((row) => row.rank <= 10)
    .map(({ name, score, total, percent, rank }) => ({
      name,
      score,
      total,
      percent,
      rank,
    }));
  const userResult = rows.find((row) => row.userId === userId);
  return { rank: userResult?.rank ?? null, leaderboard };
}

async function submitAssessmentResult(req, res, next) {
  const assessmentId = String(req.params.assessmentId || '').trim();
  const answers = req.body?.answers;
  const timeSpentSeconds = req.body?.timeSpentSeconds;
  if (!assessmentId || assessmentId.length > 128) {
    return res.status(400).json({ message: 'A valid assessment ID is required.' });
  }

  try {
    const assessment = await getAccessibleScheduledAssessment(req.user.id, assessmentId);
    if (assessment.status) {
      return res.status(assessment.status).json({ message: assessment.message });
    }
    let result;
    try {
      result = calculateAssessmentResult(
        assessment.test,
        assessment.questions,
        answers,
        timeSpentSeconds,
      );
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }
    await assessmentResultRepository.saveAssessmentResult(req.user.id, assessmentId, result);
    const rows = await assessmentResultRepository.getAssessmentLeaderboard(assessmentId, req.user.id);
    return res.json(toLeaderboardResponse(rows, req.user.id));
  } catch (error) {
    return next(error);
  }
}

async function getAssessmentLeaderboard(req, res, next) {
  const assessmentId = String(req.params.assessmentId || '').trim();
  if (!assessmentId || assessmentId.length > 128) {
    return res.status(400).json({ message: 'A valid assessment ID is required.' });
  }

  try {
    const assessment = await getAccessibleScheduledAssessment(req.user.id, assessmentId);
    if (assessment.status) {
      return res.status(assessment.status).json({ message: assessment.message });
    }
    const rows = await assessmentResultRepository.getAssessmentLeaderboard(assessmentId, req.user.id);
    return res.json(toLeaderboardResponse(rows, req.user.id));
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  calculateAssessmentResult,
  toLeaderboardResponse,
  submitAssessmentResult,
  getAssessmentLeaderboard,
};
