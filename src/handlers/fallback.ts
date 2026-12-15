import { Composer } from "grammy";
import { PENDING_TTL_MS, clearPending, isCommandLike, readPending, type PrivateContext } from "../context.js";
import { CONTENT } from "../deliver.js";
import { T } from "../texts.js";

/** Всё, что не разобрали остальные обработчики. Подключается последним. */
export const fallbackHandlers = new Composer<PrivateContext>();

fallbackHandlers.on(CONTENT, async (ctx) => {
  // Ожидание не сбрасываем: опечатка в команде не должна отменять отправку.
  if (isCommandLike(ctx.msg)) return ctx.reply(T.unknownCommand);
  const state = readPending(ctx.session);
  if (state?.kind === "expired") {
    clearPending(ctx);
    return ctx.reply(T.expired(state.was, PENDING_TTL_MS / 60_000));
  }
  await ctx.reply(T.pressSend);
});

fallbackHandlers.on("message", (ctx) => ctx.reply(T.unsupported));

// Кнопки из старых сообщений: убираем «часики» на кнопке.
fallbackHandlers.on("callback_query", (ctx) => ctx.answerCallbackQuery());
