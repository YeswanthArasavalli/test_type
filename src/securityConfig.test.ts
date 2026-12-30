import { describe, expect, it } from 'vitest';
import vercelConfigRaw from '../vercel.json?raw';
import viteConfigSource from '../vite.config.ts?raw';

type HeaderRule = { source: string; headers: Array<{ key: string; value: string }> };
const config = JSON.parse(vercelConfigRaw) as { headers: HeaderRule[] };
const allHeaders = config.headers.flatMap((rule) => rule.headers.map((header) => ({ ...header, source: rule.source })));

function header(source: string, key: string): string | undefined {
  return allHeaders.find((entry) => entry.source === source && entry.key === key)?.value;
}

function connectSrcSources(policy: string | undefined): string[] {
  return (policy?.match(/connect-src ([^;]+)/u)?.[1] ?? '').split(/\s+/u).filter(Boolean);
}

describe('deployment security configuration', () => {
  it('sets a same-origin CSP and defensive headers for every route', () => {
    const csp = header('/(.*)', 'Content-Security-Policy');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("font-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("connect-src 'self' https: http://localhost:* http://127.0.0.1:*");
    expect(connectSrcSources(csp)).toEqual(["'self'", 'https:', 'http://localhost:*', 'http://127.0.0.1:*']);
    expect(csp).not.toContain('fonts.googleapis.com');
    expect(csp).not.toContain('unsafe-eval');
    expect(header('/(.*)', 'X-Content-Type-Options')).toBe('nosniff');
    expect(header('/(.*)', 'X-Frame-Options')).toBe('DENY');
    expect(header('/(.*)', 'Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(header('/(.*)', 'Permissions-Policy')).toContain('camera=()');
    expect(header('/(.*)', 'Strict-Transport-Security')).toContain('max-age=63072000');
  });

  it('prevents stale service workers and manifest caching while fingerprinting icons', () => {
    expect(header('/sw.js', 'Cache-Control')).toContain('no-store');
    expect(header('/manifest.webmanifest', 'Cache-Control')).toContain('must-revalidate');
    expect(header('/manifest.webmanifest', 'Content-Type')).toContain('application/manifest+json');
    expect(header('/icons/(.*)', 'Cache-Control')).toContain('immutable');
  });

  it('mirrors production headers in the Vite preview config used by local verification', () => {
    expect(viteConfigSource).toContain('preview: { headers: productionHeaders }');
    expect(viteConfigSource).toContain("default-src 'self'; script-src 'self'");
    expect(viteConfigSource).toContain("connect-src 'self' https: http://localhost:* http://127.0.0.1:*");
    expect(connectSrcSources(viteConfigSource)).toEqual(["'self'", 'https:', 'http://localhost:*', 'http://127.0.0.1:*']);
  });
});
