/* Deployment contract: same-origin route split and the single URL seam. */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { authAccountBypass } from '../src/api/proxy';

const root = join(__dirname, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('GET/POST split on /auth/github/account', () => {
  it('serves the SPA for GET and proxies everything else to the Host in development', () => {
    expect(authAccountBypass({ method: 'GET', url: '/auth/github/account' })).toBe('/index.html');
    expect(authAccountBypass({ method: 'GET', url: '/auth/github/account?x=1' })).toBe('/index.html');
    expect(authAccountBypass({ method: 'POST', url: '/auth/github/account' })).toBeUndefined();
    expect(authAccountBypass({ method: 'GET', url: '/auth/github/start' })).toBeUndefined();
    expect(authAccountBypass({ method: 'GET', url: '/auth/github/callback?code=1' })).toBeUndefined();
  });

  it('keeps the same split with Accept negotiation and no-store in the nginx template', () => {
    const nginx = readFileSync(join(root, 'deploy', 'nginx.conf.example'), 'utf8');
    expect(nginx).toMatch(
      /location = \/auth\/github\/account \{\s*error_page 418 = @proofmesh_host;\s*set \$account_to_host 0;\s*if \(\$request_method != GET\) \{ set \$account_to_host 1; \}\s*if \(\$http_accept !~\* "text\/html"\) \{ set \$account_to_host 1; \}\s*if \(\$account_to_host = 1\) \{ return 418; \}\s*rewrite \^ \/index\.html last;\s*\}/,
    );
    expect(nginx).toMatch(/location = \/index\.html \{[\s\S]*?add_header Cache-Control "no-store" always;[\s\S]*?add_header Vary "Accept" always;/);
    expect(nginx).toMatch(
      /location @proofmesh_host \{[\s\S]*?client_max_body_size 64k;[\s\S]*?add_header Cache-Control "no-store" always;[\s\S]*?include snippets\/proofmesh-host\.conf;\s*\}/,
    );
    expect(nginx).toMatch(
      /location \^~ \/auth\/github\/ \{[\s\S]*?client_max_body_size 64k;[\s\S]*?add_header Cache-Control "no-store" always;[\s\S]*?include snippets\/proofmesh-host\.conf;\s*\}/,
    );
  });
});

describe('URL seam', () => {
  it('keeps every Host URL literal inside src/api/endpoints.ts', () => {
    const offenders = sourceFiles(join(root, 'src'))
      .filter((path) => !path.endsWith(join('api', 'endpoints.ts')) && !path.endsWith(join('api', 'proxy.ts')))
      .filter((path) => {
        const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        return /['"`]\/(api|auth|mcp|install|client)\b/.test(code);
      })
      .map((path) => relative(root, path));
    expect(offenders).toEqual([]);
  });
});

describe('SPA route allowlist and machine-probe paths (#149)', () => {
  const nginx = readFileSync(join(root, 'deploy', 'nginx.conf.example'), 'utf8');
  const spaRegexes = Array.from(
    nginx.matchAll(/location\s+~\s+(\S+)\s*\{\s*rewrite\s+\^\s+\/index\.html\s+last;\s*\}/g),
    (match) => new RegExp(match[1]),
  );
  const matchesSpaAllowlist = (path: string): boolean =>
    path === '/' || path === '/auth/github/account' || spaRegexes.some((re) => re.test(path));

  it('serves only static files on location / and never falls back unknown paths to index.html', () => {
    expect(nginx).toMatch(/location \/ \{\s*try_files \$uri =404;\s*\}/);
    expect(nginx).not.toMatch(/location \/ \{[^}]*\/index\.html/);
    expect(nginx).toMatch(/location = \/ \{\s*rewrite \^ \/index\.html last;\s*\}/);
    expect(spaRegexes.length).toBeGreaterThanOrEqual(4);
  });

  it('covers every declared SPA route in src/App.tsx while rejecting unknown probe paths', () => {
    const appSource = readFileSync(join(root, 'src', 'App.tsx'), 'utf8');
    const declaredRoutes = Array.from(appSource.matchAll(/<Route\s+path="([^"]+)"/g), (m) => m[1])
      .filter((route) => route !== '*');
    expect(declaredRoutes.length).toBeGreaterThan(0);

    for (const route of declaredRoutes) {
      const sample = '/' + route.replace(/:[^/]+/g, 'sample-id');
      expect(matchesSpaAllowlist(sample), `expected nginx SPA allowlist to match ${sample} (from ${route})`).toBe(true);
    }

    for (const known of ['/', '/projects/', '/monitor/', '/account/', '/account/tokens', '/account/tokens/', '/workbench/L-task-001', '/projects/p1/work/w1', '/projects/p1/deliveries/d1', '/join/form/', '/notices', '/notices/9']) {
      expect(matchesSpaAllowlist(known), `expected ${known} to match SPA allowlist`).toBe(true);
    }

    for (const unknown of ['/openapi.json', '/docs', '/robots.txt', '/client/v3', '/spa/unknown', '/admin/unknown', '/account/unknown', '/projects/p1/unknown/x', '/api/openapi.json', '/monitor.json', '/notices/9/x', '/v1/capacity', '/v1/stats', '/metrics', '/internal/verifiers/quarantine']) {
      expect(matchesSpaAllowlist(unknown), `expected ${unknown} NOT to fall back to SPA index.html`).toBe(false);
    }
  });

  it('ships a plain-text public/robots.txt and does not proxy retired OAuth or static client bundles to pm-host', () => {
    const robots = readFileSync(join(root, 'public', 'robots.txt'), 'utf8');
    expect(robots).not.toMatch(/<!doctype|<html/i);
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain('Disallow: /admin');
    expect(nginx).not.toContain('/.well-known/oauth-protected-resource');
    expect(nginx).not.toContain('/.well-known/oauth-authorization-server');
    expect(nginx).not.toMatch(/location\s+\^~\s+\/client\.pyz\s*\{[^}]*proofmesh-host\.conf/);
    expect(nginx).not.toMatch(/location\s+=\s+\/client-bundle\.json\s*\{[^}]*proofmesh-host\.conf/);
    expect(nginx).toContain('location = /client.pyz.sha256 { default_type text/plain; try_files $uri =404; }');
    expect(nginx).toContain('location = /install.sh   { include snippets/proofmesh-host.conf; }');
    expect(nginx).toContain('location = /install.ps1  { include snippets/proofmesh-host.conf; }');
  });
});

describe('nginx upstream, body limits, and /v1/* verifier worker proxy contract', () => {
  const nginx = readFileSync(join(root, 'deploy', 'nginx.conf.example'), 'utf8');

  it('targets deployed Rust pm-host port 8788 (never retired 8765) and worker-only verifier port 8792', () => {
    expect(nginx).toContain('proxy_pass http://127.0.0.1:8788;');
    expect(nginx).not.toContain('8765');
    expect(nginx).toContain('proxy_pass http://127.0.0.1:8792;');
    expect(nginx).not.toContain('127.0.0.1:8791');
  });

  it('sets explicit request body limits above Nginx 1 MiB default across server, /api/, /mcp, and /auth/github/', () => {
    expect(nginx).toMatch(/^\s*client_max_body_size 4m;/m);
    expect(nginx).toMatch(/location \^~ \/api\/ \{\s*client_max_body_size 16m;\s*include snippets\/proofmesh-host\.conf;\s*\}/);
    expect(nginx).toMatch(/location = \/mcp \{\s*client_max_body_size 4m;\s*include snippets\/proofmesh-host\.conf;\s*\}/);
  });

  it('proxies exactly the 12 worker POST routes on /v1/* with 64k body cap and blocks internal routes', () => {
    expect(nginx).toContain('location = /metrics { return 404; }');
    expect(nginx).toContain('location = /internal { return 404; }');
    expect(nginx).toContain('location ^~ /internal/ { return 404; }');
    expect(nginx).toContain('location = /v1 { return 404; }');

    const v1BlockMatch = nginx.match(
      /location \^~ \/v1\/ \{\s*location ~ (\^\/v1\/\(([^)]+)\)\$) \{([\s\S]*?)\}\s*return 404;\s*\}/,
    );
    expect(v1BlockMatch).not.toBeNull();

    const workerRegex = new RegExp(v1BlockMatch![1]);
    const declaredAlternates = v1BlockMatch![2].split('|');
    const expectedWorkerRoutes = [
      '/v1/capacity',
      '/v1/resource-claim',
      '/v1/start',
      '/v1/decline',
      '/v1/claim',
      '/v1/payload',
      '/v1/runner-payload',
      '/v1/renew',
      '/v1/complete',
      '/v1/enroll',
      '/v1/draft/enroll',
      '/v1/draft/plan',
    ];
    expect(declaredAlternates).toHaveLength(12);
    expect(new Set(declaredAlternates)).toEqual(
      new Set(expectedWorkerRoutes.map((route) => route.replace(/^\/v1\//, ''))),
    );

    for (const route of expectedWorkerRoutes) {
      expect(workerRegex.test(route), `expected worker proxy regex to match ${route}`).toBe(true);
    }

    for (const blocked of [
      '/v1',
      '/v1/',
      '/v1/enqueue',
      '/v1/enqueue-lean',
      '/v1/enqueue-runner',
      '/v1/status',
      '/v1/stats',
      '/v1/workers/unquarantine',
      '/v1/capacity/extra',
      '/v1/runner-payload/extra',
    ]) {
      expect(workerRegex.test(blocked), `expected ${blocked} NOT to match worker proxy regex`).toBe(false);
    }

    const innerBody = v1BlockMatch![3];
    expect(innerBody).toContain('if ($request_method != POST)');
    expect(innerBody).toContain('add_header Allow "POST" always;');
    expect(innerBody).toContain('return 405;');
    expect(innerBody).toContain('client_max_body_size 64k;');
    expect(innerBody).toContain('include snippets/proofmesh-verifier-worker.conf;');
  });
});
