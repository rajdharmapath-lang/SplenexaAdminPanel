function getPublicAppConfig(_req, res) {
  const configuredUrl = (process.env.PRIVACY_POLICY_URL || '').trim();
  if (!configuredUrl) {
    return res.status(503).json({ message: 'Privacy Policy URL is not configured on the backend.' });
  }

  let privacyPolicyUrl;
  try {
    privacyPolicyUrl = new URL(configuredUrl);
  } catch {
    return res.status(503).json({ message: 'Privacy Policy URL is invalid on the backend.' });
  }

  if (
    !['https:', 'http:'].includes(privacyPolicyUrl.protocol) ||
    privacyPolicyUrl.username ||
    privacyPolicyUrl.password
  ) {
    return res.status(503).json({ message: 'Privacy Policy URL must be a valid HTTP or HTTPS link.' });
  }

  return res.json({ privacyPolicyUrl: privacyPolicyUrl.toString() });
}

module.exports = { getPublicAppConfig };
