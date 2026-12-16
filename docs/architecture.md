# How X-Books is put together

## One app, every host

X-Books runs on X-App's base app. `src/shared/store.ts` is its `define_app`: its name, ports (7810 for the server, 27811
for sync on TCP and UDP), files (`books.db`, backups named `books-<time>.db`), the `xk` token prefix, the covers it keeps
as synced files, its host table and its features. Each entry point is one call into X-App: `run_server` in
`src/server/main.ts`, `run_daemon` in `src/daemon/main.ts`, `run_desktop` in `src/main/index.ts`, `run_preload` in
`src/preload/index.ts` and `render_app` in `src/web/main.tsx`, which picks the host the page runs on:

| Host    | Where the data is                                   | How a call travels                                              | Sync                              |
| ------- | --------------------------------------------------- | --------------------------------------------------------------- | --------------------------------- |
| web     | the server's SQLite file                            | `POST api/call/<method>` with the arguments as JSON             | the server's own `sync_peer`      |
| desktop | the chosen daemon's: this computer's or a server's  | IPC through the preload to the main process, then to the daemon | the local daemon's `sync_peer`    |
| android | SQLite in WebAssembly, saved to IndexedDB           | straight to the store in the same page                          | X-App `sync_peer` in the page     |

The work beside the calls is X-Books' services, the same on the server and the daemon (`src/server/services.ts`): the
plugins folder's store sides, cover downloads and release checks. Only the server sends the book alerts, so each book
is announced once. The phone downloads covers itself (`src/web/hosts/phone_covers.ts`). The server and the daemon both
answer `cover_files` (`src/shared/cover_files.ts`), which reads the kept cover images by name and keeps the ones an
imported file brings: an export carries each kept cover's image in its `covers` table, and an import keeps a book's
cover only when the file brought its image, so a library moved by export and import keeps its covers. A phone has no
such host, so its exports carry no images and covers imported there are downloaded again.

## The desktop app

The desktop app is two programs, as X-App runs every desktop app: a daemon that holds `books.db` in the profile with
its backups, covers and plugins, runs sync and the services, and answers on a Unix socket with the window closed; and
the window, which starts it and passes every call of the page to the daemon chosen under Daemon settings (This
computer, or another daemon at its https address, signed in to once with its owner's password). This computer's sync, peer listening, certificates and
own settings always go to its own daemon. Covers show from `x-books-file://<name>` and the plugins' web files through
`read_plugin_file`, each from this computer's folders or by GET from the server in use.

Views never ask which host they are on. They call `calls().<method>(...)` from `src/web/api.ts` and load with
`use_data`, which reloads quietly whenever `data_watch` is bumped: after this page writes, and when another page or
device changed something.

The catalogues are asked from wherever the store runs: the server, the desktop app's daemon, or the phone's page
through Capacitor's native HTTP, so no browser cross-origin rule applies.

## Features

A feature is two folders:

- `src/shared/<feature>/store.ts` exports a `define_feature({ id, migrations, tables, methods, api, setting_defaults })`.
  - Tables are written once in `schema.ts`; `npm run db:generate` writes each change as a migration under `migrations/`
    and bundles them into `migrations/index.ts`. A released migration is never edited.
  - `tables` lists the tables that sync, parents first, read by `synced_tables(...)` from the schema's primary keys.
  - `methods` take the database first, then the page's arguments, and run synchronously or return a promise. A method
    that only reads is named `list_`, `get_`, `search_`, `lookup_` or `export_`.
  - `api` describes every method for other programs in `src/shared/<feature>/api.ts`; the server serves them as MCP
    tools at `/api/mcp`, as `/api/openapi.json`, and lets `/api/call/<method>` take the arguments by name.
  - Settings keys are namespaced, such as `books.grid_size`, with their defaults in the feature's `settings.ts`.
- `src/web/<feature>/index.tsx` exports its view, its pages for the sidebar, its sections for the Settings page and
  anything it puts in the top bar, such as the book search.

`src/shared/store.ts` and `src/web/pages.tsx` list the features; nothing else knows them. Books is the one section of
the sidebar (`#/books`): its row over its pages, the book search in the top bar (`use_chrome`), and its own category on
the Settings page, beside the base's sections and the app's Plugins. History follows it.

## Books

`src/shared/books/`:

- `model.ts` holds the rules that need no database, and is the books file the page imports for more than types:
  statuses and formats, which ids name one book, pasted links and ISBNs, progress, series order, sorting, the Books
  library's filters with counts, release days and a year's reading stats.
- `schema.ts`: `books_books`, keyed by the strongest id (`bookbrainz:…`, else `openlibrary:…`, else `hardcover:…`, else
  `isbn:…`, else a catalogue from the plugins folder's, such as `shelfdb:7`; a StoryGraph or LibraryThing book with none
  is `title:<title>/<author>`), with `other_ids`, a JSON object of ids from catalogues with no column of their own by
  their source, matched with `json_extract` and joined on a refresh or a merge; it is a sync map column, each
  catalogue's id syncing on its own, so two devices adding different catalogues' ids at once keep both. `books_reads`,
  one row per time through a book; `books_journal`; `books_collections` and `books_book_collections`; `books_follows`,
  the authors and series followed; `books_releases`, the books found for them; and `books_goals`, one per year. All of
  them sync. The tables keep the `books_` prefix they had in X-Media-Tracker.
- `bookbrainz.ts`, `openlibrary.ts`, `hardcover.ts` and `wattpad.ts` are the catalogues' clients, each answering in
  `catalog.ts`'s shape. Adding a book asks BookBrainz, then Open Library (whose work names its BookBrainz work, and
  BookBrainz its Open Library work), then Hardcover when a key is set, each filling what the one before lacks; search
  asks them all at once and joins the same book into one result. Hardcover is reached only with the user's key from its
  plugin's settings, which never appears in an error or a log. Wattpad, off by default, keeps its story id in
  `other_ids` and is asked only about stories it named, turning a chapter's link into its story.
