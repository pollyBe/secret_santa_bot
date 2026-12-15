/** Все тексты, которые видит пользователь. */

export const label = (m: { name: string; username?: string }) =>
  m.username ? `${m.name} (@${m.username})` : m.name;

export const HELP = [
  "🎅 Бот для Тайного Санты: передаёт QR-коды и сообщения подопечным анонимно.",
  "",
  "/new <название> — создать комнату и получить ссылку-приглашение",
  "/join <код> — войти в комнату по коду",
  "/send — отправить QR-код подопечному",
  "/rooms — мои комнаты, участники, выход",
  "/cancel — отменить текущее действие",
  "",
  "Подопечный увидит только, что сообщение от Тайного Санты, и сможет ответить. Санта при этом остаётся скрытым.",
].join("\n");

export const COMMANDS = [
  { command: "send", description: "Отправить QR-код подопечному" },
  { command: "new", description: "Создать комнату" },
  { command: "join", description: "Войти по коду" },
  { command: "rooms", description: "Мои комнаты" },
  { command: "cancel", description: "Отменить" },
  { command: "help", description: "Как это работает" },
];

const REPLY_BUTTON = "💌 Ответить Санте";

export const T = {
  // комнаты
  roomNotFoundByCode: "Комната с таким кодом не найдена 🤔",
  joined: (title: string, count: number) =>
    `Ты в комнате «${title}» 🎄\nУчастников: ${count}\n\nКогда узнаешь своего подопечного — жми /send.`,
  defaultTitle: "Тайный Санта",
  created: (title: string, code: string, link: string) =>
    [
      `Комната «${title}» создана 🎁`,
      `Код: ${code}`,
      "",
      "Перешли участникам ссылку — по ней они сразу попадут в комнату:",
      link,
    ].join("\n"),
  joinUsage: "Напиши код после команды: /join ABC123",
  noRooms: "Ты пока не в комнате.",
  roomCard: (title: string, code: string, link: string, list: string) =>
    `«${title}» — код ${code}\n${link}\n\n${list}`,
  ownerMark: " 👑",
  leaveButton: "🚪 Выйти из комнаты",
  left: "Ты вышел(-ла) из комнаты.",
  alreadyLeft: "Ты уже не в этой комнате.",

  // отправка
  noRoomsForSend: "Ты пока не в комнате. Создай /new или войди по ссылке.",
  chooseRoom: "Выбери комнату:",
  aloneInRoom: (title: string, link: string) =>
    `В комнате «${title}» пока никого кроме тебя.\nПозови остальных: ${link}`,
  chooseRecipient: (title: string) => `«${title}»: кому отправляем?`,
  cancelButton: "✖️ Отмена",
  roomNotFound: "Комната не найдена.",
  memberNotFound: "Участник не найден.",
  askContent: (recipient: string) =>
    `Получатель: ${recipient}\n\nПришли QR-код картинкой или файлом (можно с подписью) либо текстом.\n⚠️ Не подписывайся и проверь имя файла: оно видно получателю.\n/cancel — отмена.`,
  santaHeader: (title: string) => `🎅 Тебе сообщение от Тайного Санты («${title}»)`,
  replyButton: REPLY_BUTTON,
  sent: (recipient: string) => `Отправлено анонимно ✅ Получатель: ${recipient}`,
  recipientGone: "Отправка невозможна: получатель или ты больше не в этой комнате.",
  recipientBlocked:
    "Не получилось доставить: получатель остановил бота. Когда получатель снова запустит бота, отправь ещё раз через /send.",

  // ответ Санте
  deliveryUnavailable: "Это сообщение уже недоступно.",
  askReply: "Напиши ответ Санте (текст, фото или файл). /cancel — отмена.",
  wardHeader: (who: string) => `💌 Ответ от твоего подопечного — ${who}`,
  wardFallback: "подопечный",
  moreButton: "✉️ Написать ещё",
  replySent: "Ответ передан Санте ✅",
  santaBlocked: "Не получилось доставить: Санта остановил бота. Попробуй ответить позже.",

  // общее
  cancelled: "Отменено.",
  tooLong: (over: number) =>
    `Слишком длинно: вместе с подписью бота не помещается в сообщение Telegram. Сократи на ${over} симв. и пришли заново.`,
  deliveryFailed: "Не получилось доставить из-за ошибки Telegram. Попробуй прислать ещё раз.",
  expired: (kind: "content" | "reply", minutes: number) =>
    kind === "content"
      ? `Прошло больше ${minutes} мин., отправка отменена. Начни заново: /send.`
      : `Прошло больше ${minutes} мин., ответ отменён. Нажми «${REPLY_BUTTON}» ещё раз.`,
  unknownCommand: "Не знаю такой команды. Список команд: /help",
  pressSend: "Чтобы отправить QR-код подопечному, нажми /send.",
  unsupported: "Пришли QR-код картинкой, файлом или текстом.",
};
