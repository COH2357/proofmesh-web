/* Pre-paint bootstrap, kept external so a strict CSP (script-src 'self') keeps
 * working. Classic script in <head>: runs before first paint. Applies the saved
 * theme (dark unless the visitor chose light) and initializes the optional
 * runtime config hook; deployments may override this file (e.g. proxy
 * injection of window.__PROOFMESH_CONFIG__).
 */
try {
  if (document.cookie.split('; ').includes('proofmesh_theme=light')) {
    document.documentElement.dataset.theme = 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f6f3ea');
  }
} catch (_) {
  /* Browser privacy settings can disable cookies. */
}
/* Optional pre-injected runtime config; the app probes /api/web/bootstrap. */
window.__PROOFMESH_CONFIG__ = window.__PROOFMESH_CONFIG__ || {};
