import { Composer, InlineKeyboard } from "grammy";
import { CB, cb } from "../callbacks.js";
import { inviteLink, memberOf, type PrivateContext } from "../context.js";
import type { Store } from "../store.js";
import { HELP, T, label } from "../texts.js";

/** /start, /help, /new, /join, /rooms и выход из комнаты. */
export function roomsHandlers(store: Store) {
  const c = new Composer<PrivateContext>();

  async function joinAndGreet(ctx: PrivateContext, code: string) {
    const room = store.join(code, memberOf(ctx.from));
    if (!room) return ctx.reply(T.roomNotFoundByCode);
    await ctx.reply(T.joined(room.title, Object.keys(room.members).length));
  }

  c.command("start", async (ctx) => {
    const payload = ctx.match.trim();
    if (payload) return joinAndGreet(ctx, payload);
    await ctx.reply(HELP);
  });

  c.command("help", (ctx) => ctx.reply(HELP));

  c.command("new", async (ctx) => {
    const title = (ctx.match.trim() || T.defaultTitle).slice(0, 60);
    const room = store.createRoom(memberOf(ctx.from), title);
    await ctx.reply(T.created(room.title, room.code, inviteLink(ctx, room.code)));
  });

  c.command("join", async (ctx) => {
    const code = ctx.match.trim();
    if (!code) return ctx.reply(T.joinUsage);
    await joinAndGreet(ctx, code);
  });

  c.command("rooms", async (ctx) => {
    const rooms = store.roomsOf(ctx.from.id);
    if (rooms.length === 0) return ctx.reply(T.noRooms);
    for (const r of rooms) {
      const list = Object.values(r.members)
        .map((m) => `• ${label(m)}${m.id === r.ownerId ? T.ownerMark : ""}`)
        .join("\n");
      await ctx.reply(T.roomCard(r.title, r.code, inviteLink(ctx, r.code), list), {
        reply_markup: new InlineKeyboard().text(T.leaveButton, cb.leave(r.code)),
        link_preview_options: { is_disabled: true },
      });
    }
  });

  c.callbackQuery(CB.leave, async (ctx) => {
    await ctx.answerCallbackQuery();
    const ok = store.leave(ctx.match[1], ctx.from.id);
    await ctx.editMessageText(ok ? T.left : T.alreadyLeft);
  });

  return c;
}
