# Январь — приватный календарь фотографий

Next.js + React + TypeScript + Axios. Приложение использует Pages Router и статический экспорт (`output: 'export'`): весь интерфейс, авторизация и запросы данных выполняются в браузере. Сервер Next.js, API routes и прокси фотографий не нужны. В репозитории нет изображений, Telegram ID или секретов.

## Запуск

```bash
npm install
cp .env.example .env.local
npm run dev
```

Откройте http://localhost:3000. Страница входа работает локально, но для реальной авторизации требуется HTTPS и точное совпадение origin с настройками бэкенда. API по умолчанию: `https://paveltrety.ru/api/nudes`. Бэкенд принимает только один настроенный `NUDES_FRONTEND_ORIGIN` (HTTPS). Не отключайте проверку origin ради локального тестирования.

## Сборка и деплой

```bash
npm run typecheck
npm run build
```

Выходная директория — `out/`. Настройки Vercel (`vercel.json`) публикуют только статические файлы и выставляют защитные HTTP-заголовки. При смене API URL обновите `NEXT_PUBLIC_NUDES_API_URL` и `connect-src` в CSP. Origin Vercel должен точно совпадать с `NUDES_FRONTEND_ORIGIN` на сервере (`https://paveltrety-photos.vercel.app`); настройте Telegram Login Widget и callback `https://paveltrety.ru/api/nudes/auth/callback` по инструкции бэкенда `docs/nudes.md`.

## Как работает

- Telegram OIDC через `/auth/login`, `/auth/exchange`, `/auth/resume` (PKCE) и `/auth/logout`.
- Bearer хранится только в памяти; в `sessionStorage` — временный verifier и маркер восстановления. После перезагрузки в той же вкладке используется серверная HttpOnly cookie. Сессия не продлевается автоматически и действует до одного часа. В другой вкладке восстановление может аннулировать ранее выданный Bearer.
- `/me` определяет роль; `/calendar` возвращает год, дату по серверному часовому поясу, доступность дней и наличие фото.
- Календарь содержит 33 дня: с 30 декабря предыдущего года по 31 января включительно (30.12.2026–31.01.2027 для `NUDES_CALENDAR_YEAR=2027`). Viewer может смотреть только открытые фотографии. Editor может добавлять, заменять и удалять фото за любой день календаря. Проверка полномочий остаётся на API.
- Изображения получаются как Blob и показываются через временные object URL, которые освобождаются при закрытии/замене. Загрузка отправляет исходный файл напрямую в API (JPEG/PNG/WebP до 10 МиБ); не использует Vercel Functions, `next/image`, multipart или сторонние скрипты.

## Структура

- `src/lib/api.ts` — Axios, DTO и методы API (`types.ts` — типы данных).
- `src/lib/auth.ts`, `src/hooks/useAuth.ts` — PKCE и жизненный цикл сессии.
- `src/components/` — экран входа, календарь и окно фотографии.
- `src/pages/index.tsx` — клиентская загрузка интерфейса (`ssr: false`).
- `src/styles/globals.css` — мобильная адаптивная тема.
