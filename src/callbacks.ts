/**
 * callback_data для инлайн-кнопок. Telegram ограничивает её 64 байтами;
 * при кодах комнат из 6 символов и id до 2^53 самая длинная строка
 * (more:CODE:ID) занимает 28 байт — это проверяется в тестах.
 */
export const cb = {
  room: (code: string) => `room:${code}`,
  /** Выбор получателя из списка: список заменяется подсказкой. */
  to: (code: string, userId: number) => `to:${code}:${userId}`,
  /** «Написать ещё» под ответом подопечного: ответ остаётся, подсказка приходит новым сообщением. */
  more: (code: string, userId: number) => `more:${code}:${userId}`,
  reply: (deliveryId: string) => `reply:${deliveryId}`,
  leave: (code: string) => `leave:${code}`,
  cancel: "cancel",
} as const;

export const CB = {
  room: /^room:(\w+)$/,
  to: /^to:(\w+):(\d+)$/,
  more: /^more:(\w+):(\d+)$/,
  reply: /^reply:(\w+)$/,
  leave: /^leave:(\w+)$/,
  cancel: "cancel",
} as const;
