export interface Member {
  id: number;
  name: string;
  username?: string;
  joinedAt: number;
}

export interface Room {
  code: string;
  title: string;
  ownerId: number;
  /** Ключ — id пользователя в виде строки. */
  members: Record<string, Member>;
  createdAt: number;
}

/** Одна анонимная доставка: нужна, чтобы подопечный мог ответить Санте. */
export interface Delivery {
  id: string;
  roomCode: string;
  fromId: number;
  toId: number;
  createdAt: number;
}

export type NewMember = Omit<Member, "joinedAt">;
export type NewDelivery = Omit<Delivery, "id" | "createdAt">;

/**
 * Хранилище комнат и доставок.
 *
 * Методы синхронные: обе целевые реализации (JSON-файл и SQLite через
 * node:sqlite или better-sqlite3) работают синхронно.
 * Возвращаемые объекты — копии: их изменение не влияет на хранилище.
 */
export interface Store {
  createRoom(owner: NewMember, title: string): Room;
  /** Код можно передавать в любом регистре и с пробелами по краям. */
  getRoom(code: string): Room | undefined;
  /** undefined, если комнаты нет. Повторный вход обновляет имя, но не дату входа. */
  join(code: string, member: NewMember): Room | undefined;
  /** false, если комнаты нет или пользователь в ней не состоит. Последний вышедший удаляет комнату вместе с её доставками. */
  leave(code: string, userId: number): boolean;
  roomsOf(userId: number): Room[];
  addDelivery(d: NewDelivery): Delivery;
  getDelivery(id: string): Delivery | undefined;
  removeDelivery(id: string): void;
}
