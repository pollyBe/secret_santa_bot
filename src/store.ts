import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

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

interface Data {
  rooms: Record<string, Room>;
  deliveries: Record<string, Delivery>;
}

// без похожих символов (0/O, 1/I/L)
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(len: number): string {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export class Store {
  private data: Data;

  constructor(private file: string) {
    this.data = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as Data)
      : { rooms: {}, deliveries: {} };
  }

  private save() {
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    renameSync(tmp, this.file);
  }

  createRoom(owner: Omit<Member, "joinedAt">, title: string): Room {
    let code: string;
    do code = randomCode(6);
    while (this.data.rooms[code]);
    const room: Room = {
      code,
      title,
      ownerId: owner.id,
      members: { [owner.id]: { ...owner, joinedAt: Date.now() } },
      createdAt: Date.now(),
    };
    this.data.rooms[code] = room;
    this.save();
    return room;
  }

  getRoom(code: string): Room | undefined {
    return this.data.rooms[code.trim().toUpperCase()];
  }

  /** Возвращает комнату или undefined, если кода нет. Повторный вход обновляет имя. */
  join(code: string, member: Omit<Member, "joinedAt">): Room | undefined {
    const room = this.getRoom(code);
    if (!room) return undefined;
    const prev = room.members[member.id];
    room.members[member.id] = { ...member, joinedAt: prev?.joinedAt ?? Date.now() };
    this.save();
    return room;
  }

  leave(code: string, userId: number): boolean {
    const room = this.getRoom(code);
    if (!room || !room.members[userId]) return false;
    delete room.members[userId];
    if (Object.keys(room.members).length === 0) delete this.data.rooms[room.code];
    this.save();
    return true;
  }

  roomsOf(userId: number): Room[] {
    return Object.values(this.data.rooms).filter((r) => r.members[userId]);
  }

  addDelivery(d: Omit<Delivery, "id" | "createdAt">): Delivery {
    const delivery: Delivery = { ...d, id: randomCode(10), createdAt: Date.now() };
    this.data.deliveries[delivery.id] = delivery;
    this.save();
    return delivery;
  }

  getDelivery(id: string): Delivery | undefined {
    return this.data.deliveries[id];
  }
}
