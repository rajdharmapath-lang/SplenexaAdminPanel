const supabase = require('./supabase');

async function createAssessmentReset(userId, assessmentId) {
  const result = await supabase
    .getClient()
    .from('app_user_assessment_resets')
    .upsert(
      { user_id: userId, assessment_id: assessmentId, reset_at: new Date().toISOString() },
      { onConflict: 'user_id,assessment_id' },
    )
    .select('assessment_id')
    .single();
  if (result.error) throw result.error;
  return result.data;
}

async function consumeAssessmentReset(userId, assessmentId) {
  const result = await supabase
    .getClient()
    .from('app_user_assessment_resets')
    .delete()
    .eq('user_id', userId)
    .eq('assessment_id', assessmentId)
    .select('assessment_id')
    .maybeSingle();
  if (result.error) throw result.error;
  return Boolean(result.data);
}

module.exports = { createAssessmentReset, consumeAssessmentReset };
