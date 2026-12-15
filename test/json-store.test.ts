import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JsonStore } from "../src/json-store.js";

const alice = { id: 1, name: "Алиса", username: "alice" };
const bob = { id: 2, name: "Боб" };
const carol = { id: 3, name: "Кэрол" };

let dir: string;
let file: string;
let store: JsonStore;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "santa-store-"));
  file = join(dir, "nested", "data.json");
  store = new JsonStore(file);
});

afterEach(() => {
  vi.useRealTimers();
  rmSync(dir, { recursive: true, force: true });
});

describe("createRoom", () => {
  it("создаёт комнату с владельцем-участником и кодом из 6 символов", () => {
    const room = store.createRoom(alice, "Офис");
    expect(room.code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(room.title).toBe("Офис");
    expect(room.ownerId).toBe(alice.id);
    expect(Object.keys(room.members)).toEqual([String(alice.id)]);
    expect(room.members[alice.id]).toMatchObject(alice);
  });

  it("выдаёт разные коды", () => {
    const codes = new Set(Array.from({ length: 50 }, () => store.createRoom(alice, "x").code));
    expect(codes.size).toBe(50);
  });

  it("сохраняет данные на диск (создавая папку)", () => {
    const room = store.createRoom(alice, "Офис");
    const reopened = new JsonStore(file);
    expect(reopened.getRoom(room.code)).toEqual(room);
    expect(JSON.parse(readFileSync(file, "utf8")).rooms[room.code].title).toBe("Офис");
  });
});

describe("getRoom", () => {
  it("находит комнату без учёта регистра и пробелов", () => {
    const room = store.createRoom(alice, "Офис");
    expect(store.getRoom(`  ${room.code.toLowerCase()} `)?.code).toBe(room.code);
  });

  it("возвращает undefined для неизвестного кода", () => {
    expect(store.getRoom("NOPE00")).toBeUndefined();
  });

  it("возвращает копию: её изменение не меняет хранилище", () => {
    const room = store.createRoom(alice, "Офис");
    const copy = store.getRoom(room.code)!;
    copy.title = "Взлом";
    delete copy.members[alice.id];
    expect(store.getRoom(room.code)?.title).toBe("Офис");
    expect(store.getRoom(room.code)?.members[alice.id]).toBeDefined();
  });
});

describe("join", () => {
  it("добавляет участника", () => {
    const { code } = store.createRoom(alice, "Офис");
    const room = store.join(code.toLowerCase(), bob);
    expect(Object.keys(room!.members).sort()).toEqual(["1", "2"]);
    expect(new JsonStore(file).getRoom(code)?.members[bob.id]).toMatchObject(bob);
  });

  it("возвращает undefined для неизвестного кода", () => {
    expect(store.join("NOPE00", bob)).toBeUndefined();
  });

  it("повторный вход не дублирует участника, обновляет имя и сохраняет дату входа", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000);
    const { code } = store.createRoom(alice, "Офис");
    store.join(code, bob);
    vi.setSystemTime(5_000);
    const room = store.join(code, { ...bob, name: "Роберт", username: "bob" })!;
    expect(Object.keys(room.members)).toHaveLength(2);
    expect(room.members[bob.id]).toEqual({ id: 2, name: "Роберт", username: "bob", joinedAt: 1_000 });
  });
});

describe("leave", () => {
  it("удаляет участника, комната остаётся", () => {
    const { code } = store.createRoom(alice, "Офис");
    store.join(code, bob);
    expect(store.leave(code, bob.id)).toBe(true);
    expect(store.getRoom(code)?.members[bob.id]).toBeUndefined();
    expect(store.getRoom(code)?.members[alice.id]).toBeDefined();
  });

  it("возвращает false, если пользователь не в комнате или комнаты нет", () => {
    const { code } = store.createRoom(alice, "Офис");
    expect(store.leave(code, bob.id)).toBe(false);
    expect(store.leave("NOPE00", alice.id)).toBe(false);
  });

  it("последний вышедший удаляет комнату вместе с её доставками", () => {
    const office = store.createRoom(alice, "Офис");
    const home = store.createRoom(alice, "Дом");
    store.join(office.code, bob);
    store.join(home.code, bob);
    const inOffice = store.addDelivery({ roomCode: office.code, fromId: alice.id, toId: bob.id });
    const inHome = store.addDelivery({ roomCode: home.code, fromId: alice.id, toId: bob.id });

    store.leave(office.code, alice.id);
    expect(store.getRoom(office.code)).toBeDefined();
    expect(store.getDelivery(inOffice.id)).toBeDefined();

    expect(store.leave(office.code, bob.id)).toBe(true);
    expect(store.getRoom(office.code)).toBeUndefined();
    expect(store.getDelivery(inOffice.id)).toBeUndefined();
    expect(store.getDelivery(inHome.id)).toBeDefined();

    const reopened = new JsonStore(file);
    expect(reopened.getRoom(office.code)).toBeUndefined();
    expect(reopened.getDelivery(inOffice.id)).toBeUndefined();
  });
});

describe("roomsOf", () => {
  it("возвращает только комнаты, где пользователь участник", () => {
    const a = store.createRoom(alice, "A");
    const b = store.createRoom(bob, "B");
    store.join(b.code, carol);
    store.createRoom(carol, "C");
    expect(store.roomsOf(alice.id).map((r) => r.code)).toEqual([a.code]);
    expect(store.roomsOf(bob.id).map((r) => r.code)).toEqual([b.code]);
    expect(store.roomsOf(carol.id).map((r) => r.title).sort()).toEqual(["B", "C"]);
    expect(store.roomsOf(999)).toEqual([]);
  });

  it("не возвращает комнату после выхода", () => {
    const { code } = store.createRoom(alice, "A");
    store.join(code, bob);
    store.leave(code, bob.id);
    expect(store.roomsOf(bob.id)).toEqual([]);
  });
});

describe("deliveries", () => {
  it("создаёт, находит и сохраняет доставку", () => {
    const { code } = store.createRoom(alice, "Офис");
    const d = store.addDelivery({ roomCode: code, fromId: alice.id, toId: bob.id });
    expect(d.id).toMatch(/^[A-HJKMNP-Z2-9]{10}$/);
    expect(d).toMatchObject({ roomCode: code, fromId: alice.id, toId: bob.id });
    expect(store.getDelivery(d.id)).toEqual(d);
    expect(new JsonStore(file).getDelivery(d.id)).toEqual(d);
  });

  it("возвращает undefined для неизвестного id", () => {
    expect(store.getDelivery("NOPE")).toBeUndefined();
  });

  it("удаляет доставку, повторное удаление безопасно", () => {
    const { code } = store.createRoom(alice, "Офис");
    const d = store.addDelivery({ roomCode: code, fromId: alice.id, toId: bob.id });
    store.removeDelivery(d.id);
    store.removeDelivery(d.id);
    expect(store.getDelivery(d.id)).toBeUndefined();
    expect(new JsonStore(file).getDelivery(d.id)).toBeUndefined();
  });
});
