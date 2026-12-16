import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import { bind_methods, open_store, sync_engine } from "../src/shared/store.ts";
import { seed_books } from "./books_sample.ts";

const dune = "openlibrary:OL893415W";

function open_methods() {
  const database = new DatabaseSync(":memory:");
  open_store(database);
  return { database, store: bind_methods(() => database, () => undefined) };
}

describe("history", () => {
  it("keeps a version of a book for every change, its reads included, and brings a removed one back whole", () => {
    const { database, store } = open_methods();
    seed_books(database);
    store.set_book_status(dune, "read");

    const versions = store.list_item_history("book", dune);
    expect(versions.map((version) => version.change)).toEqual(["edited", "created"]);
    expect(versions[0]).toMatchObject({ kind: "book", kind_label: "Book", item_name: "Dune", summary: "read, 1 read", origin: "here" });

    store.remove_book(dune);
    expect(store.get_book(dune)).toBeNull();
    const removed = store.list_recent_changes(10).find((change) => change.item_id === dune)!;
    expect(removed.change).toBe("deleted");

    store.restore_item_version("book", removed.id);
    const back = store.get_book(dune)!;
    expect(back.status).toBe("read");
    expect(back.reads).toHaveLength(1);
    expect(back.collection_ids).toHaveLength(2);
    expect(store.list_item_history("book", dune)[0]!.change).toBe("restored");
  });

  it("syncs the versions, and records a change only on the device that made it", () => {
    const phone = open_methods();
    const desktop = open_methods();
    const club = phone.store.save_book_collection({ name: "Book club" });

    sync_engine.apply_changes(desktop.database, sync_engine.collect_changes_since(phone.database, 0, "").changes);
    expect(desktop.store.list_item_history("book_collection", club).map((version) => [version.change, version.origin])).toEqual([["created", "elsewhere"]]);

    desktop.store.save_book_collection({ name: "Classics" });
    expect(desktop.store.list_item_history("book_collection", club)).toHaveLength(1);
  });

  it("moves the days an older version kept under history.keep_days to the base's history_days, once", () => {
    const { database } = open_methods();
    database.prepare("INSERT INTO settings (key, value) VALUES ('history.keep_days', '30')").run();

    open_store(database);
    const store = bind_methods(() => database, () => undefined);

    expect(store.get_settings()).toMatchObject({ history_days: 30 });
    expect(database.prepare("SELECT 1 FROM settings WHERE key = 'history.keep_days'").get()).toBeUndefined();
  });
});
