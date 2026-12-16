// @vitest-environment jsdom
import "@x-tech-laboratories/x-app/web/react/test_stubs";
import { DatabaseSync } from "node:sqlite";

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Client } from "@x-tech-laboratories/x-app/electron/bridge";

import { bind_methods, open_store, type MediaMethods } from "../src/shared/store.ts";
import { set_page_api } from "../src/web/api.ts";
import { App } from "./books_pages.tsx";
import { forget_page_plugins } from "../src/web/plugins.tsx";
import { seed_books } from "./books_sample.ts";

// The page's calls answered by a real store on a throwaway database, as the desktop app would, which needs no sign-in.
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
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 10, 12, 0));
  window.localStorage.clear();
  window.location.hash = "";
});

afterEach(() => {
  cleanup();
  forget_page_plugins();
  vi.useRealTimers();
});

describe("sidebar", () => {
  it("opens on the library, lists Books' pages under it and History after, and marks the one shown", async () => {
    fake_page();
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "Books" })).toBeTruthy();
    const tree = screen.getByRole("tree", { name: "Main" });
    const sections = within(tree).getAllByRole("treeitem").filter((item) => item.getAttribute("aria-level") === "1");
    expect(sections.map((item) => item.querySelector(".tree-label")!.textContent)).toEqual(["Books", "History"]);
    const books = sections[0]!;
    expect(within(books).getAllByRole("treeitem").map((item) => item.textContent)).toEqual(["Library", "Upcoming", "Goals & stats"]);
    expect(within(books).getAllByRole("treeitem")[0]!.getAttribute("aria-selected")).toBe("true");

    go("#/books/upcoming");
    expect(await screen.findByRole("heading", { level: 1, name: "Upcoming" })).toBeTruthy();
    expect(within(books).getAllByRole("treeitem")[1]!.getAttribute("aria-selected")).toBe("true");

    go("#/history");
    expect(await screen.findByRole("heading", { level: 1, name: "History" })).toBeTruthy();
    expect(sections[1]!.getAttribute("aria-selected")).toBe("true");
  });
});

describe("search", () => {
  it("opens the results from the top bar and shows the library's matches", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    fake_page(seed_books);
    render(<App />);

    const box = await screen.findByLabelText("Search your books and the catalogues, or paste a link or ISBN");
    fireEvent.change(box, { target: { value: "dune" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(window.location.hash).toBe("#/books/search/dune");
    go("#/books/search/dune");

    expect(await screen.findByRole("heading", { level: 1, name: "Search" })).toBeTruthy();
    const mine = screen.getByRole("heading", { name: "In your library" }).closest("section")!;
    expect(await within(mine).findByRole("link", { name: "Dune" })).toBeTruthy();
    expect(within(mine).queryByRole("link", { name: "Foundation" })).toBeNull();
    expect(screen.getByRole("heading", { name: "From the catalogues" })).toBeTruthy();
    vi.unstubAllGlobals();
  });
});

describe("library table", () => {
  it("shows the books as table rows once Table is picked, and keeps the choice", async () => {
    fake_page(seed_books);
    render(<App />);
    go("#/books/library");

    fireEvent.click(await screen.findByRole("radio", { name: "Table" }));
    const table = await screen.findByRole("table", { name: "Books" });
    const row = within(table).getAllByRole("row").find((each) => each.textContent?.includes("The Final Empire"))!;
    expect(row.textContent).toContain("Brandon Sanderson");
    expect(within(row).getByRole("link", { name: "The Final Empire" }).getAttribute("href")).toBe("#/books/book/bookbrainz%3A797946a0-32b3-43fb-b58d-cd12343a9c07");
    expect(window.localStorage.getItem("x-books-books-layout")).toContain("table");
  });
});

describe("book page", () => {
  it("shows a book's status and changes it", async () => {
    const store = fake_page(seed_books);
    render(<App />);
    go("#/books/book/isbn%3A9780553293357");

    expect(await screen.findByRole("heading", { level: 1, name: "Foundation" })).toBeTruthy();
    const status = screen.getByRole("radiogroup", { name: "Status" });
    expect(within(status).getByRole("radio", { name: "Want to read" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(status).getByRole("radio", { name: "Paused" }));
    await waitFor(() => expect(store.get_book("isbn:9780553293357")!.status).toBe("paused"));
  });
});

describe("plugins in settings", () => {
  it("opens each plugin's own dialog, with its panel only while it is on", async () => {
    const store = fake_page();
    render(<App />);
    go("#/settings");

    fireEvent.click(await screen.findByRole("button", { name: "Open StoryGraph" }));
    const storygraph = screen.getByRole("dialog", { name: "StoryGraph" });
    expect(await within(storygraph).findByLabelText("StoryGraph export file")).toBeTruthy();

    cleanup();
    forget_page_plugins();
    store.set_setting("plugins", { "x-books.storygraph": { enabled: false } });
    render(<App />);
    go("#/settings");
    fireEvent.click(await screen.findByRole("button", { name: "Open StoryGraph" }));
    const off = screen.getByRole("dialog", { name: "StoryGraph" });
    expect(within(off).getByText("Turn StoryGraph on to use it.")).toBeTruthy();
    expect(within(off).queryByLabelText("StoryGraph export file")).toBeNull();
  });
});

describe("history page", () => {
  it("lists the latest changes and brings a removed book back", async () => {
    const store = fake_page(seed_books);
    store.remove_book("isbn:9780553293357");
    render(<App />);
    go("#/history");

    const row = (await screen.findAllByRole("row")).find((each) => each.textContent?.includes("Deleted"))!;
    expect(row.textContent).toContain("Foundation");
    fireEvent.click(within(row).getByRole("button", { name: "Bring back" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Bring back" }));
    await waitFor(() => expect(store.get_book("isbn:9780553293357")?.title).toBe("Foundation"));
  });
});
