// Client-side checks for the sign-up / sign-in / reset forms. Supabase enforces the same rules server-side.
export const MIN_PASSWORD = 8;

export function checkCredentials(email: string, password: string): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.';
  if (password.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters.`;
  return null;
}

/** Returns the 6-digit code with spaces removed, or null if it isn't one. */
export function checkCode(code: string): string | null {
  const c = code.replace(/\s/g, '');
  return /^\d{6}$/.test(c) ? c : null;
}
