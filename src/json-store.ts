import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { randomInt } from "node:crypto";
import type { Delivery, NewDelivery, NewMember, Room, Store } from "./store.js";

interface Data {
  rooms: Record<string, Room>;
  deliveries: Record<string, Delivery>;
}

// без похожих символов (0/O, 1/I/L)
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(len: number): string {
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

const normalize = (code: string) => code.trim().toUpperCase();

/** Хранилище в одном JSON-файле. Запись атомарная: через временный файл и rename. */
export class JsonStore implements Store {
  private data: Data;

  constructor(private readonly file: string) {
    if (existsSync(file)) {
      this.data = JSON.parse(readFileSync(file, "utf8")) as Data;
    } else {
      mkdirSync(dirname(file), { recursive: true });
      this.data = { rooms: {}, deliveries: {} };
    }
  }

  private save() {
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    renameSync(tmp, this.file);
  }

  createRoom(owner: NewMember, title: string): Room {
    let code: string;
    do code = randomCode(6);
    while (this.data.rooms[code]);
    const now = Date.now();
    const room: Room = {
      code,
      title,
      ownerId: owner.id,
      members: { [owner.id]: { ...owner, joinedAt: now } },
      createdAt: now,
    };
    this.data.rooms[code] = room;
    this.save();
    return structuredClone(room);
  }

  getRoom(code: string): Room | undefined {
    const room = this.data.rooms[normalize(code)];
    return room && structuredClone(room);
  }

  join(code: string, member: NewMember): Room | undefined {
    const room = this.data.rooms[normalize(code)];
    if (!room) return undefined;
    const prev = room.members[member.id];
    room.members[member.id] = { ...member, joinedAt: prev?.joinedAt ?? Date.now() };
    this.save();
    return structuredClone(room);
  }

  leave(code: string, userId: number): boolean {
    const room = this.data.rooms[normalize(code)];
    if (!room?.members[userId]) return false;
    delete room.members[userId];
    if (Object.keys(room.members).length === 0) {
      delete this.data.rooms[room.code];
      for (const d of Object.values(this.data.deliveries)) {
        if (d.roomCode === room.code) delete this.data.deliveries[d.id];
      }
    }
    this.save();
    return true;
  }

  roomsOf(userId: number): Room[] {
    return Object.values(this.data.rooms)
      .filter((r) => r.members[userId])
      .map((r) => structuredClone(r));
  }

  addDelivery(d: NewDelivery): Delivery {
    let id: string;
    do id = randomCode(10);
    while (this.data.deliveries[id]);
    const delivery: Delivery = { ...d, id, createdAt: Date.now() };
    this.data.deliveries[id] = delivery;
    this.save();
    return structuredClone(delivery);
  }

  getDelivery(id: string): Delivery | undefined {
    const d = this.data.deliveries[id];
    return d && structuredClone(d);
  }

  removeDelivery(id: string): void {
    if (!this.data.deliveries[id]) return;
    delete this.data.deliveries[id];
    this.save();
  }
}
