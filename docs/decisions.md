# Decisions

What has been decided about X-Books, why, and what was ruled out. A decision changes only by a new entry that says what
replaced it and why. The entries after the first were made while X-Books was the Books feature of X-Media-Tracker, and
are kept as they were.

## X-Books is split out of X-Media-Tracker

Done 2026-12-15, as the entries below decided. X-Books is X-Media-Tracker's history filtered by `git filter-repo` to
the files Books and the app shell use, then cut down to Books alone: id `x-books`, name X-Books, env prefix `X_BOOKS`,
server port 7810 and peer port 7811, tokens starting `xk_`, database `books.db` with backups named `books-<time>.db`,
Android app id `com.xtechlaboratories.xbooks`. The Books tables keep their `books_` names and their migrations as
released.

A library moves across once, by hand: exported from X-Media-Tracker's Books and imported here. So the Books import reads
an export whose envelope says `app: "x-media-tracker"` as well as its own `x-books`. Settings are set again by hand.

## X-Media-Tracker splits into X-Movies, X-Books and X-Games

Decided 2026-12-13, the user's choice. Movies & Series, Books and Games become three apps, each with its own repo,
database, ports, Android app and NixOS service. Everything more than one of them uses moves into X-App: the library's
grid and table, filters with counts, collections, statuses, merging, catalogue search and joining, importers and the
plugin contracts. [split.md](split.md) is the plan.

**Why.** The three features already share no code with one another: no file in `library`, `books` or `games` imports
another, and the app gives each its own sidebar section, search, settings and catalogues. What they do share is a copy
of the same layer written three times (collections, faceted filters, sorting, status menus, export, catalogue joining),
which drifts as each changes. Moving that layer into X-App removes the copies, and three apps are then honest about what
the code already is.

**The domains are different (added 2026-12-19, the user's reason).** Books, games and films sat in one app only because
all three were being tracked, and tracking is not a domain. A domain is one thing a person sets out to do
([One domain, one app](https://x-tech-laboratories.github.io/guidelines/consolidation/)): read a book, play a game,
watch a film. Each app is meant to grow into the media centre for its subject: X-Books reads books, X-Games launches
games as Lutris does, and X-Movies plays films and series. Tracking stays inside each app, so no tracker sits beside a
player.

**Ruled out.**

- Keeping one app and only extracting the shared layer into it, which leaves three apps behind one name.
- A cross-media library in one app; nothing asks for it.

## The apps are named X-Movies, X-Books and X-Games

Decided 2026-12-13, the user's choice. X-Media-Tracker is renamed X-Movies, since Movies & Series is its first feature
(still `library` in the code), so the repo keeps its history, issues and links. X-Books and X-Games are new repos, each
starting from this repo's history filtered to its own files with `git filter-repo`.

**Ruled out.** Three new repos with X-Media-Tracker archived, which drops its issues and history from the movies app.

## Data moves to the new apps by export and import

Decided 2026-12-13, the user's choice. Each device's data leaves X-Media-Tracker through its export and goes into each
new app through that app's import, by hand. No app reads an old `media.db` by itself.

**Why.** It needs no migration code that runs once and is then dead weight in three apps.

**So.** Before the split, each feature's export must carry everything its new app needs: episodes, reads, the reading
journal, follows and the releases found, goals, collections with their groups, `other_ids` and covers. Each new app's
import reads that export in full.

**Ruled out.** Each app adopting its own tables from an old `media.db` on first start, keeping ids and sync stamps.

## Catalogue clients are each app's plugins

Decided 2026-12-13, the user's choice. Every catalogue client stays a bundled plugin of the app it serves: TMDB in
X-Movies; BookBrainz, Open Library, Hardcover and Wattpad in X-Books; RAWG, IGDB, MobyGames, Giant Bomb, TheGamesDB,
GOG, SteamGridDB, Wikidata, Steam, itch.io and Epic in X-Games. X-App holds only the machinery they plug into: the
catalogue contract a plugin provides, searching every catalogue at once and joining the same item by shared ids,
filling what one catalogue lacks from the next, paced requests and pasted links.

**Ruled out.** Moving the clients themselves into X-App under `catalogs/*`. An app that wants another's catalogue, such
as X-Stream wanting TMDB, takes that plugin.

## The split comes first; the shared layer moves into X-App after it

Decided 2026-12-14, the user's choice. Replaces the order in the first version of [split.md](split.md), where the shared
layer moved into X-App before the split.

X-Movies, X-Books and X-Games are split out now, each keeping its own copy of the tracked-item layer. The layer then
moves into X-App through X-App's low-code plan and its
[inventory](https://github.com/x-tech-laboratories/X-App/blob/main/docs/low-code-inventory.md), as field types, views
and actions, each pull request moving all three apps.

**Why.** X-App's low-code plan, decided the same week, brings a capability in by kind, merged from every app's variant
and starting from the best one, and moves stored data only after the entity layer is proven. Modules shaped around this
app alone would be replaced by it, and waiting for it would hold the split back. The split needs nothing from X-App.

**Ruled out.** X-App's `tracker/*` modules first, as first planned. Consolidating first on the low-code path. Until
the layer moves, a fix to it lands in three repos.

## X-Books and X-Games get ports 7810 and 7820, and tokens xk_ and xg_

Decided 2026-12-14, the user's choice. X-Books serves on 7810 with its desktop sync on 7811, and its tokens start
`xk_`; X-Games serves on 7820 and 7821, with tokens starting `xg_`. X-Movies keeps 7750 and 7751.

**Why.** The X-apps' ports go up in tens, and 7800 is X-Music's and `x-app-new`'s default, so 7810 and 7820 are the
next free ones. `xb` would read as Books but is X-Backups' prefix.

**Ruled out.** `xb` for X-Books.

## X-Books' Android id, icon, category and plugins

Decided 2026-12-15, the user's choices. The Android and Electron app id is `com.xtechlaboratories.xbooks`, after
X-Media-Tracker's pattern; it cannot change once an APK is signed. The icon is an open book cut out of the X-Tech
hexagon, as X-Media-Tracker's clapperboard was. The desktop category is Utility. A plugin in the plugins folder loads
only when its manifest names `x-books`; one written for X-Media-Tracker needs its app changed.

**Ruled out.** Loading plugins that name `x-media-tracker` as well. The categories Office and Education.

## Sync over X-App's libp2p sync, one owner, peer port 27811

Decided 2026-12-16, following X-App 0.188 and later. X-Books syncs through X-App's js-libp2p sync: devices link once
by comparing a code shown on both, find each other by mDNS, and sync on port 27811, TCP for computers and UDP for
phones. The server keeps port 7810. An install has one owner who signs in with a password alone; there are no other
users or roles. On NixOS the module's `syncPort` defaults to 27811 and `openFirewall` opens it on TCP and UDP.

**Why.** X-App moved every app to libp2p and one owner per install, and keeps sync ports from 10000 to 32767, so
X-Books' 7811 moved up by 20000 as every app's did. Old and new versions do not sync with each other, so every device
is updated together.

**Ruled out.** Staying on X-App 0.197's older ports, which its checks refuse.
