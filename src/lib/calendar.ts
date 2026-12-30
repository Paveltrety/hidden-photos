import type { CalendarData } from './types';

const calendarDateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export const formatDay = (date: string) => calendarDateFormat.format(new Date(`${date}T00:00:00Z`));
export const dayNumber = (date: string) => Number(date.slice(-2));
export const mondayOffset = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

export const formatCalendarPeriod = ({ days, year }: CalendarData) => {
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  return first && last ? `${formatDay(first)} — ${formatDay(last)}` : `Январь ${year}`;
};
