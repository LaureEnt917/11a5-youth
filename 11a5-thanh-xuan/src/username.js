const legacyUsername = /^(?=.{3,30}$)[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/;

export function cleanUsername(value) {
  return value.trim().normalize('NFC');
}

export async function usernameEmail(value) {
  const name = cleanUsername(value).toLowerCase().normalize('NFC');
  if (legacyUsername.test(name)) return `${name}@members.11a5.school`;

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(name));
  const identifier = Array.from(new Uint8Array(digest, 0, 24), byte => byte.toString(16).padStart(2, '0')).join('');
  return `u-${identifier}@members.11a5.school`;
}
