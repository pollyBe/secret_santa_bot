import "dotenv/config"
import {Bot, Context, GrammyError, InlineKeyboard} from "grammy"
import type {User} from "grammy/types"
import {Store, type Room} from "./store.js"

const token = process.env.BOT_TOKEN
if (!token) throw new Error("Укажи BOT_TOKEN в .env")

const store = new Store(process.env.DATA_FILE ?? "data.json")
const bot = new Bot(token)

// ── состояние диалога (в памяти; после перезапуска просто начать заново) ──
type Pending =
  | {kind: "content"; roomCode: string; toId: number}
  | {kind: "reply"; deliveryId: string}
const pending = new Map<number, Pending>()

// ── helpers ──
const memberOf = (u: User) => ({
  id: u.id,
  name: [u.first_name, u.last_name].filter(Boolean).join(" "),
  username: u.username,
})

const label = (m: {name: string; username?: string}) =>
  m.username ? `${m.name} (@${m.username})` : m.name

const inviteLink = (code: string) => `https://t.me/${bot.botInfo.username}?start=${code}`

const HELP = [
  "🎅 Бот для Тайного Санты: передаёт QR-коды и сообщения подопечным анонимно.",
  "",
  "/new <название> — создать комнату и получить ссылку-приглашение",
  "/join <код> — войти в комнату по коду",
  "/send — отправить QR-код подопечному",
  "/rooms — мои комнаты, участники, выход",
  "/cancel — отменить текущее действие",
  "",
  "Подопечный увидит только, что сообщение от Тайного Санты, и сможет ответить. Санта при этом остаётся скрытым.",
].join("\n")

async function joinAndGreet(ctx: Context, code: string) {
  const room = store.join(code, memberOf(ctx.from!))
  if (!room) return ctx.reply("Комната с таким кодом не найдена 🤔")
  const n = Object.keys(room.members).length
  await ctx.reply(
    `Ты в комнате «${room.title}» 🎄\nУчастников: ${n}\n\nКогда узнаешь своего подопечного — жми /send.`,
  )
}

async function askRecipient(ctx: Context, room: Room) {
  const me = ctx.from!.id
  const others = Object.values(room.members).filter((m) => m.id !== me)
  if (others.length === 0) {
    return ctx.reply(
      `В комнате «${room.title}» пока никого кроме тебя.\nПозови остальных: ${inviteLink(room.code)}`,
    )
  }
  const kb = new InlineKeyboard()
  others
    .sort((a, b) => a.name.localeCompare(b.name, "ru"))
    .forEach((m) => kb.text(label(m), `to:${room.code}:${m.id}`).row())
  kb.text("✖️ Отмена", "cancel")
  await ctx.reply(`«${room.title}»: кому отправляем?`, {reply_markup: kb})
}

// ── команды ──
bot.command("start", async (ctx) => {
  const payload = ctx.match.trim()
  if (payload) return joinAndGreet(ctx, payload)
  await ctx.reply(HELP)
})

bot.command("help", (ctx) => ctx.reply(HELP))

bot.command("new", async (ctx) => {
  const title = ctx.match.trim() || "Тайный Санта"
  const room = store.createRoom(memberOf(ctx.from!), title.slice(0, 60))
  await ctx.reply(
    [
      `Комната «${room.title}» создана 🎁`,
      `Код: ${room.code}`,
      "",
      "Перешли участникам ссылку — по ней они сразу попадут в комнату:",
      inviteLink(room.code),
    ].join("\n"),
  )
})

bot.command("join", async (ctx) => {
  const code = ctx.match.trim()
  if (!code) return ctx.reply("Напиши код после команды: /join ABC123")
  await joinAndGreet(ctx, code)
})

bot.command("send", async (ctx) => {
  pending.delete(ctx.from!.id)
  const rooms = store.roomsOf(ctx.from!.id)
  if (rooms.length === 0) return ctx.reply("Ты пока не в комнате. Создай /new или войди по ссылке.")
  if (rooms.length === 1) return askRecipient(ctx, rooms[0])
  const kb = new InlineKeyboard()
  rooms.forEach((r) => kb.text(r.title, `room:${r.code}`).row())
  await ctx.reply("Выбери комнату:", {reply_markup: kb})
})

bot.command("rooms", async (ctx) => {
  const rooms = store.roomsOf(ctx.from!.id)
  if (rooms.length === 0) return ctx.reply("Ты пока не в комнате.")
  for (const r of rooms) {
    const list = Object.values(r.members)
      .map((m) => `• ${label(m)}${m.id === r.ownerId ? " 👑" : ""}`)
      .join("\n")
    await ctx.reply(`«${r.title}» — код ${r.code}\n${inviteLink(r.code)}\n\n${list}`, {
      reply_markup: new InlineKeyboard().text("🚪 Выйти из комнаты", `leave:${r.code}`),
      link_preview_options: {is_disabled: true},
    })
  }
})

bot.command("cancel", async (ctx) => {
  pending.delete(ctx.from!.id)
  await ctx.reply("Отменено.")
})

