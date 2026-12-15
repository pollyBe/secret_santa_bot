import { Composer, InlineKeyboard } from "grammy";
import { CB, cb } from "../callbacks.js";
import { clearPending, isCommandLike, readPending, setPending, type PrivateContext } from "../context.js";
import { CONTENT, deliver, isBlocked, overflow } from "../deliver.js";
import type { Store } from "../store.js";
import { T, label } from "../texts.js";

/** Анонимный ответ подопечного своему Санте. */
export function replyHandlers(store: Store) {
  const c = new Composer<PrivateContext>();

  c.callbackQuery(CB.reply, async (ctx) => {
    await ctx.answerCallbackQuery();
    const d = store.getDelivery(ctx.match[1]);
    // Отвечать можно только на доставку, адресованную тебе.
    if (!d || d.toId !== ctx.from.id) return ctx.reply(T.deliveryUnavailable);
    setPending(ctx, { kind: "reply", deliveryId: d.id });
    await ctx.reply(T.askReply);
  });

  c.on(CONTENT)
    .filter((ctx) => !isCommandLike(ctx.msg))
    .use(async (ctx, next) => {
      const state = readPending(ctx.session);
      if (state?.kind !== "reply") return next();

      const d = store.getDelivery(state.deliveryId);
      if (!d || d.toId !== ctx.from.id) {
        clearPending(ctx);
        return ctx.reply(T.deliveryUnavailable);
      }

      const ward = store.getRoom(d.roomCode)?.members[d.toId];
      const header = T.wardHeader(ward ? label(ward) : T.wardFallback);
      const over = overflow(header, ctx.msg);
      if (over > 0) return ctx.reply(T.tooLong(over));

      try {
        await deliver(
          ctx.api,
          ctx.msg,
          d.fromId,
          header,
          new InlineKeyboard().text(T.moreButton, cb.more(d.roomCode, d.toId)),
        );
      } catch (e) {
        if (isBlocked(e)) {
          clearPending(ctx);
          return ctx.reply(T.santaBlocked);
        }
        console.error("Не удалось доставить ответ Санте:", e);
        return ctx.reply(T.deliveryFailed);
      }
      clearPending(ctx);
      await ctx.reply(T.replySent);
    });

  return c;
}
