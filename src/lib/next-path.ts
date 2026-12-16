/** Path part of a same-origin target: no query, no hash, no trailing slash. */
export function nextPath(target: string): string {
  const path = target.split(/[?#]/, 1)[0] ?? '/';
  const trimmed = path.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

/** True when `target` is `base` itself or a path inside it; lookalikes like /login-help are not. */
export function withinPath(target: string, base: string): boolean {
  const path = nextPath(target);
  const bare = nextPath(base);
  return path === bare || path.startsWith(`${bare}/`);
}
