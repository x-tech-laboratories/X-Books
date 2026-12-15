import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import { bind_methods, open_store, sync_engine } from "../src/shared/store.ts";
import { seed_books } from "./books_sample.ts";

function open_device(): DatabaseSync {
  const database = new DatabaseSync(":memory:");
  open_store(database);
  return database;
}

// Sends one device's changes to another, as an exchange between two paired devices does.
function push(from: DatabaseSync, to: DatabaseSync): void {
  sync_engine.apply_changes(to, sync_engine.collect_changes_since(from, 0, "").changes);
}

const dune = "openlibrary:OL893415W";
const final_empire = "bookbrainz:797946a0-32b3-43fb-b58d-cd12343a9c07";

describe("sync between devices", () => {
  it("carries books, reads and collections, and a book both devices added stays one", () => {
    const phone = open_device();
    const desktop = open_device();
    const on_phone = bind_methods(() => phone, () => undefined);
    const on_desktop = bind_methods(() => desktop, () => undefined);

    seed_books(phone);
    seed_books(desktop);
    on_phone.set_book_status(dune, "read");
    on_desktop.set_book_rating(final_empire, 10);
    push(phone, desktop);
    push(desktop, phone);

    for (const store of [on_phone, on_desktop]) {
      const library = store.list_books();
      expect(library.books.map((book) => book.id).sort()).toEqual([final_empire, "isbn:9780553293357", dune]);
      expect(store.get_book(dune)!.status).toBe("read");
      expect(store.get_book(dune)!.reads.every((read) => read.finished_on !== "")).toBe(true);
      expect(store.get_book(final_empire)!.rating).toBe(10);
      expect(store.get_book(dune)!.collection_ids).toHaveLength(2);
    }
  });

  it("keeps the ids two devices gave one book from different catalogues", () => {
    const phone = open_device();
    const desktop = open_device();
    seed_books(phone);
    push(phone, desktop);

    phone.prepare(`UPDATE books_books SET other_ids = '{"shelfdb":"7"}' WHERE id = '${dune}'`).run();
    desktop.prepare(`UPDATE books_books SET other_ids = '{"storyshelf":"x1"}' WHERE id = '${dune}'`).run();
    push(phone, desktop);
    push(desktop, phone);

    for (const database of [phone, desktop]) {
      expect(bind_methods(() => database, () => undefined).get_book(dune)!.other_ids).toEqual({ shelfdb: "7", storyshelf: "x1" });
    }
  });
});
