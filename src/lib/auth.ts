import { API_URL, exchangeCode } from './api';
import type { Session } from './types';

const verifierKey = 'photos:login-verifier';
const resumeKey = 'photos:resume';

export interface ActiveSession extends Session {
  expiresAt: number;
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'redirecting' }
  | { status: 'signed-out'; message?: string }
  | { status: 'signed-in'; session: ActiveSession };

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function clearAuthStorage() {
  try {
    sessionStorage.removeItem(verifierKey);
    sessionStorage.removeItem(resumeKey);
  } catch { /* Storage may be disabled by the browser. */ }
}

export async function startAuth(action: 'login' | 'resume') {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(verifierKey, verifier);
  window.location.replace(`${API_URL}/auth/${action}?code_challenge=${encodeURIComponent(challenge)}`);
}

async function initialize(): Promise<AuthState> {
  try {
    const url = new URL(window.location.href);
    const authResult = url.searchParams.get('auth');
    const code = new URLSearchParams(url.hash.slice(1)).get('code');
    if (authResult !== null || code !== null) {
      url.searchParams.delete('auth');
      url.hash = '';
      window.history.replaceState(null, '', url.pathname + url.search);
    }
    if (authResult !== null) {
      clearAuthStorage();
      const message = authResult === 'denied'
        ? 'Этому аккаунту Telegram не предоставлен доступ.'
        : authResult === 'required' ? 'Сессия завершена. Войдите снова.' : 'Не удалось войти через Telegram. Попробуйте ещё раз.';
      return { status: 'signed-out', message };
    }
    if (code !== null) {
      const verifier = sessionStorage.getItem(verifierKey);
      sessionStorage.removeItem(verifierKey);
      if (!verifier || !code) throw new Error('Missing login code or verifier');
      const requestedAt = Date.now();
      const session = await exchangeCode(code, verifier);
      if (!session.accessToken || session.tokenType !== 'Bearer' || !['viewer', 'editor'].includes(session.role) || !Number.isFinite(session.expiresIn) || session.expiresIn <= 0) {
        throw new Error('Invalid session');
      }
      const expiresAt = requestedAt + session.expiresIn * 1000;
      if (expiresAt <= Date.now()) throw new Error('Expired session');
      sessionStorage.setItem(resumeKey, '1');
      return { status: 'signed-in', session: { ...session, expiresAt } };
    }
    // Do not loop if an earlier redirect was interrupted.
    if (sessionStorage.getItem(verifierKey)) {
      clearAuthStorage();
      return { status: 'signed-out', message: 'Вход был прерван. Попробуйте ещё раз.' };
    }
    if (sessionStorage.getItem(resumeKey) === '1') {
      await startAuth('resume');
      return { status: 'redirecting' };
    }
    return { status: 'signed-out' };
  } catch {
    clearAuthStorage();
    return { status: 'signed-out', message: 'Не удалось восстановить сессию. Войдите через Telegram ещё раз.' };
  }
}

// A one-time exchange must not run twice under React Strict Mode.
// Drop the shared promise once initialization has delivered its result.
let initialization: Promise<AuthState> | undefined;
export function initializeAuth() {
  initialization ??= initialize();
  return initialization;
}

export function releaseInitialization() {
  initialization = undefined;
}
