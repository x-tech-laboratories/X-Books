import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import { cover_file_methods, to_base64 } from "../src/shared/cover_files.ts";
import { bind_methods, open_store } from "../src/shared/store.ts";
import { is_blank, meet_row, read_transfer, transfer_csv, transfer_file, type TransferTable } from "../src/shared/transfer.ts";

// ── Helpers ──────────────────────────────────────────────────────────────────

function store() {
  const database = new DatabaseSync(":memory:");
  open_store(database);
  return { database, methods: bind_methods(() => database, () => undefined) };
}

// ── Files ────────────────────────────────────────────────────────────────────

describe("transfer files", () => {
  const tables: TransferTable[] = [{ name: "things", required: true, columns: { id: "text", count: "number", rating: "nullable_number", done: "boolean" } }];

  it("writes a CSV file per table and reads each cell back as its column's type", () => {
    const files = transfer_csv(tables, { things: [{ id: "a, b", count: 3, rating: null, done: true, other: "left out" }] });
    expect(files).toEqual({ "things.csv": 'id,count,rating,done\r\n"a, b",3,,1\r\n' });
    expect(read_transfer("books", tables, { csv: { "export/Things.csv": files["things.csv"]! } })).toEqual({ things: [{ id: "a, b", count: 3, rating: null, done: true }] });
  });

  it("leaves out a column the file does not have, so it changes nothing", () => {
    expect(read_transfer("books", tables, { csv: { "things.csv": "id\r\nx\r\n" } })).toEqual({ things: [{ id: "x" }] });
  });

  it("refuses another kind's export, a missing table and a value of the wrong type", () => {
    const file = { app: "x-books", kind: "settings", version: 1, tables: { things: [] } };
    expect(() => read_transfer("books", tables, { json: file })).toThrow("That file is an export of settings, not of books.");
    expect(() => read_transfer("books", tables, { json: "{" })).toThrow("That file is not JSON.");
    expect(() => read_transfer("books", tables, { json: { tables: {} } })).toThrow("not an X-Books export");
    expect(() => read_transfer("books", tables, { json: { ...file, app: "x-games", kind: "books" } })).toThrow("not an X-Books export");
    expect(() => read_transfer("books", tables, { json: { ...file, kind: "books", tables: {} } })).toThrow("The file has no things.");
    expect(() => read_transfer("books", tables, { csv: {} })).toThrow("No things.csv among the files.");
    expect(() => read_transfer("books", tables, { json: { ...file, kind: "books", tables: { things: [{ count: "3" }] } } })).toThrow("things 1's count must be a number.");
    expect(() => read_transfer("books", tables, { csv: { "things.csv": "count\r\nlots\r\n" } })).toThrow("Row 2 of things.csv: count must be a number.");
  });

  it("writes X-Books exports and reads X-Media-Tracker's Books exports too, for the move out of it", () => {
    expect(transfer_file("books", tables, { things: [] })).toMatchObject({ app: "x-books", kind: "books" });
    const things = [{ id: "a", count: 1, rating: null, done: false }];
    expect(read_transfer("books", tables, { json: { app: "x-media-tracker", kind: "books", version: 1, tables: { things } } })).toEqual({ things });
    expect(read_transfer("books", tables, { json: { app: "x-books", kind: "books", version: 1, tables: { things } } })).toEqual({ things });
  });

  it("fills what the tracked item lacks and calls a different value of the user's own a conflict", () => {
    expect(is_blank("[]")).toBe(true);
    expect(meet_row({ notes: "", genres: "Drama", rating: 7 }, { notes: "Loved it", genres: "Crime", rating: 7 }, ["rating", "notes"])).toEqual({ fill: { notes: "Loved it" }, conflict: false });
    expect(meet_row({ rating: 7 }, { rating: 9 }, ["rating"])).toEqual({ fill: {}, conflict: true });
    expect(meet_row({ rating: 7 }, { rating: null }, ["rating"])).toEqual({ fill: {}, conflict: false });
  });
});

// ── Books ────────────────────────────────────────────────────────────────────

