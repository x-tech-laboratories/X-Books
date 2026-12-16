// A small library written straight into a database, for tests that need books without asking a catalogue.

import type { DatabaseSync } from "node:sqlite";

import { record_history } from "../src/shared/history/store.ts";

const books = [
  { id: "bookbrainz:797946a0-32b3-43fb-b58d-cd12343a9c07", bookbrainz_id: "797946a0-32b3-43fb-b58d-cd12343a9c07", isbn: "9780765311788", title: "The Final Empire", authors: "Brandon Sanderson", series: "Mistborn", series_position: "1", year: "2006", cover_url: "https://covers.example/final-empire.jpg", genres: "Fantasy", pages: 541, status: "read", rating: 9, last_read: "2026-07-20", added_at: "2026-07-01" },
  { id: "openlibrary:OL893415W", openlibrary_id: "OL893415W", isbn: "", title: "Dune", authors: "Frank Herbert", series: "", series_position: "", year: "1965", cover_url: "", genres: "Science Fiction", pages: 412, status: "reading", rating: null, last_read: "", added_at: "2026-06-01" },
  { id: "isbn:9780553293357", isbn: "9780553293357", title: "Foundation", authors: "Isaac Asimov", series: "", series_position: "", year: "", cover_url: "", genres: "", pages: 0, status: "want_to_read", rating: null, last_read: "", added_at: "" },
];

const reads = [
  { id: "read-final-empire", book_id: "bookbrainz:797946a0-32b3-43fb-b58d-cd12343a9c07", started_on: "2026-07-02", finished_on: "2026-07-20" },
  { id: "read-dune", book_id: "openlibrary:OL893415W", started_on: "2026-11-01", finished_on: "" },
];

const collections = [
  { name: "Favourites", books: ["bookbrainz:797946a0-32b3-43fb-b58d-cd12343a9c07"] },
  { name: "Book club", books: ["openlibrary:OL893415W"] },
  { name: "Classics", books: ["openlibrary:OL893415W", "isbn:9780553293357"] },
];

function insert(database: DatabaseSync, table: string, row: Record<string, unknown>): void {
  const columns = Object.keys(row);
  database.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...(Object.values(row) as (string | number | null)[]));
}

// The Final Empire read, Dune being read, Foundation wanted, and their collections; history keeps them as one change,
// as a store call would.
export function seed_books(database: DatabaseSync): void {
  database.exec("BEGIN");
  for (const book of books) insert(database, "books_books", book);
  for (const read of reads) insert(database, "books_reads", read);
  for (const collection of collections) {
    insert(database, "books_collections", { id: `collection-${collection.name}`, name: collection.name });
    for (const book_id of collection.books) insert(database, "books_book_collections", { book_id, collection_id: `collection-${collection.name}` });
  }
  database.exec("COMMIT");
  record_history(database);
}