- `storygraph.ts` reads StoryGraph's export CSV and writes the Goodreads library CSV StoryGraph and LibraryThing
  import; `librarything.ts` reads LibraryThing's tab-separated or CSV export into the same shape, both through X-App's
  `csv`.
- `schedule.ts` runs `run_release_check` hourly on the server and the desktop; the check's last run syncs, so they do
  not both run it. A follow's first check stores what it finds as already alerted. The server's
  `src/server/book_alerts.ts` then sends one alert per book still unalerted through X-App's `server/notify` channels,
  so books found on any device are announced once, by the server.

## Plugins

Every catalogue and file source is a bundled X-App plugin, one per service, each named once by a manifest in
`src/shared/books/manifests.ts`. A manifest lists the service's own settings, its keys marked `secret`.

- The store's side (`src/shared/plugins/host.ts`) is a plugin host that `open_plugin_host` makes afresh for each use, so
  a plugin switched on, or given a key, on any device holds at once. Plugins provide a `book_catalog`.
- Both hosts keep on or off and each plugin's settings in the synced `plugins` setting. `without_secret_settings`
  (`src/shared/settings.ts`) replaces each secret that is set with X-App's `hidden_secret` in what the server, the API
  and MCP give, and writing `plugins` back, or importing a settings file, gives a still hidden secret its stored value.
- The books feature's `on_open` runs each time the database opens and moves the Hardcover key once kept as a setting
  into its plugin (`move_settings_into_plugins`).
- Plugins from a folder (`docs/plugins.md`) are loaded by the server from the config's `plugins_folder` (`plugins/`
  beside its database under the NixOS module) and by the desktop from its profile, with X-App's `load_plugin_folder`
  and their `store` side; `use_folder_plugins` adds them to every host after the bundled ones, and the host hands every
  plugin the `services` the store gives (`know_plugin_services` in `src/shared/store.ts`). The page imports their `web`
  side with `load_plugin_modules`: from the server's `/api/plugins/` behind sign-in, or on the desktop through
  `page().read_plugin_file` and `bridge_fetch_text` from the daemon the window works on. A phone loads none.
- The page's side (`src/web/plugins.tsx`) gives each plugin a row in Books' settings, whose dialog shows its on or off,
  its settings and what it puts in the `panel` slot, such as StoryGraph's import and export or the link to make a
  Hardcover key.
- StoryGraph and LibraryThing are plugins with no provider: their import calls refuse while they are off.

Book catalogues (`src/shared/books/plugins.ts`): each provides a `BookCatalog` (`src/shared/books/catalog.ts`) with
what it can do, such as a series in order or new books by a kind of follow. Adding or refreshing a book asks them from
the most curated, BookBrainz, then Open Library, then Hardcover, each by its own id or else the ISBN, and one skipped
is asked once another names its id; search asks them all, joined in the manifests' order.

## Merging

