import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const stored = new Map();
const storage = {
  getItem: key => stored.get(key) ?? null,
  setItem: (key, value) => stored.set(key, value),
  removeItem: key => stored.delete(key)
};

beforeEach(() => {
  stored.clear();
  vi.stubGlobal('localStorage', storage);
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('demo login', () => {
  it('accepts only the preset clinician and ignores an existing account session', async () => {
    vi.stubEnv('VITE_IS_DEMO', 'true');
    stored.set('cliniccare_user', JSON.stringify({ id: 'old', role: 'admin' }));
    stored.set('cliniccare_users', JSON.stringify([{ id: 'old', username: 'old', password: 'oldpass', role: 'admin' }]));
    const { AuthProvider, useAuth } = await import('./AuthContext');
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    expect(result.current.isAuthenticated).toBe(false);
    act(() => {
      expect(result.current.login('old', 'oldpass').success).toBe(false);
      expect(result.current.login('demo', 'demo123').success).toBe(true);
    });

    expect(result.current.user.role).toBe('clinician');
    expect(JSON.parse(stored.get('cliniccare_users'))).toHaveLength(1);
  });

  it('keeps normal account login when the flag is false', async () => {
    vi.stubEnv('VITE_IS_DEMO', 'false');
    stored.set('cliniccare_users', JSON.stringify([{ id: 'old', username: 'old', password: 'oldpass', role: 'admin' }]));
    const { AuthProvider, useAuth } = await import('./AuthContext');
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    act(() => {
      expect(result.current.login('old', 'oldpass').success).toBe(true);
    });

    expect(result.current.user.role).toBe('admin');
  });
});
