import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SESSION_HINT_ATTRIBUTE,
  SESSION_HINT_SCRIPT,
  hasSessionHint,
  syncSessionHint,
} from "./session-hint";

function fakeDocument(cookie: string) {
  return {
    cookie,
    documentElement: { setAttribute: vi.fn(), removeAttribute: vi.fn() },
  };
}

describe("hasSessionHint", () => {
  it.each([
    ["signed_in=1", true],
    ["theme=dark; signed_in=1", true],
    ["signed_in=1;theme=dark", true],
    ["", false],
    ["signed_in=0", false],
    ["signed_in=10", false],
    ["xsigned_in=1", false],
  ])("%j -> %s", (cookie, expected) => {
    expect(hasSessionHint(cookie)).toBe(expected);
  });
});

describe("SESSION_HINT_SCRIPT (skrip inline di <head>)", () => {
  function run(cookie: string) {
    const doc = fakeDocument(cookie);
    new Function("document", SESSION_HINT_SCRIPT)(doc);
    return doc.documentElement.setAttribute;
  }

  it("menandai <html> bila cookie penanda ada", () => {
    expect(run("a=b; signed_in=1")).toHaveBeenCalledWith(SESSION_HINT_ATTRIBUTE, "in");
  });

  it("tidak menandai tamu", () => {
    expect(run("a=b; signed_in=10")).not.toHaveBeenCalled();
  });

  it("tidak melempar error bila document.cookie tidak bisa dibaca", () => {
    expect(() => new Function("document", SESSION_HINT_SCRIPT)({})).not.toThrow();
  });
});

describe("syncSessionHint", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("memasang atribut setelah login", () => {
    const doc = fakeDocument("signed_in=1");
    vi.stubGlobal("document", doc);
    syncSessionHint();
    expect(doc.documentElement.setAttribute).toHaveBeenCalledWith(SESSION_HINT_ATTRIBUTE, "in");
  });

  it("melepas atribut setelah logout", () => {
    const doc = fakeDocument("");
    vi.stubGlobal("document", doc);
    syncSessionHint();
    expect(doc.documentElement.removeAttribute).toHaveBeenCalledWith(SESSION_HINT_ATTRIBUTE);
  });
});