`src/shared/merging.ts` holds what merging shares: a catalogue's answer in a tracked row's own shape, and the checks
before a merge writes. `lookup_book_sources` gives each catalogue's own answer from the same lookups as adding, and
`merge_books` writes the values picked onto the copy kept, moves the others' reads, journal and collections to it and
removes them, in one transaction. The page's window is `src/web/merging.tsx` on X-App's `MergeGrid`, with the book's
fields in `src/web/books/merge.tsx`.

## Import and export

`src/shared/transfer.ts` moves the library in and out as tables: `transfer_file` writes them as one JSON export whose
envelope says `app: "x-books"`, `transfer_csv` as one CSV file per table through X-App's `csv`, and `read_transfer`
reads either back into rows typed by each column, refusing another kind's export. It also reads an envelope that says
`app: "x-media-tracker"`, so X-Media-Tracker's Books export comes across whole. `meet_row` fills what a tracked item
lacks and calls a different value of a column the user keeps a conflict. `src/shared/books/transfer.ts` names the
tables and the columns the user keeps, and `import_books_file` matches books by any id, maps collections by name, adds
reads and journal entries without repeats, and answers the conflicts with the file's values. The page
(`src/web/transfer.tsx`) zips and unzips the CSV files through X-App's `zip`, and `settle_imported` opens the merge
window for each conflict with the file as a column. Settings travel on their own as `export_settings` and
`import_settings`, which leave out the secret settings the feature names unless asked.

## History

`src/shared/history/store.ts` keeps a version of every book (with its reads, journal and collections), every collection
and every follow a write touches through X-App's `item_history_feature`. The base records after every write, so the
page, the API and MCP are all covered; writes that arrive by sync are left to the device that made them. Versions older
than `history_days` (180 unless changed) are pruned, each item keeping its newest.

## Sync

The server and every device run the same store, and each is a peer of the others through X-App `sync_peer`. X-App
`sync_engine` stamps every write to a synced table through triggers, value by value; the newest write of each value
wins. Two copies link once with **Link a device** (X-App `sync_link`): either asks, both show the same code made from
one-time keys, and the user accepts on both; then they merge with nothing asked. Each sends its changes within seconds,
takes the other's in the same round trip, and keeps working offline. Every call is sealed between the two devices, so
sync needs no account.

The calls travel over [js-libp2p](https://libp2p.io) (X-App `peer_node` and `peer_wire`): each daemon, the server's
included, is a libp2p node whose peer ID comes from `sync-peer-key` beside the database, streams are Noise-encrypted,
devices find each other by mDNS, and a reachable daemon relays for one that cannot be reached. Daemons listen on TCP and
phones reach them over WebRTC-Direct on UDP, both on the sync port **27811** (`ports.peer` in `src/shared/store.ts`;
X-App keeps every app's from 10000 to 32767, so it moved up from 7811). `X_BOOKS_PEER_PORT`, `sync_port` in the
server's config, the NixOS module's `syncPort` (which `openFirewall` opens on TCP and UDP) or Settings move it. A phone
listens for nothing and dials out. `POST /api/device/get_sync_status` on the daemon's socket lists the node's
addresses, each ending in `/p2p/` and its peer ID. Old and new versions do not sync with each other, so every device
is updated together.

## Signing in

An install has one owner and no other users or roles. In a browser the page shows X-App's `SignInForm`, which asks for
the owner's password alone, from the `X_BOOKS_PASSWORD_HASH_FILE` file; the server runs `register_accounts` on an
`AccountStore` kept apart from the library, so a restore never changes who can sign in. A desktop app that works on
another daemon signs in once under Daemon settings with its owner's password, for a token of its own.

## Covers

`src/shared/covers.ts` keeps every book's cover on every device. `books_books` has `cover_file`, the name of a file
synced through X-App `sync_files` (the sha256 of its bytes), and `cover_file_from`, the address it was taken from, or
`custom` for one set by hand, which is never replaced. `keep_fetching_covers` runs on the server, the desktop and the
phone. Every minute, and soon after a write, it downloads the image of each book whose `cover_url` differs from
`cover_file_from`. Each sync peer is given `referenced_covers`, so after each exchange it sends the other device the
files it lacks and fetches the ones it lacks itself. The page shows a kept cover through `use_cover`
(`src/web/covers.tsx`), with the base's `page().file_src` naming where each host serves it from: the server's
`api/files/<name>`, the desktop's `x-books-file://<name>` scheme, or a blob address on the phone. The covers are the
app's `synced_files`, kept in `covers/` beside the database. It falls back to the address until the file is there.
