const supabase = require('./supabase');

async function saveAssessmentResult(userId, assessmentId, result) {
  const savedResult = await supabase.getClient()
    .from('question_bank_assessment_results')
    .upsert(
      {
        user_id: userId,
        assessment_id: assessmentId,
        score: result.score,
        total_marks: result.total_marks,
        percentage: result.percentage,
        correct: result.correct,
        incorrect: result.incorrect,
        unscored: result.unscored,
        unanswered: result.unanswered,
        time_spent_seconds: result.time_spent_seconds,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'assessment_id,user_id' },
    )
    .select('assessment_id, user_id')
    .single();
  if (savedResult.error) throw savedResult.error;
  return savedResult.data;
}

async function getAssessmentLeaderboard(assessmentId, userId) {
  const result = await supabase
    .getClient()
    .rpc('get_question_bank_assessment_leaderboard', {
      p_assessment_id: assessmentId,
      p_user_id: userId,
    });
  if (result.error) throw result.error;
  return (result.data || []).map((row) => ({
    userId: row.user_id,
    name: row.display_name,
    score: Number(row.score),
    total: Number(row.total_marks),
    percent: Number(row.percentage),
    timeSpentSeconds: Number(row.time_spent_seconds),
    rank: Number(row.leaderboard_rank),
  }));
}

module.exports = { saveAssessmentResult, getAssessmentLeaderboard };
