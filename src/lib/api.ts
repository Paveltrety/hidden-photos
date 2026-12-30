import axios from 'axios';
import type { Account, CalendarData, Session } from './types';

export const API_URL = (process.env.NEXT_PUBLIC_NUDES_API_URL || 'https://paveltrety.ru/api/nudes').replace(/\/+$/, '');

function createClient(accessToken?: string) {
  return axios.create({
    baseURL: API_URL,
    timeout: 30_000,
    withCredentials: false,
    headers: {
      'X-Nudes-Request': '1',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });
}

export async function exchangeCode(code: string, verifier: string) {
  const { data } = await createClient().post<Session>('/auth/exchange', { code, code_verifier: verifier });
  return data;
}

export function createPrivateApi(accessToken: string, onUnauthorized: () => void) {
  const client = createClient(accessToken);
  client.interceptors.response.use(undefined, (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) onUnauthorized();
    return Promise.reject(error);
  });

  const photoPath = (date: string) => `/photos/${encodeURIComponent(date)}`;

  return {
    async getMe(signal?: AbortSignal) {
      return (await client.get<Account>('/me', { signal })).data;
    },
    async getCalendar(signal?: AbortSignal) {
      return (await client.get<CalendarData>('/calendar', { signal })).data;
    },
    async getPhoto(date: string, signal?: AbortSignal) {
      return (await client.get<Blob>(photoPath(date), { responseType: 'blob', signal })).data;
    },
    async uploadPhoto(date: string, file: File, onProgress: (progress: number) => void, signal?: AbortSignal) {
      await client.put(photoPath(date), file, {
        headers: { 'Content-Type': file.type },
        timeout: 120_000,
        signal,
        onUploadProgress: ({ loaded, total }) => onProgress(Math.min(100, Math.round(loaded / (total || file.size) * 100))),
      });
    },
    async deletePhoto(date: string, signal?: AbortSignal) {
      await client.delete(photoPath(date), { signal });
    },
    async logout() {
      await client.post('/auth/logout');
    },
  };
}

export type PrivateApi = ReturnType<typeof createPrivateApi>;

export function apiError(error: unknown, fallback = 'Не удалось выполнить запрос. Попробуйте ещё раз.') {
  if (!axios.isAxiosError(error)) return fallback;
  switch (error.response?.status) {
    case 400: return 'Некорректный запрос или файл.';
    case 401: return 'Сессия истекла. Войдите снова.';
    case 403: return 'Нет доступа к этому действию.';
    case 404: return 'Фотография не найдена.';
    case 413: return 'Размер файла превышает 10 МБ.';
    case 415: return 'Поддерживаются только JPEG, PNG и WebP.';
    case 429: return 'Слишком много запросов. Подождите минуту.';
    case 503: return 'Сервис пока недоступен. Попробуйте позже.';
    default: return error.response ? fallback : 'Нет связи с сервером. Проверьте подключение.';
  }
}
