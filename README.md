# X-Books

<a href="https://liberapay.com/BeatLink/donate"><img alt="Donate using Liberapay" src="https://liberapay.com/assets/widgets/donate.svg"></a> <a href="https://ko-fi.com/I4V52ANK6N"><img alt="Support me on Ko-fi" src="https://ko-fi.com/img/githubbutton_sm.svg"></a>

[![Latest release](https://img.shields.io/github/v/release/x-tech-laboratories/X-Books?style=for-the-badge&logo=github&label=Release)](https://github.com/x-tech-laboratories/X-Books/releases/latest)
[![Download AppImage](https://img.shields.io/badge/Linux-AppImage-blue?style=for-the-badge&logo=appimage&logoColor=white)](https://github.com/x-tech-laboratories/X-Books/releases/latest/download/x-books-x86_64.AppImage)
[![Download Flatpak](https://img.shields.io/badge/Linux-Flatpak-4A90D9?style=for-the-badge&logo=flatpak&logoColor=white)](https://github.com/x-tech-laboratories/X-Books/releases/latest/download/x-books-x86_64.flatpak)
[![Download Android APK](https://img.shields.io/badge/Android-APK-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/x-tech-laboratories/X-Books/releases/latest/download/x-books.apk)
[![Nix Flake](https://img.shields.io/badge/Nix-Flake-5277C3?style=for-the-badge&logo=nixos&logoColor=white)](nix/flake.nix)

<a href="https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/x-tech-laboratories/X-Books"><img alt="Get it on Obtainium" src="https://x-tech-laboratories.github.io/obtainium.png" height="48"></a>

Books: what you want to read, are reading, have read, paused or did not finish, with ratings, reviews, every read with
its days, a reading journal, series in order, the authors and series you follow, yearly goals and your own collections.
It runs as a web page served by your own server, as a desktop app and as an Android app; the desktop and Android apps
keep their own copy of the library, work offline, and sync with the server whenever it can be reached.

X-Books was split out of [X-Media-Tracker](https://github.com/x-tech-laboratories/X-Media-Tracker), with its history.
To move a library across, export it from X-Media-Tracker's **Settings → Books → Import and export** and import that
file under the same section here; settings are set again by hand.

The sidebar has **Books**, with its pages, and **History**; the bar at the top searches your books and the catalogues.

## Books

- **Library:** every book as a cover or a table row, narrowed by status (Want to read, Reading, Paused, Read, Did not
  finish), format, owned and collection, each choice showing how many books it would leave, sorted, and optionally
  grouped under headings by status, format, author, series, collection, year or rating; the covers small, medium or
  large as set in Settings.
- **A book's page:** status, rating, format, owned, progress in pages, percent or audiobook minutes, collections, the
  review and your notes in rich text, every read with its start and finish days (a book read twice has two), a reading journal of dated notes, and
  the series in order with what you have read and a button to add the rest.
- **Search:** the bar at the top, in Books, searches your books, Open Library, BookBrainz, Hardcover and Wattpad at once,
  the same book from several catalogues shown once; a pasted BookBrainz, Open Library, Hardcover or Wattpad link or an
  ISBN is added at once.
- **Upcoming:** follow authors and series, from a book's page or a search, and their new books are looked for on a
  schedule: books coming soon first, those you have not looked at marked new. The server can send an alert for each
  new book by ntfy, a webhook or email.
- **Goals & stats:** a yearly goal in books, and how far along it is against an even pace; dashboards each person
  arranges, starting with books and pages by month, ratings, formats and top genres, with chart cards over every read.
- **StoryGraph:** import its export, and export the library for StoryGraph to import.
- **LibraryThing:** import its export, and export the library for LibraryThing's Goodreads import.

BookBrainz and Open Library need no key: search, covers, descriptions, series and new books by the authors you follow
come from them. A [Hardcover](https://hardcover.app) key, set under **Settings → Books → Catalogues**, adds Hardcover's
search, series in order and new books in the series you follow. Make the key with only the `read:catalog` scope (the
**Open Hardcover** link there ticks it for you), so it can read books but nothing of your account. Wattpad, off until
turned on there, adds its stories to search, and a pasted story or chapter link adds the story.

## Coming from StoryGraph

StoryGraph has no API, so books travel through files. Export your library from StoryGraph's **Manage Account → Export
StoryGraph Library**, and pick the `.csv` under **Settings → Books → StoryGraph → Import StoryGraph**. Each book keeps
its status, read days, read count, rating (quarter stars rounded to the nearest half), review, format, owned, moods and
pace, and its tags become collections. A book already here, matched by ISBN or by title and author, gains what it lacks
and keeps its rating unless **Imports replace ratings** is on. Books from StoryGraph without an ISBN have no cover until
**Refresh** in Books finds them on Open Library.

**Export CSV** writes the library as a Goodreads library export, which StoryGraph's Goodreads import reads, as does
Hardcover's.

## Coming from LibraryThing

LibraryThing has no API for a library, so books travel through files too. Export your library from LibraryThing's
**Import/Export** page as tab-separated text or CSV, and pick it under **Settings → Books → LibraryThing → Import
LibraryThing**. Each book keeps its start and finish days, rating, review and format (from Media); it is Reading when
started but not finished or in **Currently reading**, Read when finished or in **Read but unowned**, else Want to read,
and owned when in **Your library**. Its other collections and its tags become collections. Books already here merge as
they do from StoryGraph.

LibraryThing's **Export CSV** writes the same Goodreads library export as StoryGraph's, which LibraryThing's Goodreads
import reads.

## Alerts for new books

The server and the desktop app look for new books by the authors and series you follow on the hours set under
**Settings → Books → New books and alerts** (24 unless set); the last check syncs, so they do not both run it.
Authors are looked up on Open Library and Hardcover, series on Hardcover only. Books already announced when you follow
someone fill Upcoming without an alert; books found later get one, sent by the server alone, so a book found on any
device is announced once, through:

- **ntfy:** a server (ntfy.sh unless set), a topic and an optional access token.
- **Webhook:** a POST of JSON with the book's title, authors, series, position, release day and link.
- **Email:** an SMTP server, port, STARTTLS, TLS or none, a user name and password, and the from and to addresses.

With no channel set, new books show only on Upcoming.

## Running it

```sh
nix-shell nix/shell.nix   # Node 24 and an Electron that runs on NixOS
npm install
npm run hash-password -- dev-data/password.hash        # the owner's password, asked for, which the dev server reads
npm run dev:server        # the server on http://127.0.0.1:7810, with the data in dev-data/
npm run dev:web           # the page with live reload, reaching that server
npm run dev               # the desktop app, with its profile in dev-data/desktop
```

`npm run build` type-checks and builds the page into `out/web`; `npm start` serves it. `npm run build:desktop` builds
the desktop app into `out/`, and `npm run build:android` builds the phone's page and makes or updates the Capacitor
project in `android/`, which is not kept in git (build the app itself in `nix develop ./nix#android` with
`cd android && ./gradlew assembleDebug`). `npm run dist` builds the AppImage and Flatpak bundle. `npm run icons` draws
every icon again from `resources/icon.svg`.

## Configuration

The server reads a JSON file named by `X_BOOKS_CONFIG`; `config.example.json` is the complete default:

| Field            | Means                                                     |
| ---------------- | --------------------------------------------------------- |
| `database`       | the SQLite file, made if missing                          |
| `backups_folder` | where the server's backups are kept                       |
| `plugins_folder` | the plugins installed on the server; none without it      |
| `sync_address`   | where devices reach the server's sync, ending in `/api/`  |
| `sync_port`      | the sync port, TCP and UDP, 27811 unless set              |

The address and port come from `X_BOOKS_HOST` and `X_BOOKS_PORT` (or `--host` and `--port`), 127.0.0.1:7810 unless
set. Sync listens on port 27811, TCP and UDP, or `X_BOOKS_PEER_PORT`. The owner's password is read from the file
`X_BOOKS_PASSWORD_HASH_FILE` names, written by `npm run hash-password -- <file>`. `x-books --help` lists every option.

## Plugins

Every catalogue and file source is a plugin bundled with the app, one per service, on the X-App plugin host: Open
Library, Hardcover, BookBrainz, Wattpad, StoryGraph and LibraryThing. Each has a side in the store, which provides its
catalogue, and a side in the page, a row in its section of Settings whose dialog holds its switch, its settings and its
panel. Keys are secret settings, never shown to other programs. On or off and their settings are synced like any other
setting, so a plugin turned off on one device is off everywhere, and its calls refuse while it is off.

More plugins can be installed in a plugins folder: `plugins/` beside the server's database, or in the desktop app's
profile folder; the Android app loads none. They are listed under **Settings → Plugins** after a restart. A plugin from
the folder runs with the app's full rights and is not sandboxed, so install only ones you trust. To serve their page
side, the page allows `data:` scripts. [docs/plugins.md](docs/plugins.md) explains how to write one. Plugins run
with the app's full rights; only bundled plugins are loaded.

## Signing in

An install has one owner and no other users. A browser signs in with the owner's password alone, from the file
`X_BOOKS_PASSWORD_HASH_FILE` names, which `npm run hash-password -- <file>` writes after asking for the password rather
than taking it on the command line; an older accounts file with several lines signs in with the first. Unless "Keep me
signed in" is ticked, the session ends when the browser closes; ticked, it lasts until it is signed out from **Your
account**. There the owner changes the password, turns on a second factor, sees where they are signed in and makes
tokens.

## Sync

Every copy of the library is a peer of the others: the server, each desktop app and each phone, syncing over
[js-libp2p](https://libp2p.io) through X-App. Link two of them once: press **Link a device** under **Settings → Sync**
on either one, pick the other from the devices found on the network (or type its address), and check that both show
the same code before accepting on both. The two copies merge, and the newest change to each value wins. After that,
changes go both ways within seconds, a device that is offline catches up once it is back, and each device passes on
what it took from the others. A book's id is its strongest id, so a book added on two devices stays one.

A computer or server syncs on port **27811**, TCP for computers and UDP for phones, which a firewall must let in; it was
7811 before. Old and new versions do not sync with each other, so update every device together.

### The desktop app and its daemon

The desktop app is a window onto a daemon that holds the library, its covers, plugins, sync, release checks and
backups. "This computer" is a daemon the window starts on its own Unix socket (`$XDG_RUNTIME_DIR/x-books/daemon.sock`).
It keeps running with the window closed unless **Settings → Desktop app → Keep running in the background** is off, and
starts at login unless **Start at login** is off. **Quit completely** stops it too. `x-books-desktop --daemon` starts
only the daemon.

**Daemon settings**, folded at the end of Settings, choose which daemon the window works on: this computer's, or
another at its https address, signed in once with its owner's password. The window then shows that daemon's library,
covers and plugins. They also say whether web pages on other devices may reach this computer's daemon, always over
https. None of it changes sync between devices.

### Covers

Every device keeps every cover whole, so the library shows them offline. Whichever device or server first sees a new or
changed cover address downloads the image, and sync carries it to the others. A refresh that finds a new address takes
the image again. Covers are not in the backups, since they can be taken again. The server keeps them in a `covers`
folder beside its database, the desktop app in its profile folder, and the phone in its own storage.

## Backups

Every copy of the library backs itself up: daily by default, keeping the last 14, and always before a restore, before
a sync takes the other copy, and before an upgrade changes the database. **Settings → Backups** takes one by hand, sets
the schedule and lists every backup to restore or delete. The schedule belongs to that device or server and is never
synced. The desktop keeps them in `backups/` beside its database, Android in a folder you pick, and the server in
`backups_folder`, where only the signed-in owner sees them.

## Import and export

**Settings → Books → Import and export** saves the library. **Export JSON** saves it whole in one file; **Export CSV**
saves a zip with one CSV file per table, such as `books.csv`, `reads.csv` and `journal.csv`. Both hold the books, reads,
journal, collections, follows with the books found for them, and reading goals, and both carry the kept cover images,
except on a phone, whose covers are fetched again from their addresses.

**Import…** reads a JSON export, a CSV zip, or its CSV files picked together, and never removes anything. It reads
X-Media-Tracker's Books exports as well as X-Books' own. New books are added whole. A book already here, found by any
id or by its title and first author, gains the file's reads, journal entries and collections and any field it has
empty. Where the file says otherwise of what is yours, such as a status, rating or notes, the merge window opens for
each such book in turn, with the file as a column: pick what it keeps and **Save**, **Skip** it, or **Skip the rest**.
`export_books_json`, `export_books_csv` and `import_books_file` do the same through the API and MCP, answering the
books to settle with `merge_books`.

**Settings → General → Import and export** saves every setting as one JSON file, and reads one back. Keys and tokens for
other services are left out unless **Include keys and tokens** is on; an import keeps the value of any setting the file
leaves out, so keys set here stay. Through MCP, `export_settings` always leaves keys and tokens out.

## Merging

**Merge…** on a book's page opens the merge window: the book as each tracked copy of it and each catalogue knows it,
side by side, one row per field. Click the value each field keeps; **Prefer** makes one column win every field left
alone, a field the preferred column lacks comes from the first column that has it, and **Keep all** joins lists such as
genres. **Other tracked copies** offers books that look like the same one, such as a book imported from StoryGraph and
added again from Open Library, or finds one by name; once added, **Yours** compares your status, rating, review and
the rest, and **Keep** picks the copy that stays. Merging moves every read, journal entry and collection into it and
removes the others; History can bring them back. With no other copy, it only picks the book's details from the
catalogues. `merge_books` does the same through the API and MCP.

## History

Every change to a book (its reads, journal and collections included), to a collection and to a follow is kept as a
version, whichever device, page, API call or MCP tool made it. **History** in the sidebar lists the latest changes;
any version can be restored, and a removed book brought back with its reads. Versions sync. Changes older than
**Settings → General → History** (180 days unless set) are pruned, each item keeping its latest.

## Other programs: the API and MCP

Every call the page makes is open to other programs on the server, behind a token made on **Your account** and sent as
`Authorization: Bearer <token>`:

- **API:** `POST /api/call/<method>` with the arguments as a JSON list in order, or by name as a JSON object.
  `GET /api/openapi.json` describes every call.
- **MCP:** `/api/mcp` serves every call as a tool over streamable HTTP, the calls that only read marked read-only:

  ```sh
  claude mcp add --transport http x-books https://<server>/api/mcp --header "Authorization: Bearer <token>"
  ```

The Hardcover key and the alert channels' topic, tokens, address and password are left out of what MCP reads.

## NixOS

```nix
inputs.x-books.url = "github:x-tech-laboratories/X-Books?dir=nix";

imports = [ x-books.nixosModules.default ];
services.x-books = {
  enable = true;
  adminsFile = "/etc/x-books/password-hash";   # the owner's password hash
  openFirewall = true;   # the web UI's port, and syncPort (27811) on TCP and UDP
};
```

`syncPort` moves the sync port.

The flake lives in `nix/`, so the input needs `?dir=nix`. The module is X-App's. The server keeps its plugins in
`plugins/` beside its data. `packages.default` is the server and `packages.desktop` the desktop app.

## Layout

```
src/
  server/    main.ts on X-App's run_server, and the services the server and the daemon share
  daemon/    main.ts on X-App's run_daemon
  main/      the window, one call to X-App's run_desktop
  preload/   the desktop page's bridge, one call to X-App's run_preload
  web/       the React page on X-App's render_app, one folder per feature
  shared/    the store every host runs (store.ts is the define_app), one folder per feature
tests/       one *.test.ts per behaviour
config/      the TypeScript, Vite, Electron, Vitest and electron-builder configs, each from X-App's presets
docs/        architecture.md, plugins.md, decisions.md
nix/         the flake on X-App's Nix lib: app.nix, flake.nix, shell.nix
```

## Credits

X-Books is built on these services and the people who keep them:

- [BookBrainz](https://bookbrainz.org/), the open book database of the MetaBrainz Foundation: works, authors, series
  and editions.
- [Open Library](https://openlibrary.org/), a project of the Internet Archive: book details, covers and authors' new
  books.
- [Hardcover](https://hardcover.app/): book details, series in order and upcoming books, through its API; its reading
  progress, re-reads, reading journal, goals and stats inspired the Books section's.
- [Wattpad](https://www.wattpad.com/): its stories' titles, writers, descriptions, covers and tags.
- [The StoryGraph](https://thestorygraph.com/): its library export is imported, and the export for it is written in the
  Goodreads format its importer reads.
- [LibraryThing](https://www.librarything.com/): its library export is imported, and the export for it is written in
  the Goodreads format its importer reads.
- [BookNotification](https://www.booknotification.com/): its alerts for new books by the authors and series you follow
  inspired Upcoming and its alerts.

None of them endorse this app. The names are their owners' trademarks.

## License

GPL-3.0-or-later.