// ── кнопки ──
bot.callbackQuery(/^room:(\w+)$/, async (ctx) => {
  await ctx.answerCallbackQuery()
  const room = store.getRoom(ctx.match[1])
  if (!room?.members[ctx.from.id]) return ctx.reply("Комната не найдена.")
  await askRecipient(ctx, room)
})

bot.callbackQuery(/^to:(\w+):(\d+)$/, async (ctx) => {
  await ctx.answerCallbackQuery()
  const room = store.getRoom(ctx.match[1])
  const toId = Number(ctx.match[2])
  const target = room?.members[toId]
  if (!room || !room.members[ctx.from.id] || !target) return ctx.reply("Участник не найден.")
  pending.set(ctx.from.id, {kind: "content", roomCode: room.code, toId})
  await ctx.editMessageText(
    `Получатель: ${label(target)}\n\nПришли QR-код картинкой или файлом (можно с подписью) либо текстом.\n⚠️ Не подписывайся и проверь имя файла: оно видно получателю.\n/cancel — отмена.`,
  )
})

bot.callbackQuery(/^reply:(\w+)$/, async (ctx) => {
  await ctx.answerCallbackQuery()
  const d = store.getDelivery(ctx.match[1])
  if (!d || d.toId !== ctx.from.id) return ctx.reply("Это сообщение уже недоступно.")
  pending.set(ctx.from.id, {kind: "reply", deliveryId: d.id})
  await ctx.reply("Напиши ответ Санте (текст, фото или файл). /cancel — отмена.")
})

bot.callbackQuery(/^leave:(\w+)$/, async (ctx) => {
  await ctx.answerCallbackQuery()
  const ok = store.leave(ctx.match[1], ctx.from.id)
  await ctx.editMessageText(ok ? "Ты вышел(-ла) из комнаты." : "Ты уже не в этой комнате.")
})

bot.callbackQuery("cancel", async (ctx) => {
  await ctx.answerCallbackQuery()
  pending.delete(ctx.from.id)
  await ctx.editMessageText("Отменено.")
})

// ── пересылка контента ──
/**
 * Копирует сообщение пользователя в другой чат без указания автора.
 * copyMessage, в отличие от forward, не добавляет «Переслано от …».
 */
async function deliver(ctx: Context, toChatId: number, header: string, kb?: InlineKeyboard) {
  const msg = ctx.msg!
  if (msg.text) {
    return bot.api.sendMessage(toChatId, `${header}\n\n${msg.text}`, {reply_markup: kb})
  }
  const caption = msg.caption ? `${header}\n\n${msg.caption}` : header
  return bot.api.copyMessage(toChatId, msg.chat.id, msg.message_id, {
    caption: caption.slice(0, 1024),
    reply_markup: kb,
  })
}

bot.on(["message:text", "message:photo", "message:document"], async (ctx) => {
  const state = pending.get(ctx.from.id)
  if (!state) return ctx.reply("Чтобы отправить QR-код подопечному, нажми /send.")

  try {
    if (state.kind === "content") {
      const room = store.getRoom(state.roomCode)
      if (!room?.members[state.toId]) {
        pending.delete(ctx.from.id)
        return ctx.reply("Получатель вышел из комнаты.")
      }
      const d = store.addDelivery({roomCode: room.code, fromId: ctx.from.id, toId: state.toId})
      await deliver(
        ctx,
        state.toId,
        `🎅 Тебе сообщение от Тайного Санты («${room.title}»)`,
        new InlineKeyboard().text("💌 Ответить Санте", `reply:${d.id}`),
      )
      pending.delete(ctx.from.id)
      await ctx.reply(`Отправлено анонимно ✅ Получатель: ${label(room.members[state.toId])}`)
    } else {
      const d = store.getDelivery(state.deliveryId)
      if (!d) {
        pending.delete(ctx.from.id)
        return ctx.reply("Это сообщение уже недоступно.")
      }
      const room = store.getRoom(d.roomCode)
      const who = room?.members[d.toId] ? label(room.members[d.toId]) : "подопечный"
      await deliver(
        ctx,
        d.fromId,
        `💌 Ответ от твоего подопечного — ${who}`,
        new InlineKeyboard().text("✉️ Написать ещё", `to:${d.roomCode}:${d.toId}`),
      )
      pending.delete(ctx.from.id)
      await ctx.reply("Ответ передан Санте ✅")
    }
  } catch (e) {
    if (e instanceof GrammyError && e.error_code === 403) {
      return ctx.reply(
        "Не получилось доставить: получатель остановил бота. Попроси его снова нажать /start.",
      )
    }
    throw e
  }
})

bot.on("message", (ctx) => ctx.reply("Пришли QR-код картинкой, файлом или текстом."))

bot.catch((err) => console.error("Ошибка бота:", err.error))

await bot.api.setMyCommands([
  {command: "send", description: "Отправить QR-код подопечному"},
  {command: "new", description: "Создать комнату"},
  {command: "join", description: "Войти по коду"},
  {command: "rooms", description: "Мои комнаты"},
  {command: "cancel", description: "Отменить"},
  {command: "help", description: "Как это работает"},
])

bot.start({onStart: (me) => console.log(`@${me.username} запущен`)})
