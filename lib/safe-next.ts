export function safeNextPath(raw: string): string {
  return raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/login') ? raw : '/dashboard';
}
