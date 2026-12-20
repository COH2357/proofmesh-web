/* Deployment base path helpers (`vite --base=/team/`).
 *
 * The SPA can be served under a non-root prefix. Vite exposes that prefix as
 * `import.meta.env.BASE_URL`; the React Router basename, static links, logout
 * redirect and invite URLs must all use the same normalized prefix.
 */

/** Normalizes a Vite base value to a mount path without a trailing slash. */
export function normalizeBasePath(raw: string | undefined): string {
  const value = (raw ?? '/').trim();
  let pathname = value;
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(value)) {
    try {
      pathname = new URL(value).pathname;
    } catch {
      pathname = '/';
    }
  }
  const stripped = pathname.replace(/\/+$/, '');
  if (!stripped || stripped === '.') return '';
  return stripped.startsWith('/') ? stripped : `/${stripped}`;
}

/** Normalized deployment base path ('' for the site root). */
export function basePath(): string {
  return normalizeBasePath(import.meta.env.BASE_URL);
}

/** Prefixes an absolute in-app path with the deployment base. */
export function withBase(path: string, rawBase: string = import.meta.env.BASE_URL): string {
  const base = normalizeBasePath(rawBase);
  const suffix = path.startsWith('/') ? path : `/${path}`;
  if (!base) return suffix;
  return suffix === '/' ? `${base}/` : `${base}${suffix}`;
}
