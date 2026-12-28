import { describe, expect, it } from 'vitest';
import { getSecurityHeaders } from '../src/lib/security-headers';

function getPolicy(backendUrl: string | undefined, isDev = false): string {
  const headers = getSecurityHeaders(backendUrl, isDev);
  return headers.find((header) => header.key === 'Content-Security-Policy')?.value ?? '';
}

describe('getSecurityHeaders', () => {
  it('allows only our own address and the backend (REST and live connection)', () => {
    expect(getPolicy('https://api.example.com/')).toContain(
      "connect-src 'self' https://api.example.com wss://api.example.com;",
    );
    expect(getPolicy('http://localhost:3001')).toContain(
      "connect-src 'self' http://localhost:3001 ws://localhost:3001;",
    );
  });

  it.each([undefined, '', 'not a url', 'https://x.example; script-src *'])(
    'cannot be changed by a wrong address: %s',
    (url) => {
      expect(getPolicy(url)).toContain("connect-src 'self';");
    },
  );

  it('allows eval only during development', () => {
    expect(getPolicy(undefined)).not.toContain('unsafe-eval');
    expect(getPolicy(undefined, true)).toContain('unsafe-eval');
  });

  it('forbids showing the dashboard in a frame', () => {
    expect(getPolicy(undefined)).toContain("frame-ancestors 'none'");
  });
});
