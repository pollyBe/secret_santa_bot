import { Composer, GrammyError, InlineKeyboard } from "grammy";
import { CB, cb } from "../callbacks.js";
import {
  clearPending,
  inviteLink,
  isCommandLike,
  readPending,
  setPending,
  type PrivateContext,
} from "../context.js";
import { CONTENT, deliver, isBlocked, overflow } from "../deliver.js";
import type { Room, Store } from "../store.js";
import { T, label } from "../texts.js";

/** /send, /cancel, выбор комнаты и получателя, анонимная отправка. */
export function sendHandlers(store: Store) {
  const c = new Composer<PrivateContext>();

  async function askRecipient(ctx: PrivateContext, room: Room) {
    const me = ctx.from.id;
    const others = Object.values(room.members).filter((m) => m.id !== me);
    if (others.length === 0) {
      return ctx.reply(T.aloneInRoom(room.title, inviteLink(ctx, room.code)));
    }
    const kb = new InlineKeyboard();
    others
      .sort((a, b) => a.name.localeCompare(b.name, "ru"))
      .forEach((m) => kb.text(label(m), cb.to(room.code, m.id)).row());
    kb.text(T.cancelButton, cb.cancel);
    await ctx.reply(T.chooseRecipient(room.title), { reply_markup: kb });
  }

  /**
   * Запоминает получателя и просит прислать контент.
   * edit: заменить сообщение со списком получателей; иначе — новым сообщением,
   * чтобы не затереть ответ подопечного, под которым нажали «Написать ещё».
   */
  async function chooseRecipient(ctx: PrivateContext, code: string, toId: number, edit: boolean) {
    await ctx.answerCallbackQuery();
    const room = store.getRoom(code);
    const target = room?.members[toId];
    if (!room || !room.members[ctx.from.id] || !target) return ctx.reply(T.memberNotFound);
    setPending(ctx, { kind: "content", roomCode: room.code, toId });
    const text = T.askContent(label(target));
    await (edit ? ctx.editMessageText(text) : ctx.reply(text));
  }

  c.command("send", async (ctx) => {
    clearPending(ctx);
    const rooms = store.roomsOf(ctx.from.id);
    if (rooms.length === 0) return ctx.reply(T.noRoomsForSend);
    if (rooms.length === 1) return askRecipient(ctx, rooms[0]);
    const kb = new InlineKeyboard();
    rooms.forEach((r) => kb.text(r.title, cb.room(r.code)).row());
    await ctx.reply(T.chooseRoom, { reply_markup: kb });
  });

  c.command("cancel", async (ctx) => {
    clearPending(ctx);
    await ctx.reply(T.cancelled);
  });

  c.callbackQuery(CB.room, async (ctx) => {
    await ctx.answerCallbackQuery();
    const room = store.getRoom(ctx.match[1]);
    if (!room?.members[ctx.from.id]) return ctx.reply(T.roomNotFound);
    await askRecipient(ctx, room);
  });

  c.callbackQuery(CB.to, (ctx) => chooseRecipient(ctx, ctx.match[1], Number(ctx.match[2]), true));
  c.callbackQuery(CB.more, (ctx) => chooseRecipient(ctx, ctx.match[1], Number(ctx.match[2]), false));

  c.callbackQuery(CB.cancel, async (ctx) => {
    await ctx.answerCallbackQuery();
    clearPending(ctx);
    await ctx.editMessageText(T.cancelled);
  });

  // Команды сюда не попадают: их разбирает fallback, а ожидание сохраняется.
  c.on(CONTENT)
    .filter((ctx) => !isCommandLike(ctx.msg))
    .use(async (ctx, next) => {
      const state = readPending(ctx.session);
      if (state?.kind !== "content") return next();

      const me = ctx.from.id;
      const room = store.getRoom(state.roomCode);
      const target = room?.members[state.toId];
      if (!room || !room.members[me] || !target) {
        clearPending(ctx);
        return ctx.reply(T.recipientGone);
      }

      const header = T.santaHeader(room.title);
      const over = overflow(header, ctx.msg);
      if (over > 0) return ctx.reply(T.tooLong(over));

      const d = store.addDelivery({ roomCode: room.code, fromId: me, toId: target.id });
      try {
        await deliver(
          ctx.api,
          ctx.msg,
          target.id,
          header,
          new InlineKeyboard().text(T.replyButton, cb.reply(d.id)),
        );
      } catch (e) {
        // Telegram ответил ошибкой — сообщение точно не дошло, запись не нужна.
        // При сетевой ошибке оно могло дойти: оставляем, чтобы работала кнопка ответа.
        if (e instanceof GrammyError) store.removeDelivery(d.id);
        if (isBlocked(e)) {
          clearPending(ctx);
          return ctx.reply(T.recipientBlocked);
        }
        console.error("Не удалось доставить сообщение Санты:", e);
        return ctx.reply(T.deliveryFailed);
      }
      clearPending(ctx);
      await ctx.reply(T.sent(label(target)));
    });

  return c;
}
