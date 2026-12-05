const medicalAiService = require('../services/medical-ai.service');

async function search(req, res) {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question || question.length > 1000) {
    return res.status(400).json({ message: 'Enter a study question between 1 and 1,000 characters.' });
  }

  try {
    const answer = await medicalAiService.answerMedicalQuestion(question);
    return res.json({
      answer,
      disclaimer: 'For study only. Verify important details with trusted sources; this is not personal medical advice. Do not enter patient-identifying information.',
    });
  } catch (error) {
    console.error('AI study search failed.', {
      code: error.code || 'AI_UNEXPECTED_ERROR',
      status: error.status,
    });
    if (error.code === 'AI_NOT_CONFIGURED') {
      return res.status(503).json({ message: error.message });
    }
    if (error.code === 'AI_TIMEOUT') {
      return res.status(504).json({ message: 'The AI study service took too long to respond. Please try again.' });
    }
    return res.status(502).json({ message: 'The AI study service could not answer right now. Please try again.' });
  }
}

module.exports = { search };
