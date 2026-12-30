import { useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { createPrivateApi } from '@/lib/api';
import { CalendarScreen } from './CalendarScreen';
import { Icon } from './Icon';

export default function PhotoCalendar() {
  const { state, login, signOut, expire } = useAuth();
  const token = state.status === 'signed-in' ? state.session.accessToken : null;
  const api = useMemo(() => token ? createPrivateApi(token, expire) : null, [token, expire]);

  if (state.status === 'signed-in' && api) {
    return <CalendarScreen api={api} onSignOut={signOut} />;
  }
  if (state.status !== 'signed-out') {
    return <main className="screen-center" aria-busy="true"><span className="spinner" /><p>{state.status === 'redirecting' ? 'Переход к авторизации…' : 'Проверяем сессию…'}</p></main>;
  }
  return (
    <main className="login-screen">
      <div className="login-card">
        <div className="login-art" aria-hidden="true">
          <div className="art-card art-card-back" />
          <div className="art-card art-card-front"><span className="art-bow" /><div className="art-number">31</div><div className="art-month">ДЕНЬ</div><Icon name="gift" /></div>
          <span className="art-sparkle one">✦</span>
          <span className="art-sparkle two">✧</span>
          <span className="art-sparkle three">✦</span>
        </div>
        <div className="login-copy">
          <span className="private-label"><Icon name="lock" /> Адвент-календарь от Валюшки для Павла</span>
          <h1>Январь</h1>
          <p>Войдите через Telegram, чтобы открыть свой календарь фотографий.</p>
        </div>
        {state.message && <p className="notice" role="alert">{state.message}</p>}
        <button className="button primary telegram-button" onClick={login}><Icon name="telegram" /> Войти через Telegram</button>
        <p className="muted login-note">Доступ только у нас с тобой))))</p>
      </div>
    </main>
  );
}
