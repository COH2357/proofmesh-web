import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { normalizeBasePath, withBase } from '../src/core/base';
import { WelcomeLink } from '../src/features/welcome/WelcomeBanner';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('deployment base path', () => {
  it('normalizes Vite base values to a Router basename', () => {
    expect(normalizeBasePath('/')).toBe('');
    expect(normalizeBasePath('/team/')).toBe('/team');
    expect(normalizeBasePath('team')).toBe('/team');
    expect(normalizeBasePath('./')).toBe('');
    expect(normalizeBasePath('https://cdn.example/team/')).toBe('/team');
    expect(normalizeBasePath('')).toBe('');
  });

  it('prefixes in-app paths with the deployment base', () => {
    expect(withBase('/join', '/team/')).toBe('/team/join');
    expect(withBase('join', '/team')).toBe('/team/join');
    expect(withBase('/', '/team/')).toBe('/team/');
    expect(withBase('/join', '/')).toBe('/join');
    expect(withBase('/', '/')).toBe('/');
  });

  it('routes and static links honor a non-root BASE_URL', async () => {
    vi.stubEnv('BASE_URL', '/team/');
    window.history.replaceState(null, '', '/team/welcome');

    render(<App />);

    expect(await screen.findByRole('heading', { level: 1, name: '新手指南' })).toBeVisible();
    expect(screen.getByRole('link', { name: '开始接入' })).toHaveAttribute('href', '/team/join');
    for (const link of screen.getAllByRole('link', { name: '返回控制台' })) {
      expect(link).toHaveAttribute('href', '/team/monitor');
    }
  });

  it('prefixes the welcome help link for non-root deployments', () => {
    vi.stubEnv('BASE_URL', '/team/');
    render(<WelcomeLink />);
    expect(screen.getByRole('link', { name: '帮助：新手指南' })).toHaveAttribute(
      'href',
      '/team/welcome',
    );
  });
});
