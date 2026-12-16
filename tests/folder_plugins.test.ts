import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { read_plugin_file } from "@x-tech-laboratories/x-app/plugin_folder";
import { define_plugin } from "@x-tech-laboratories/x-app/plugins";
import { afterEach, describe, expect, it } from "vitest";

import { start_books_server } from "./books_server.ts";
import { empty_book } from "../src/shared/books/catalog.ts";
import { book_catalog_manifests } from "../src/shared/books/manifests.ts";
import { app_info } from "../src/shared/plugins/app.ts";
import { use_folder_plugins, type MediaPluginApi, type MediaServices } from "../src/shared/plugins/host.ts";
import { bind_methods, open_store } from "../src/shared/store.ts";

// ── Stand-ins ────────────────────────────────────────────────────────────────

// The services the plugin below was last handed, while it was on.
let handed: MediaServices | null = null;

// A plugin as one from the plugins folder would be: it keeps the services it is handed, to write books through them.
const shelf_plugin = define_plugin<MediaPluginApi>({
  id: "someone.shelf",
  name: "Shelf",
  version: "1.0.0",
  app: app_info.id,
  start: (context) => {
    handed = context.services;
  },
});

// A plugins folder with one plugin whose web side is built.
function plugins_folder(): string {
  const folder = mkdtempSync(join(tmpdir(), "x-books-plugins-"));
  mkdirSync(join(folder, "shelf", "dist"), { recursive: true });
  writeFileSync(join(folder, "shelf", "package.json"), JSON.stringify({ type: "module", "x-plugin": { store: "dist/store.js", web: "dist/web.js" } }));
  writeFileSync(join(folder, "shelf", "dist", "web.js"), "export default { id: 'someone.shelf' };");
  writeFileSync(join(folder, "secret.txt"), "not a plugin's");
  return folder;
}

afterEach(() => {
  use_folder_plugins([]);
  handed = null;
});

// ── Store ────────────────────────────────────────────────────────────────────

describe("a plugin from the plugins folder", () => {
  it("is handed the services, writes books through them, and is not started while off", async () => {
    use_folder_plugins([shelf_plugin]);
    const database = new DatabaseSync(":memory:");
    open_store(database);
    const store = bind_methods(() => database, () => undefined);

    await store.list_folder_book_catalogs();
    expect(handed!.import_books(database, [
      { title: "Piranesi", authors: "Susanna Clarke", isbn: "", format: "print", status: "read", added_at: "2026-11-01", last_read: "", reads: [], rating: 9, review: "", moods: "", pace: "", tags: [], owned: true },
    ])).toMatchObject({ added: 1, updated: 0 });
    expect(store.list_books().books).toContainEqual(expect.objectContaining({ title: "Piranesi", rating: 9 }));

    handed = null;
    store.set_setting("plugins", { "someone.shelf": { enabled: false } });
    await store.list_folder_book_catalogs();
    expect(handed).toBeNull();
  });
});

// ── Files ────────────────────────────────────────────────────────────────────

describe("the plugins folder's files", () => {
  it("lists the web entries and gives each plugin's own files, never one outside its folder, on the desktop", () => {
    const folder = plugins_folder();

    expect(JSON.parse(read_plugin_file(folder, "index.json"))).toEqual({ entries: ["shelf/dist/web.js"], problems: [] });
    expect(read_plugin_file(folder, "shelf/dist/web.js")).toContain("someone.shelf");
    expect(read_plugin_file(folder, "shelf/../secret.txt")).toBe("");
    expect(read_plugin_file(folder, "shelf/missing.js")).toBe("");
  });

  it("are served to a signed-in page by the server", async () => {
    const server = await start_books_server({ plugins_folder: plugins_folder() });
    const app = server.server;
    const token = server.token;

    expect((await app.inject({ method: "GET", url: "/api/plugins/index.json" })).statusCode).toBe(401);
    const index = await app.inject({ method: "GET", url: "/api/plugins/index.json", headers: { authorization: `Bearer ${token}` } });
    expect(index.json()).toEqual({ entries: ["shelf/dist/web.js"], problems: [] });
    await server.stop();
  });
});

