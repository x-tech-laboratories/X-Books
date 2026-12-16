# Writing a plugin

X-Books loads plugins from a folder as well as its bundled ones. A plugin from the folder runs with the app's
full rights and is not sandboxed, so install only plugins you trust.

## Where plugins go

- The server: `plugins/` beside its database.
- The desktop app: `plugins/` in its profile folder.
- The Android app loads none; a plugin turned on elsewhere is not run on the phone.

Each plugin is a subfolder holding a `package.json` and one bundled ES module per side:

```json
{
  "name": "x-books-shelf",
  "type": "module",
  "x-plugin": { "store": "dist/store.js", "web": "dist/web.js" }
}
```

- `store` runs wherever the store does: on the server and in the desktop app's main process. It provides book
  catalogues.
- `web` runs in the page. It gives the plugin its row under **Settings → Plugins** and fills the page's slots. Give
  every plugin a web side, even one that only repeats its manifest, or it has no row to turn it on or off.

The folder is read when the server or the desktop app starts, so a new plugin shows after a restart. Each side's file
is one bundle; on the web side, `react` and `react/jsx-runtime` are the page's own, so leave them out of the bundle.

## The plugin

Both sides default-export a plugin made with X-App's `define_plugin`, the same manifest on each:

```ts
import { define_plugin } from "@x-tech-laboratories/x-app/plugins";

export default define_plugin<MediaPluginApi>({
  id: "someone.shelfdb",
  name: "ShelfDB",
  version: "1.0.0",
  app: "x-books",
  app_versions: ">=0.2.0",
  description: "Finds books in ShelfDB.",
  settings: [{ key: "api_key", label: "API key", type: "text", default: "", secret: true }],
  start: (context) => {
    context.provide("book_catalog", "shelfdb", {
      source: "shelfdb",
      label: "ShelfDB",
      missing: String(context.settings().api_key ?? "") === "" ? "no key set" : "",
      book: async (id) => ({ ...empty_book("shelfdb"), other_ids: { shelfdb: id }, title: "Piranesi", year: "2020" }),
      search: async (query) => [],
    });
  },
});
```

`app` is `x-books`; a plugin written for X-Media-Tracker, whose manifest says `x-media-tracker`, needs that changed to
load here.

On and off and the settings fields are kept in the synced `plugins` setting, so they hold on every device. A field
marked `secret` is drawn hidden and never shown to other programs.

## What the store side can reach

`MediaPluginApi` is in `src/shared/plugins/host.ts`.

- The `book_catalog` provider, below.
- `context.services`, which writes into the library without reaching into the store:
  - `import_books(database, books)`: books in the shape of `ImportedBook` (`src/shared/books/storygraph.ts`), matched
    on their ISBN, else their title and author. It adds and merges and never removes anything.

### Book catalogues

The `book_catalog` provider is a `BookCatalog` (`src/shared/books/catalog.ts`), answering in `CatalogBook`'s shape, as
in the example above.

- `source` is the catalogue's own name, under which a book keeps its id in `other_ids`, such as `{ "shelfdb": "7" }`; a
  book known only by it is tracked as `shelfdb:7`. Pick a name no built-in catalogue uses.
- `missing` says why it cannot be asked, such as `"no key set"`, which search reports; `""` when it can.
- `book(id)` answers about one book by its id there and `search(query)` joins search; `by_isbn(isbn)`, when given, is
  asked for a book with an ISBN but none of its ids.
- Authors and series are followed by the built-in catalogues' ids only, so `search_refs`, `series` and `releases` are
  left out.

Its answers fill in what BookBrainz, Open Library and Hardcover lack, and its ids travel with the books files and stay
with the book kept when books are merged.

## What the web side can reach

`PagePluginApi` is in `src/web/plugins.tsx`.

- The `panel` slot: a component drawn in the plugin's dialog below its settings, given the page's `settings` and
  `set_setting`.

A part that throws is left out without taking the page down.
