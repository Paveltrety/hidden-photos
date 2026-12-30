import type { CalendarData, CalendarDay, Role } from '@/lib/types';
import { dayNumber, formatCalendarPeriod, formatDay, mondayOffset } from '@/lib/calendar';
import { Icon } from './Icon';

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export function CalendarGrid({ calendar, role, onSelect }: { calendar: CalendarData; role: Role; onSelect: (date: string) => void }) {
  const isEditor = role === 'editor';
  const firstDate = calendar.days[0]?.date;
  return (
    <section className="calendar-panel" aria-label={`Календарь: ${formatCalendarPeriod(calendar)}`}>
      <div className="calendar-grid">
        {weekdays.map((day) => <span key={day} className="weekday">{day}</span>)}
        {Array.from({ length: firstDate ? mondayOffset(firstDate) : 0 }, (_, i) => <span key={`empty-${i}`} className="day-spacer" />)}
        {calendar.days.map((day) => <DayTile key={day.date} day={day} isEditor={isEditor} isToday={day.date === calendar.today} onSelect={onSelect} />)}
      </div>
      <div className="calendar-legend">
        <span><Icon name="gift" className="legend-gift" /> С фото</span>
        <span><i className="legend-dot empty" /> {isEditor ? 'Без фото' : 'Пока нет фото'}</span>
        {!isEditor && <span><Icon name="lock" /> Закрыто</span>}
        <span><i className="legend-dot today" /> Сегодня</span>
      </div>
    </section>
  );
}

function DayTile({ day, isEditor, isToday, onSelect }: { day: CalendarDay; isEditor: boolean; isToday: boolean; onSelect: (date: string) => void }) {
  const month = day.date.slice(5, 7);
  const showMonth = month !== '01';
  const locked = !isEditor && !day.unlocked;
  const disabled = !isEditor && (locked || !day.hasPhoto);
  const status = locked ? 'Закрыто' : day.hasPhoto ? 'Фото доступно' : 'Нет фотографии';
  return (
    <button
      className={`day-tile ${locked ? 'locked' : day.hasPhoto ? 'filled' : 'empty'} ${isToday ? 'is-today' : ''}`}
      disabled={disabled}
      onClick={() => onSelect(day.date)}
      aria-label={`${formatDay(day.date)}${isToday ? ', сегодня' : ''}: ${status}`}
      aria-current={isToday ? 'date' : undefined}
    >
      <span className={`day-number${showMonth ? ' with-month' : ''}`}>{showMonth ? `${day.date.slice(-2)}.${month}` : dayNumber(day.date)}</span>
      <span className="day-symbol">
        {locked ? <Icon name="lock" /> : day.hasPhoto ? <Icon name="gift" /> : isEditor ? <Icon name="plus" /> : <span className="empty-mark" />}
      </span>
    </button>
  );
}
