// @vitest-environment jsdom
import "@x-tech-laboratories/x-app/web/react/test_stubs";
import { DatabaseSync } from "node:sqlite";

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Client } from "@x-tech-laboratories/x-app/electron/bridge";
import { is_conflict, type MergeField } from "@x-tech-laboratories/x-app/web/react/merge_grid";

import { bind_methods, open_store, type MediaMethods } from "../src/shared/store.ts";
import { set_page_api } from "../src/web/api.ts";
import { App } from "./books_pages.tsx";
import { combine_lists, fill_empty_choices, type MergeColumn } from "../src/web/merging.tsx";
import { forget_page_plugins } from "../src/web/plugins.tsx";

// ── Page ─────────────────────────────────────────────────────────────────────

// The page's calls answered by a real store on a throwaway database, with the database at hand to make duplicates.
function fake_page() {
  const database = new DatabaseSync(":memory:");
  open_store(database);
  const methods = bind_methods(() => database, () => undefined);
  const calls = Object.fromEntries(Object.entries(methods).map(([name, call]) => [name, async (...args: unknown[]) => (call as (...args: unknown[]) => unknown)(...args)]));
  set_page_api({ host: "desktop", calls: calls as unknown as Client<MediaMethods>, device: null, backups: null, file_src: async () => "", on_change: () => () => undefined });
  return { methods, database };
}

function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

beforeEach(() => {
  // No catalogue answers, so the window works from the tracked copies alone.
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
  window.localStorage.clear();
  window.location.hash = "";
});

afterEach(() => {
  cleanup();
  forget_page_plugins();
  vi.unstubAllGlobals();
});

// ── Picking ──────────────────────────────────────────────────────────────────

describe("picking values", () => {
  it("joins lists once whatever their case", () => {
    expect(combine_lists(["Fantasy, Epic", "epic, Adventure", ""])).toBe("Fantasy, Epic, Adventure");
  });

  it("takes a field the preferred column leaves empty from the first column that has it, unless picked", () => {
    const columns: MergeColumn[] = [
      { key: "a", label: "A", tracked: true, values: { isbn: "", title: "Dune" } },
      { key: "b", label: "B", tracked: true, values: { isbn: "9780441172719", title: "Dune (Deluxe)" } },
    ];
    const fields: MergeField<MergeColumn>[] = [
      { id: "isbn", label: "ISBN", value: (column) => column.values.isbn },
      { id: "title", label: "Title", value: (column) => column.values.title },
    ];
    expect(fields.every((field) => is_conflict(field, columns))).toBe(true);

    expect(fill_empty_choices(fields, columns, "a", {}, true)).toEqual({ isbn: { kind: "value", from: "b" } });
    expect(fill_empty_choices(fields, columns, "a", { isbn: { kind: "value", from: "a" } }, true)).toEqual({ isbn: { kind: "value", from: "a" } });
  });

  it("joins lists by default only when asked to", () => {
    const columns: MergeColumn[] = [
      { key: "a", label: "A", tracked: true, values: { genres: "Science Fiction" } },
      { key: "b", label: "B", tracked: false, values: { genres: "science fiction novel" } },
    ];
    const fields: MergeField<MergeColumn>[] = [{ id: "genres", label: "Genres", value: (column) => column.values.genres, combine: combine_lists }];

    expect(fill_empty_choices(fields, columns, "a", {}, true)).toEqual({});
    expect(fill_empty_choices(fields, columns, "a", {}, false)).toEqual({ genres: { kind: "value", from: "a" } });
  });
});

// ── Window ───────────────────────────────────────────────────────────────────

describe("merge window", () => {
  it("merges an ISBN copy of a book into the one open, taking what the open one lacks", async () => {
    const { methods, database } = fake_page();
    database.prepare("INSERT INTO books_books (id, openlibrary_id, title, authors, status) VALUES ('openlibrary:OL893415W', 'OL893415W', 'Dune', 'Frank Herbert', 'read')").run();
    database.prepare("INSERT INTO books_books (id, isbn, title, authors, pages, status, review) VALUES ('isbn:9780441172719', '9780441172719', 'Dune', 'Frank Herbert', 412, 'want_to_read', 'Spice must flow')").run();
    const mine = methods.get_book("openlibrary:OL893415W")!;
    render(<App />);
    go(`#/books/book/${encodeURIComponent(mine.id)}`);

    fireEvent.click(await screen.findByRole("button", { name: "Merge…" }));
    const copies = (await screen.findByRole("heading", { name: "Other tracked copies" })).closest("section")!;
    fireEvent.click(within(copies).getByRole("button", { name: "Add to merge" }));

    const yours = await screen.findByRole("table", { name: "Your tracking of the book" });
    expect(within(yours).getByRole("button", { name: "Spice must flow", pressed: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Merge" }));

    await waitFor(() => expect(methods.list_books().books).toHaveLength(1));
    expect(methods.get_book(mine.id)).toMatchObject({ isbn: "9780441172719", pages: 412, review: "Spice must flow", status: "read" });
  });
});
