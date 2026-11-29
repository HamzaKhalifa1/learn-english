/** Normalizes post-auth redirect paths and blocks loops back to auth endpoints. */
export function sanitizeRedirectPath(nextPath: string | null | undefined): string {
  if (!nextPath) return '/';
  const trimmed = nextPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/';
  }
  const pathname = trimmed.split(/[?#]/)[0];
  if (
    pathname === '/login' ||
    pathname.startsWith('/login/') ||
    pathname === '/auth/callback' ||
    pathname.startsWith('/api/auth')
  ) {
    return '/';
  }
  return trimmed;
}
