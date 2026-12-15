# Secret Santa QR Bot

Telegram-бот для Тайного Санты без жеребьёвки. Санта выбирает подопечного
из участников комнаты и присылает QR-код, а бот передаёт его от своего имени.

## Запуск
1. Создай бота у @BotFather и получи токен
2. `cp .env.example .env` и вставь токен
3. `npm install`
4. `npm run dev` для разработки, `npm run build && npm start` для прода

Проверки: `npm run typecheck` и `npm test`.

## Команды
/new <название>, /join <код>, /send, /rooms, /cancel, /help

Бот работает только в личных сообщениях, в группах он молчит.

## Настройки (.env)
| Переменная | По умолчанию | Что это |
|---|---|---|
| `BOT_TOKEN` | — | токен от @BotFather, обязателен |
| `DATA_FILE` | `data.json` | комнаты и доставки |
| `SESSIONS_DIR` | `sessions` | незавершённые шаги диалога (выбран получатель, но ещё ничего не отправлено). Переживают перезапуск и сбрасываются через 15 минут |

## Устройство
- `src/bot.ts` — сборка и запуск
- `src/handlers/` — `rooms.ts` (комнаты), `send.ts` (отправка Санты),
  `reply.ts` (ответ подопечного), `fallback.ts` (всё остальное)
- `src/store.ts` — интерфейс хранилища, `src/json-store.ts` — реализация на JSON
- `src/texts.ts` — тексты, `src/callbacks.ts` — данные кнопок

## Деплой (Docker)
```sh
docker build -t secret-santa-bot .
docker run -d --name santa --restart unless-stopped \
  --env-file docker.env \
  -v santa-data:/data \
  secret-santa-bot
```
- `docker.env` содержит одну строку `BOT_TOKEN=...` (файл в `.gitignore`).
  Не передавай контейнеру обычный `.env`: его `DATA_FILE` и `SESSIONS_DIR`
  уведут данные из volume, и бот не сможет их записать.
- Все данные лежат в volume `santa-data` (`/data/data.json` и `/data/sessions`),
  поэтому пересоздание контейнера ничего не теряет. Резервная копия:
  `docker cp santa:/data ./backup`.
- Если вместо именованного volume монтируешь папку хоста (`-v ./data:/data`),
  сделай её доступной для записи пользователю с uid 1000: под ним работает бот.
- `docker stop` шлёт SIGTERM: бот дорабатывает текущее сообщение и
  останавливается. Запускай только один экземпляр на токен, иначе Telegram
  вернёт ошибку 409.

План доработки лежит в PLAN.md.
