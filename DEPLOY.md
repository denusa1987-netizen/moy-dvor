# Мой Двор — деплой

Один Node-процесс (`server/server.js`) раздаёт мини-апп и API. Нужен публичный **HTTPS** (Telegram требует) и бот от @BotFather.

---

## 1. Создать бота (обязательно, 2 минуты)

1. В Telegram открой [@BotFather](https://t.me/BotFather) → `/newbot` → имя и username.
2. Получишь **токен** вида `123456:ABC...`. Это `BOT_TOKEN`.
3. Позже (после того как узнаешь публичный URL): `/newapp` или у бота → *Bot Settings → Menu Button / Mini App* → вставь URL мини-аппа (`https://.../index.html`).

---

## 2а. Быстрый тест прямо сейчас — Cloudflare quick tunnel

Даёт временный HTTPS за 30 секунд, без аккаунта. Хорошо «пощупать», НЕ для продакшена (URL меняется, бывает нестабилен).

```bash
# в одном терминале — сервер
cd server && npm install && node server.js        # слушает :5599 (или $PORT)

# в другом — туннель (бинарь cloudflared.exe уже скачан в папку проекта)
./cloudflared.exe tunnel --url http://127.0.0.1:5600
# выдаст https://<random>.trycloudflare.com  (подожди ~30с пока раскатается)
```

Открой выданный `https://...trycloudflare.com/index.html` в браузере. Для Telegram — вставь этот URL в BotFather как Mini App. Пока туннель и сервер запущены — приложение живёт.

---

## 2б. Постоянный хостинг — Render.com (рекомендую)

Бесплатно, git-based, стабильный HTTPS.

1. Залей папку `moy-dvor/` в репозиторий GitHub.
2. [render.com](https://render.com) → **New → Blueprint** → выбери репозиторий (в нём `render.yaml` + `Dockerfile`).
3. В дашборде заполни env-переменные:
   - `BOT_TOKEN` — из BotFather.
   - `WEBAPP_URL` — `https://<имя-сервиса>.onrender.com/index.html` (появится после первого деплоя; вставь и передеплой).
   - (опц.) `HIGGSFIELD_API_KEY` / `HIGGSFIELD_API_SECRET` / `HF_BASE_IMAGE_URL` — для реальных геро-рендеров.
4. Дождись деплоя → возьми `https://<имя>.onrender.com`.
5. В BotFather вставь `https://<имя>.onrender.com/index.html` как Mini App URL.

Аналогично работает **Railway / Fly.io** (тот же `Dockerfile`).

---

## 3. Запустить бота (для кнопки «Открыть» и рефералов)

Бот `server/bot.js` — отдельный процесс (long-polling). На Render добавь второй сервис (type: worker) с командой `node bot.js`, теми же `BOT_TOKEN` и `WEBAPP_URL`. Или запускай где угодно — ему нужен только исходящий интернет.

---

## Прод-заметки

- **Хранилище**: сейчас `server/store.js` пишет в `data.json` (на free Render диск эфемерный — прогресс сбросится при передеплое). Для прода подключи Postgres/Redis (интерфейс `store.js` не меняется).
- **Секреты**: `BOT_TOKEN`, Higgsfield-ключи — только в env хостинга, не в git (`.env` в `.gitignore`).
- **Auth**: с заданным `BOT_TOKEN` сервер валидирует Telegram `initData` (HMAC). Без токена — DEV-режим без авторизации (только для локалки/теста).
- **Higgsfield Cloud** — нужен пополненный баланс (cloud.higgsfield.ai), иначе геро-рендер откатывается на кэш.
