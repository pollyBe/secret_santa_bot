import { GrammyError, type Api, type FilterQuery, type InlineKeyboard } from "grammy";
import type { Message } from "grammy/types";

/** Что можно передать получателю: текст, фото или файл. */
export const CONTENT = ["message:text", "message:photo", "message:document"] satisfies FilterQuery[];

export const TEXT_LIMIT = 4096;
export const CAPTION_LIMIT = 1024;

type Content = Pick<Message, "text" | "caption">;

const withHeader = (header: string, body?: string) => (body ? `${header}\n\n${body}` : header);

/**
 * На сколько символов сообщение с заголовком бота превышает лимит Telegram
 * (0 — помещается). Telegram считает длину в UTF-16, как и String.length.
 */
export function overflow(header: string, msg: Content): number {
  const [len, limit] =
    msg.text !== undefined
      ? [withHeader(header, msg.text).length, TEXT_LIMIT]
      : [withHeader(header, msg.caption).length, CAPTION_LIMIT];
  return Math.max(0, len - limit);
}

/**
 * Передаёт сообщение пользователя в другой чат от имени бота.
 * Только sendMessage и copyMessage: в отличие от forwardMessage, они не
 * добавляют «Переслано от …» и не раскрывают автора.
 * Перед вызовом проверь длину через overflow().
 */
export async function deliver(
  api: Api,
  msg: Message,
  toChatId: number,
  header: string,
  kb: InlineKeyboard,
): Promise<void> {
  if (msg.text !== undefined) {
    await api.sendMessage(toChatId, withHeader(header, msg.text), { reply_markup: kb });
  } else {
    await api.copyMessage(toChatId, msg.chat.id, msg.message_id, {
      caption: withHeader(header, msg.caption),
      reply_markup: kb,
    });
  }
}

/** 403: получатель остановил или заблокировал бота. */
export const isBlocked = (e: unknown) => e instanceof GrammyError && e.error_code === 403;
