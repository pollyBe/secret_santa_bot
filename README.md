# Secret Santa QR Bot

Telegram-бот для Тайного Санты без жеребьёвки. Санта выбирает подопечного
из участников комнаты и присылает QR-код, а бот передаёт его от своего имени.

## Запуск
1. Создай бота у @BotFather и получи токен
2. `cp .env.example .env` и вставь токен
3. `npm install`
4. `npm run dev` для разработки, `npm run build && npm start` для прода

## Команды
/new <название>, /join <код>, /send, /rooms, /cancel, /help

План доработки для Claude Code лежит в PLAN.md.
