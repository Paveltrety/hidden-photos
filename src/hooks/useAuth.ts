import { useCallback, useEffect, useState } from 'react';
import { clearAuthStorage, initializeAuth, releaseInitialization, startAuth, type AuthState } from '@/lib/auth';

export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  const signOut = useCallback((message?: string) => {
    clearAuthStorage();
    releaseInitialization();
    setState({ status: 'signed-out', message });
  }, []);

  const expire = useCallback(() => signOut('Сессия истекла. Войдите снова.'), [signOut]);

  useEffect(() => {
    let active = true;
    void initializeAuth().then((result) => {
      if (active) {
        setState(result);
        releaseInitialization();
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (state.status !== 'signed-in') return;
    const check = () => {
      if (Date.now() >= state.session.expiresAt) expire();
    };
    const timer = window.setTimeout(expire, Math.max(0, state.session.expiresAt - Date.now()));
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
      else check();
    };
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', check);
    };
  }, [state, expire]);

  const login = async () => {
    setState({ status: 'redirecting' });
    try {
      await startAuth('login');
    } catch {
      signOut('Не удалось начать вход. Откройте сайт через HTTPS и разрешите хранилище браузера.');
    }
  };

  return { state, login, signOut, expire };
}
