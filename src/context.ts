import type { ChatTypeContext, Context, SessionFlavor } from "grammy";
import type { Message, User } from "grammy/types";
import type { NewMember } from "./store.js";

/** Чего бот ждёт от пользователя следующим сообщением. */
export type Pending =
  | { kind: "content"; roomCode: string; toId: number }
  | { kind: "reply"; deliveryId: string };

export interface SessionData {
  pending: Pending;
  /** Когда начат шаг, мс. */
  at: number;
}

/**
 * Сессия есть только пока бот чего-то ждёт; в остальное время она undefined
 * и файл сессии удалён. Поэтому `| undefined` указан явно.
 */
export type MyContext = Context & SessionFlavor<SessionData | undefined>;

/** Бот работает только в личных чатах: в группе выбор получателя был бы виден всем. */
export type PrivateContext = ChatTypeContext<MyContext, "private">;

/**
 * Сколько ждать сообщения после выбора получателя или нажатия «Ответить».
 * Без ограничения сессия, пережившая перезапуск, отправила бы подопечному
 * сообщение, написанное через несколько дней совсем по другому поводу.
 */
export const PENDING_TTL_MS = 15 * 60 * 1000;

export type PendingState = Pending | { kind: "expired"; was: Pending["kind"] } | undefined;

export function readPending(session: SessionData | undefined, now = Date.now()): PendingState {
  if (!session) return undefined;
  if (now - session.at > PENDING_TTL_MS) return { kind: "expired", was: session.pending.kind };
  return session.pending;
}

export function setPending(ctx: MyContext, pending: Pending) {
  ctx.session = { pending, at: Date.now() };
}

export function clearPending(ctx: MyContext) {
  ctx.session = undefined;
}

export const memberOf = (u: User): NewMember => ({
  id: u.id,
  name: [u.first_name, u.last_name].filter(Boolean).join(" "),
  username: u.username,
});

export const inviteLink = (ctx: Context, code: string) => `https://t.me/${ctx.me.username}?start=${code}`;

/** Неизвестная команда не должна уйти получателю как обычный текст. */
export const isCommandLike = (msg: Pick<Message, "text">) => msg.text?.startsWith("/") ?? false;
