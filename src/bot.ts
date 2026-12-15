import "dotenv/config";
import { FileAdapter } from "@grammyjs/storage-file";
import { Bot, session } from "grammy";
import type { MyContext, PrivateContext, SessionData } from "./context.js";
import { fallbackHandlers } from "./handlers/fallback.js";
import { replyHandlers } from "./handlers/reply.js";
import { roomsHandlers } from "./handlers/rooms.js";
import { sendHandlers } from "./handlers/send.js";
import { JsonStore } from "./json-store.js";
import { COMMANDS } from "./texts.js";

const token = process.env.BOT_TOKEN;
if (!token) throw new Error("Укажи BOT_TOKEN в .env");

const store = new JsonStore(process.env.DATA_FILE ?? "data.json");
const bot = new Bot<MyContext>(token);

// Группы и каналы игнорируем: там выбор получателя увидели бы все.
const pm = bot.chatType("private");
pm.use(
  session<SessionData | undefined, PrivateContext>({
    getSessionKey: (ctx) => ctx.from?.id.toString(),
    storage: new FileAdapter<SessionData | undefined>({ dirName: process.env.SESSIONS_DIR ?? "sessions" }),
  }),
);
pm.use(roomsHandlers(store), sendHandlers(store), replyHandlers(store), fallbackHandlers);

bot.catch((err) => console.error("Ошибка бота:", err.error));

await bot.api.setMyCommands(COMMANDS, { scope: { type: "all_private_chats" } });

// bot.stop() дожидается обработки текущего обновления и подтверждает его Telegram.
const stop = () => void bot.stop();
process.once("SIGINT", stop);
process.once("SIGTERM", stop);

await bot.start({ onStart: (me) => console.log(`@${me.username} запущен`) });
console.log("Бот остановлен");
