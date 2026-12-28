// Security headers of the dashboard, used in next.config.ts. See SECURITY.md.

export interface Header {
  key: string;
  value: string;
}

// backendUrl: the only other address the browser may connect to (REST and Socket.IO).
// undefined or invalid: only our own address. The dashboard then shows a clear error itself.
export function getSecurityHeaders(backendUrl: string | undefined, isDev: boolean): Header[] {
  return [
    { key: 'Content-Security-Policy', value: getContentSecurityPolicy(backendUrl, isDev) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' }, // for old browsers, see frame-ancestors
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ];
}

// CSP = list of sources from which the browser may load something
function getContentSecurityPolicy(backendUrl: string | undefined, isDev: boolean): string {
  const rules = [
    "default-src 'self'",
    // Next.js writes small scripts into the page. A stricter rule needs a new random value
    // (nonce) for every request, and then the page could no longer be served as a static file.
    // React needs 'unsafe-eval' only during development.
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'", // the hall and the charts use style attributes
    "img-src 'self' data:",
    "font-src 'self'",
    ["connect-src 'self'", ...getBackendSources(backendUrl), ...(isDev ? ['ws:'] : [])].join(' '),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'", // no other website may show the dashboard in a frame
  ];
  return rules.join('; ');
}

// "https://api.example" allows REST, "wss://api.example" allows the live connection.
function getBackendSources(backendUrl: string | undefined): string[] {
  const text = backendUrl?.trim() ?? '';
  if (!/^https?:\/\//.test(text) || !URL.canParse(text)) return [];
  const { origin } = new URL(text);
  return [origin, origin.replace(/^http/, 'ws')];
}
