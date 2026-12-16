// @vitest-environment jsdom
import "@x-tech-laboratories/x-app/web/react/test_stubs";
import { DatabaseSync } from "node:sqlite";

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Client } from "@x-tech-laboratories/x-app/electron/bridge";

import { bind_methods, open_store, type MediaMethods } from "../src/shared/store.ts";
import { set_page_api } from "../src/web/api.ts";
import { App } from "./books_pages.tsx";
import { forget_page_plugins } from "../src/web/plugins.tsx";
import { seed_books } from "./books_sample.ts";

// The page's calls answered by a real store on a throwaway database, as the desktop app would.
function fake_page(seed: (database: DatabaseSync) => void = () => undefined): MediaMethods {
  const database = new DatabaseSync(":memory:");
  open_store(database);
  seed(database);
  const methods = bind_methods(() => database, () => undefined);
  const calls = Object.fromEntries(Object.entries(methods).map(([name, call]) => [name, async (...args: unknown[]) => (call as (...args: unknown[]) => unknown)(...args)]));
  set_page_api({ host: "desktop", calls: calls as unknown as Client<MediaMethods>, device: null, backups: null, file_src: async () => "", on_change: () => () => undefined });
  return methods;
}

function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

beforeEach(() => {
  // No catalogue answers; the pages work from what is tracked.
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
  window.localStorage.clear();
  window.location.hash = "";
});

afterEach(() => {
  cleanup();
  forget_page_plugins();
  vi.unstubAllGlobals();
});

describe("notes box", () => {
  it("shows a book's own notes on its page", async () => {
    const store = fake_page(seed_books);
    store.set_book_notes("openlibrary:OL893415W", "Reread the appendices");
    render(<App />);

    go("#/books/book/openlibrary%3AOL893415W");
    expect((await screen.findByText("Reread the appendices")).closest("[role=textbox]")!.getAttribute("aria-label")).toBe("Notes");
  });
});
