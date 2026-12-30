export type Role = 'viewer' | 'editor';

export interface Session {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  role: Role;
}

export interface Account {
  role: Role;
}

export interface CalendarDay {
  date: string;
  unlocked: boolean;
  hasPhoto: boolean;
}

export interface CalendarData {
  year: number;
  timeZone: string;
  today: string;
  days: CalendarDay[];
}
