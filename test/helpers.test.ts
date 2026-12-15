import { describe, expect, it } from "vitest";
import { CB, cb } from "../src/callbacks.js";
import { PENDING_TTL_MS, isCommandLike, readPending, type Pending } from "../src/context.js";
import { CAPTION_LIMIT, TEXT_LIMIT, overflow } from "../src/deliver.js";

describe("callback_data", () => {
  const code = "ABCDEF";
  const maxId = Number.MAX_SAFE_INTEGER;
  const deliveryId = "ABCDEFGHJK";
  const cases: [string, RegExp | string, string[]][] = [
    [cb.room(code), CB.room, [code]],
    [cb.to(code, maxId), CB.to, [code, String(maxId)]],
    [cb.more(code, maxId), CB.more, [code, String(maxId)]],
    [cb.reply(deliveryId), CB.reply, [deliveryId]],
    [cb.leave(code), CB.leave, [code]],
    [cb.cancel, CB.cancel, []],
  ];

  it.each(cases)("%s не длиннее 64 байт и разбирается обратно", (data, pattern, groups) => {
    expect(Buffer.byteLength(data, "utf8")).toBeLessThanOrEqual(64);
    if (typeof pattern === "string") return expect(data).toBe(pattern);
    expect(data.match(pattern)?.slice(1)).toEqual(groups);
  });
});

describe("readPending", () => {
  const pending: Pending = { kind: "content", roomCode: "ABCDEF", toId: 2 };

  it("нет сессии — нет ожидания", () => {
    expect(readPending(undefined)).toBeUndefined();
  });

  it("действует ровно TTL", () => {
    expect(readPending({ pending, at: 0 }, PENDING_TTL_MS)).toEqual(pending);
  });

  it("истекает после TTL и помнит, что ждали", () => {
    expect(readPending({ pending, at: 0 }, PENDING_TTL_MS + 1)).toEqual({ kind: "expired", was: "content" });
    expect(readPending({ pending: { kind: "reply", deliveryId: "X" }, at: 0 }, PENDING_TTL_MS + 1)).toEqual({
      kind: "expired",
      was: "reply",
    });
  });
});

describe("isCommandLike", () => {
  it.each([
    ["/foo", true],
    ["/start@bot", true],
    ["привет /foo", false],
    ["", false],
    [undefined, false],
  ])("%j → %s", (text, expected) => {
    expect(isCommandLike({ text })).toBe(expected);
  });
});

describe("overflow", () => {
  const header = "H".repeat(10);

  it("текст: учитывает заголовок и разделитель", () => {
    expect(overflow(header, { text: "x".repeat(TEXT_LIMIT - 12) })).toBe(0);
    expect(overflow(header, { text: "x".repeat(TEXT_LIMIT - 11) })).toBe(1);
  });

  it("подпись: лимит 1024", () => {
    expect(overflow(header, { caption: "x".repeat(CAPTION_LIMIT - 12) })).toBe(0);
    expect(overflow(header, { caption: "x".repeat(CAPTION_LIMIT) })).toBe(12);
  });

  it("медиа без подписи — только заголовок", () => {
    expect(overflow(header, {})).toBe(0);
  });

  it("длина считается в UTF-16, как в Telegram", () => {
    // «🎅» — 2 единицы UTF-16; заголовок «H» и «\n\n» — ещё 3
    expect(overflow("H", { text: "🎅".repeat(2046) + "x" })).toBe(0);
    expect(overflow("H", { text: "🎅".repeat(2047) })).toBe(1);
  });
});