// ── Catalogues ───────────────────────────────────────────────────────────────

// A book catalogue as one from the plugins folder would be, with no authors or series to follow.
const shelf_books_plugin = define_plugin<MediaPluginApi>({
  id: "someone.shelf-books",
  name: "ShelfDB Books",
  version: "1.0.0",
  app: app_info.id,
  start: (context) => {
    const book = (id: string) => ({ ...empty_book("shelfdb"), other_ids: { shelfdb: id }, title: id === "7" ? "Piranesi" : "Jonathan Strange", year: "2020", overview: `Book ${id} from ShelfDB.` });
    context.provide("book_catalog", "shelfdb", { source: "shelfdb", label: "ShelfDB Books", missing: "", book: async (id) => book(id), search: async () => [book("7")] });
  },
});

describe("a book catalogue from the plugins folder", () => {
  function open_with_shelf_books() {
    use_folder_plugins([shelf_books_plugin]);
    const database = new DatabaseSync(":memory:");
    open_store(database);
    const store = bind_methods(() => database, () => undefined);
    // The built-in catalogues are off, so only ShelfDB answers.
    store.set_setting("plugins", Object.fromEntries(book_catalog_manifests.map((manifest) => [manifest.id, { enabled: false }])));
    return store;
  }

  it("is searched under its own name and adds a book kept by its id", async () => {
    const store = open_with_shelf_books();

    const search = await store.search_books("piranesi");
    expect(search.results).toEqual([expect.objectContaining({ title: "Piranesi", other_ids: { shelfdb: "7" }, sources: ["shelfdb"] })]);
    expect(search.labels.shelfdb).toBe("ShelfDB Books");

    expect(await store.add_book("shelfdb", "7")).toEqual({ id: "shelfdb:7", title: "Piranesi", existed: false });
    expect(store.get_book("shelfdb:7")).toMatchObject({ other_ids: { shelfdb: "7" }, overview: "Book 7 from ShelfDB." });
    expect((await store.add_book("shelfdb", "7")).existed).toBe(true);
    expect((await store.lookup_book_sources("shelfdb:7")).answers).toEqual([expect.objectContaining({ source: "shelfdb", label: "ShelfDB Books" })]);
    expect(await store.search_book_people("piranesi", "author")).toEqual([]);
  });

  it("refuses a catalogue that is not on", async () => {
    const store = open_with_shelf_books();
    await expect(store.add_book("nowhere", "1")).rejects.toThrow("No catalogue named nowhere is on.");
  });

  it("keeps every merged book's ids from it on the one kept", async () => {
    const store = open_with_shelf_books();
    await store.add_book("shelfdb", "7");
    await store.add_book("shelfdb", "8");

    const merged = store.merge_books(["shelfdb:7", "shelfdb:8"], "shelfdb:7", {});

    expect(merged.other_ids).toEqual({ shelfdb: "7" });
    expect(store.get_book("shelfdb:8")).toBeNull();
  });

  it("takes its id typed by hand, refusing one another book has and clearing one left empty", async () => {
    const store = open_with_shelf_books();
    await store.add_book("shelfdb", "7");
    await store.add_book("shelfdb", "8");
    expect(await store.list_folder_book_catalogs()).toEqual([{ source: "shelfdb", label: "ShelfDB Books" }]);

    await expect(store.set_book_ids("shelfdb:8", { other_ids: { shelfdb: "7" } })).rejects.toThrow("Piranesi already has that shelfdb id");
    expect((await store.set_book_ids("shelfdb:8", { other_ids: { shelfdb: "9", hardcover: "12" } })).other_ids).toEqual({ shelfdb: "9" });
    expect(store.get_book("shelfdb:8")).toMatchObject({ hardcover_id: "", overview: "Book 9 from ShelfDB." });
    expect((await store.set_book_ids("shelfdb:8", { other_ids: { shelfdb: "" } })).other_ids).toEqual({});
  });
});
