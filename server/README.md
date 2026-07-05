# Мой Двор — бэкенд + бот

Express-бэкенд (раздаёт мини-апп, хранит прогресс, рефералы) + Telegram-бот (grammy).
Хранилище — JSON-файл (`data.json`), нулевые нативные зависимости → запускается где угодно.
В проде модуль `store.js` меняется на Postgres/Redis, интерфейс тот же.

## Локальный запуск (без Telegram, для разработки)

```bash
cd server
npm install
node server.js
```

Без `BOT_TOKEN` сервер стартует в DEV-режиме: авторизация отключена, состояние привязано к `?uid=`.
Открой http://localhost:5599/index.html — мини-апп работает, синхронится с бэкендом.

## Боевой запуск (реальный Telegram Mini App)

1. Создай бота у @BotFather, возьми токен.
2. Мини-апп (`index.html`, `../`) должен быть доступен по **HTTPS** (Telegram требует https).
   Быстро для теста: `ngrok http 5599` → возьми https-URL.
3. Заполни `.env` (см. `.env.example`): `BOT_TOKEN`, `WEBAPP_URL` (https-адрес index.html).
4. Запусти оба процесса:
   ```bash
   node server.js   # API + статика
   node bot.js      # бот
   ```
5. У @BotFather: `/setmenubutton` или Mini App URL → тот же `WEBAPP_URL`.
6. `/start` в боте → кнопка «Открыть Мой Двор».

## Рефералы

- Ссылка: `https://t.me/<bot>?start=ref<userId>` (бот отдаёт её в `/start` и `/invite`).
- Приглашённый открывает → мини-апп читает `start_param` → POST `/api/referral`.
- Оба получают +5000 ₽ к скидке (один раз на пару). Настройка — `REFERRAL_BONUS` в `server.js`.

## API

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/state` | прогресс игрока |
| POST | `/api/state` | сохранить прогресс (kp кэпается 150k на сервере) |
| POST | `/api/referral` | засчитать реферала, начислить бонус обоим |
| GET | `/api/stats` | users / withState / referrals |
| POST | `/api/render` | геро-рендер квартиры в стиле (1 на игрока, cost guard) |

## Геро-рендер (фотореал-режим)

`render.js` — провайдер персонального рендера. По умолчанию **MOCK**: отдаёт кэшированную картинку стиля (мгновенно, бесплатно). Флоу end-to-end работает сразу.

Включить **реальную** генерацию — задать в `.env` (см. `.env.example`):
```
HIGGSFIELD_API_KEY=...       # cloud.higgsfield.ai/api-keys
HIGGSFIELD_API_SECRET=...
HF_MODEL=reve/edit           # image-edit (prompt + image_url)
HF_BASE_IMAGE_URL=https://.../base-apartment.png   # публичное фото квартиры "как есть"
```

**Проверенный контракт Higgsfield Cloud (2026-07-05):**
- base `https://platform.higgsfield.ai`, auth заголовок `Authorization: Key {KEY}:{SECRET}` (SDK `@higgsfield/client` делает сам).
- `POST /{model_id}` тело `{prompt, image_url}` → `{request_id}` → SDK поллит `/requests/{id}/status` → `images[0].url`.
- Edit-модель `reve/edit` (нужны prompt+image_url). Также есть `higgsfield-ai/soul/reference`.
- `render.js` использует SDK; тестом подтверждено, что доходит до API и возвращает результат.

⚠️ **Cloud-баланс отдельный** от подписки приложения/MCP. Пустой Cloud → `403 not_enough_credits` (тогда `render.js` откатывается на mock-картинку). Пополнить на cloud.higgsfield.ai.

Cost guard: 1 сохранённый геро-рендер на игрока; повтор того же стиля переиспользуется. Промпты стилей — `STYLE_PROMPTS` в `render.js`.

## Безопасность

- `auth.js` валидирует Telegram `initData` по HMAC-SHA256 (официальная схема) — клиента нельзя подделать.
- Сервер кэпает `kp` ≤ 150 000 (анти-чит на скидку).
- TODO для прода: серверная валидация игровых переходов (сейчас доверяем клиенту по монетам/уюту), rate-limit, HTTPS-обязательно, вынести секреты в vault.