function seed_books(database: DatabaseSync): void {
  database.exec(`
    INSERT INTO books_books (id, isbn, title, authors, status, rating, owned, author_refs) VALUES
      ('isbn:9780441013593', '9780441013593', 'Dune', 'Frank Herbert', 'read', 8, 1, '[{"name":"Frank Herbert"}]'),
      ('title:emma/jane austen', '', 'Emma', 'Jane Austen', 'want_to_read', NULL, 0, '[]');
    INSERT INTO books_reads (id, book_id, started_on, finished_on, format, dnf) VALUES ('read-1', 'isbn:9780441013593', '2026-01-02', '2026-01-20', 'paperback', 0);
    INSERT INTO books_journal (id, book_id, written_on, page, text) VALUES ('note-1', 'isbn:9780441013593', '2026-01-05', 120, 'The spice must flow.');
    INSERT INTO books_collections (id, name) VALUES ('collection-1', 'Classics');
    INSERT INTO books_book_collections (book_id, collection_id) VALUES ('title:emma/jane austen', 'collection-1');
    INSERT INTO books_follows (id, kind, name, openlibrary_id, checked_at) VALUES ('author:openlibrary:OL1A', 'author', 'Frank Herbert', 'OL1A', '2026-01-01');
    INSERT INTO books_releases (id, follow_id, title, authors, release_date, openlibrary_id, found_at, seen, notified_at) VALUES ('OL9W', 'author:openlibrary:OL1A', 'The Road to Dune', 'Frank Herbert', '2026-03-01', 'OL9W', '2026-01-01', 1, '2026-01-01');
    INSERT INTO books_goals (year, target) VALUES ('2026', 24);
  `);
}

describe("Books files", () => {
  it("carries books, reads, journal, collections, follows with their releases, and goals into an empty library through CSV", () => {
    const from = store();
    seed_books(from.database);
    from.database.exec(`INSERT INTO books_books (id, title, authors, other_ids) VALUES ('shelfdb:7', 'Piranesi', 'Susanna Clarke', '{"shelfdb":"7"}')`);
    const to = store();

    expect(to.methods.import_books_file({ csv: from.methods.export_books_csv() })).toEqual({ added: 3, updated: 0, unchanged: 0, conflicts: [] });
    expect(to.methods.get_book("shelfdb:7")).toMatchObject({ other_ids: { shelfdb: "7" } });
    // Coming back, it is found by its id from ShelfDB and nothing changes.
    expect(to.methods.import_books_file({ csv: from.methods.export_books_csv() })).toMatchObject({ added: 0, unchanged: 3 });
    const dune = to.methods.get_book("isbn:9780441013593")!;
    expect(dune).toMatchObject({ owned: true, rating: 8, last_read: "2026-01-20", author_refs: [{ name: "Frank Herbert" }] });
    expect(dune.reads).toHaveLength(1);
    expect(to.methods.list_book_journal("isbn:9780441013593")).toEqual([expect.objectContaining({ page: 120, text: "The spice must flow." })]);
    // The follow keeps its first check and its release stays seen, so nothing already found comes back as new.
    expect(to.database.prepare("SELECT checked_at FROM books_follows").get()).toEqual({ checked_at: "2026-01-01" });
    expect(to.database.prepare("SELECT id, title, release_date, seen, notified_at FROM books_releases").all()).toEqual([{ id: "OL9W", title: "The Road to Dune", release_date: "2026-03-01", seen: 1, notified_at: "2026-01-01" }]);
    expect(to.database.prepare("SELECT target FROM books_goals WHERE year = '2026'").get()).toEqual({ target: 24 });
  });

  it("takes X-Media-Tracker's Books export whole, as the move out of it hands it over", () => {
    const from = store();
    seed_books(from.database);
    const file = { ...from.methods.export_books_json(), app: "x-media-tracker" };
    expect(from.methods.export_books_json().app).toBe("x-books");
    const to = store();

    expect(to.methods.import_books_file({ json: JSON.stringify(file) })).toEqual({ added: 2, updated: 0, unchanged: 0, conflicts: [] });
    expect(to.methods.get_book("isbn:9780441013593")!.reads).toHaveLength(1);
    expect(to.database.prepare("SELECT target FROM books_goals WHERE year = '2026'").get()).toEqual({ target: 24 });
  });

  it("adds no read or journal entry twice, and offers a different status to settle", () => {
    const { methods, database } = store();
    seed_books(database);
    const file = methods.export_books_json();
    file.tables.books![0] = { ...file.tables.books![0], status: "reading", progress: 0 };
    file.tables.reads!.push({ id: "read-2", book_id: "isbn:9780441013593", started_on: "2026-01-02", finished_on: "2026-01-20", format: "", dnf: 0 });

    const report = methods.import_books_file({ json: file });
    expect(report).toMatchObject({ added: 0, updated: 0, unchanged: 2 });
    expect(report.conflicts).toEqual([{ id: "isbn:9780441013593", name: "Dune", values: expect.objectContaining({ status: "reading", owned: true, author_refs: [{ name: "Frank Herbert" }] }) }]);
    expect(methods.get_book("isbn:9780441013593")!.reads).toHaveLength(1);
  });
});

