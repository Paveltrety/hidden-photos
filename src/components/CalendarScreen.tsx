import { useCallback, useEffect, useRef, useState } from 'react';
import { apiError, type PrivateApi } from '@/lib/api';
import { formatCalendarPeriod, formatDay } from '@/lib/calendar';
import type { Account, CalendarData } from '@/lib/types';
import { CalendarGrid } from './CalendarGrid';
import { PhotoDialog } from './PhotoDialog';
import { Icon } from './Icon';

export function CalendarScreen({ api, onSignOut }: { api: PrivateApi; onSignOut: () => void }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [calendar, setCalendar] = useState<CalendarData | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    try {
      const [nextAccount, nextCalendar] = await Promise.all([api.getMe(controller.signal), api.getCalendar(controller.signal)]);
      if (controller.signal.aborted) return;
      setAccount(nextAccount);
      setCalendar(nextCalendar);
    } catch (error) {
      if (!controller.signal.aborted) {
        setCalendar(null);
        setAccount(null);
        setSelectedDate(null);
        setError(apiError(error, 'Не удалось загрузить календарь.'));
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void refresh();
    return () => request.current?.abort();
  }, [refresh]);

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setError('');
    try {
      await api.logout();
      onSignOut();
    } catch (error) {
      setError(apiError(error, 'Не удалось выйти. Попробуйте ещё раз.'));
      setLoggingOut(false);
    }
  };

  const selectedDay = calendar?.days.find((day) => day.date === selectedDate);
  const isEditor = account?.role === 'editor';
  const photosCount = calendar?.days.filter((day) => day.hasPhoto).length ?? 0;
  const availablePhotosCount = calendar?.days.filter((day) => day.unlocked && day.hasPhoto).length ?? 0;
  const unlockedCount = calendar?.days.filter((day) => day.unlocked).length ?? 0;
  const firstYear = calendar?.days[0]?.date.slice(0, 4);
  const yearLabel = firstYear && firstYear !== String(calendar?.year) ? `${firstYear}–${calendar?.year}` : calendar?.year;
  const isTodayInCalendar = calendar?.days.some((day) => day.date === calendar.today);
  const photoChanged = (hasPhoto: boolean) => {
    setCalendar(
      (current) => current && { ...current, days: current.days.map((day) => (day.date === selectedDate ? { ...day, hasPhoto } : day)) },
    );
  };

  return (
    <main className="calendar-screen">
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">
            <Icon name="snowflake" />
          </span>{' '}
          <span>
            Январь<span className="brand-dot">.</span>
          </span>
        </div>
        <div className="topbar-actions">
          <button className="icon-button" disabled={loggingOut} onClick={logout} aria-label="Выйти" title="Выйти">
            {loggingOut ? <span className="spinner small" /> : <Icon name="logout" />}
          </button>
        </div>
      </header>
      <div className="page-content">
        {error && (
          <div className="notice error-notice" role="alert">
            <span>{error}</span>
            <button className="text-button" onClick={() => void refresh()}>
              Повторить
            </button>
          </div>
        )}
        {!calendar || !account ? (
          <section className="loading-panel" aria-busy={loading}>
            {loading ? (
              <>
                <span className="spinner" />
                <p>Загружаем календарь…</p>
              </>
            ) : (
              <>
                <Icon name="calendar" />
                <p>Календарь недоступен</p>
                <button className="button secondary" onClick={() => void refresh()}>
                  Обновить
                </button>
              </>
            )}
          </section>
        ) : (
          <>
            <div className="calendar-heading">
              <div>
                <span className="year-label">{yearLabel}</span>
                <h1>Январь</h1>
                <p>{isEditor ? 'Нажми на день, чтобы добавить или изменить фото.' : 'Новые дни открываются постепенно.'}</p>
              </div>
              <span className="role-pill">
                <span />
                {isEditor ? 'Валюшка-хрюшка' : 'Павел'}
              </span>
              <div className="festive-decor" aria-hidden="true">
                <span className="ornament">
                  <span className="ornament-band" />
                </span>
                <span className="ornament ornament-small" />
                <span className="decor-star first">✦</span>
                <span className="decor-star second">✧</span>
                <span className="decor-star third">✦</span>
              </div>
            </div>
            <div className="summary-panel">
              <div className="summary-stats">
                <span className="summary-label">{isEditor ? 'Фотографии загружены' : 'Дни открыты'}</span>
                <span className="summary-total">
                  {isEditor ? photosCount : unlockedCount}
                  <small> / {calendar.days.length}</small>
                </span>
              </div>
              <div className="summary-right">
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label={isEditor ? 'Загруженные фото' : 'Открытые дни'}
                  aria-valuemin={0}
                  aria-valuemax={calendar.days.length}
                  aria-valuenow={isEditor ? photosCount : unlockedCount}
                >
                  <div style={{ width: `${((isEditor ? photosCount : unlockedCount) / calendar.days.length) * 100}%` }} />
                </div>
                <span>{isEditor ? `${calendar.days.length - photosCount} осталось` : `${availablePhotosCount} фото доступно`}</span>
              </div>
            </div>
            <div className="calendar-toolbar">
              <span>{isTodayInCalendar ? `Сегодня, ${formatDay(calendar.today)}` : formatCalendarPeriod(calendar)}</span>
              <button className="text-button refresh-button" disabled={loading} onClick={() => void refresh()}>
                <Icon name="refresh" />
                {loading ? 'Обновляем…' : 'Обновить'}
              </button>
            </div>
            <CalendarGrid
              calendar={calendar}
              role={account.role}
              onSelect={(date) => {
                if (loggingOut) return;
                request.current?.abort();
                setLoading(false);
                setSelectedDate(date);
              }}
            />
            <footer className="calendar-footer">
              <Icon name="lock" /> Приватный календарь
            </footer>
          </>
        )}
      </div>
      {selectedDay && account && (
        <PhotoDialog
          key={selectedDay.date}
          api={api}
          day={selectedDay}
          role={account.role}
          onClose={() => {
            setSelectedDate(null);
            void refresh();
          }}
          onPhotoChanged={photoChanged}
        />
      )}
    </main>
  );
}
