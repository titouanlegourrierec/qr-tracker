import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";

import { server } from "./msw.js";

// Node >= 25 defines an experimental globalThis.localStorage (undefined unless
// node runs with --localstorage-file), which shadows jsdom's Storage because
// Vitest only copies window keys that are absent from the global. Restore the
// real jsdom Storage objects (the environment exposes the JSDOM instance).
const dom = (globalThis as { jsdom?: { window: Window } }).jsdom;
if (dom !== undefined && typeof globalThis.localStorage === "undefined") {
  for (const key of ["localStorage", "sessionStorage"] as const) {
    Object.defineProperty(globalThis, key, {
      value: dom.window[key],
      configurable: true,
    });
  }
}

// jsdom 31 knows <dialog> but implements neither showModal() nor close(). This stand-in
// only toggles `open` and fires "close", enough for components to open and dismiss their
// dialogs in unit tests; focus trapping, Escape and the backdrop are covered by E2E.
const dialogProto = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
if (typeof dialogProto.showModal !== "function") {
  dialogProto.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  dialogProto.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}

// jsdom does not lay pages out, so it has no scrollIntoView() either.
if (!("scrollIntoView" in Element.prototype)) {
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    writable: true,
    value: () => undefined,
  });
}

beforeAll(() => {
  // msw 3 renamed onUnhandledRequest to onUnhandledFrame (it also covers WebSockets).
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  window.localStorage.clear();
});

afterAll(() => {
  server.close();
});