// ── Settings ─────────────────────────────────────────────────────────────────

describe("Settings files", () => {
  it("leaves out keys and tokens unless asked, and an import keeps the keys the file leaves out", () => {
    const from = store();
    from.methods.set_setting("books.grid_size", "large");
    from.methods.set_setting("books.alerts_ntfy_token", "not-a-real-token");
    expect(from.methods.export_settings(false).settings).toEqual({ "books.grid_size": "large" });
    expect(from.methods.export_settings(true).settings).toMatchObject({ "books.alerts_ntfy_token": "not-a-real-token" });

    const to = store();
    to.methods.set_setting("books.alerts_ntfy_token", "this-device-token");
    to.methods.set_setting("books.grid_size", "large");
    expect(to.methods.import_settings(JSON.stringify(from.methods.export_settings(false)))).toEqual({ changed: 0, unchanged: 1 });
    expect(to.methods.export_settings(true).settings["books.alerts_ntfy_token"]).toBe("this-device-token");
    expect(to.methods.import_settings(from.methods.export_settings(true))).toEqual({ changed: 1, unchanged: 1 });
    expect(() => to.methods.import_settings(from.methods.export_books_json())).toThrow("That file holds no settings.");
  });
});

// ── Covers ───────────────────────────────────────────────────────────────────

function memory_files() {
  const files = new Map<string, Uint8Array>();
  return { files, store: { read: async (name: string) => files.get(name), write: async (name: string, bytes: Uint8Array) => void files.set(name, bytes), has: async (name: string) => files.has(name) } };
}

const poster = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
const poster_name = createHash("sha256").update(poster).digest("hex");

describe("Cover files", () => {
  it("keeps only images whose bytes match their name, and reads them back by name", async () => {
    const { files, store } = memory_files();
    const covers = cover_file_methods(store);

    expect(await covers.keep_cover_files({ [poster_name]: to_base64(poster), ["0".repeat(64)]: to_base64(poster), "not a name": to_base64(poster) })).toEqual([poster_name]);
    expect([...files.keys()]).toEqual([poster_name]);
    expect(await covers.read_cover_files([poster_name, "1".repeat(64)])).toEqual({ [poster_name]: to_base64(poster) });
  });

  it("keeps an item's cover only when the file carries its image, and otherwise downloads it again", () => {
    const from = store();
    seed_books(from.database);
    from.database.exec(`UPDATE books_books SET cover_url = 'https://covers.example/dune.jpg', cover_file = '${poster_name}', cover_file_from = 'https://covers.example/dune.jpg' WHERE id = 'isbn:9780441013593'`);
    const file = from.methods.export_books_json();
    expect(file.tables.books!.find((book) => book.id === "isbn:9780441013593")).toMatchObject({ cover_file: poster_name });

    const carried = store();
    carried.methods.import_books_file({ json: { ...file, tables: { ...file.tables, covers: [{ name: poster_name }] } } });
    expect(carried.methods.get_book("isbn:9780441013593")).toMatchObject({ cover_file: poster_name, cover_file_from: "https://covers.example/dune.jpg" });

    const left_behind = store();
    left_behind.methods.import_books_file({ json: file });
    expect(left_behind.methods.get_book("isbn:9780441013593")).toMatchObject({ cover_file: "", cover_file_from: "" });
  });
});
