/** Map raw provider messages to sentences a member can act on.
 *  Anything unrecognised falls back to a generic line, never the raw text. */
const MAP: [RegExp, string][] = [
  [/invalid login credentials|invalid_grant/i, 'err.credentials'],
  [/email not confirmed/i, 'err.unconfirmed'],
  [/user already registered|already exists/i, 'err.exists'],
  [/password should be at least|weak password/i, 'err.weakPassword'],
  [/rate limit|too many requests|over_email_send_rate_limit/i, 'err.rateLimit'],
  [/jwt|sub claim|session/i, 'err.session'],
  [/invalid totp|invalid code|mfa.*code/i, 'err.badCode'],
  [/network|fetch|failed to fetch/i, 'err.network'],
  [/row-level security|permission denied|not authorized/i, 'err.permission'],
  [/invitation/i, 'err.invitation'],
]

export function friendlyError(message: string | null | undefined, t: (k: string) => string): string {
  const raw = String(message ?? '')
  for (const [re, key] of MAP) if (re.test(raw)) return t(key)
  return t('err.generic')
}
