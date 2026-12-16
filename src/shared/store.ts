// X-Books as X-App's base app runs it: its name, ports and files, the covers every device keeps, and the
// features, each bringing its tables, calls and settings to the one database every device keeps.

// ── Imports ──────────────────────────────────────────────────────────────────

import { define_app, type AppMethodsOf } from "@x-tech-laboratories/x-app/app/define";

import manifest from "../../package.json" with { type: "json" };
import { books_feature, import_books } from "./books/store.ts";
import { cover_files_api } from "./cover_files.ts";
import { referenced_covers } from "./covers.ts";
import { default_history_days, history_feature } from "./history/store.ts";
import { know_plugin_services } from "./plugins/host.ts";
import { plugin_settings, settings_descriptions } from "./settings.ts";

// ── App ──────────────────────────────────────────────────────────────────────

export const app = define_app({
  id: "x-books",
  name: "X-Books",
  env_prefix: "X_BOOKS",
  version: manifest.version,
  summary: "Serves X-Books as a web app and syncs its devices.",
  // What an AI client reads first about X-Books, wherever the MCP endpoint runs.
  instructions: [
    "X-Books holds one person's library of books: what they want to read, are reading, read, paused or did not finish, their ratings, reviews, reads, reading journal, collections, the authors and series they follow and their reading goals.",
    "Days are local dates such as 2026-11-10; ratings are 1 to 10 (half stars out of five).",
    "list_books is the place to start; search_books and add_book add new books.",
  ].join(" "),
  data_name: "library",
  database_file: "books.db",
  backup_prefix: "books",
  ports: { server: 7810, peer: 27811 },
  server_example: "https://books.example.org",
  token_prefix: "xk",
  history_days: default_history_days,
  // Every book's cover, downloaded once and kept on every device.
  synced_files: { folder: "covers", referenced: referenced_covers },
  settings: plugin_settings,
  settings_descriptions,
  setting_key_example: "books.grid_size",
  host_tables: {
    // The kept cover images an export carries, read and kept by the hosts that keep them as files.
    cover_files: { hosts: ["server", "desktop"], api: cover_files_api },
  },
  features: [books_feature, history_feature],
});

know_plugin_services({ import_books });

// ── Store ────────────────────────────────────────────────────────────────────

export const { features, settings_store, sync_engine, needs_upgrade, open_store, is_read_only } = app;

export const setting_defaults = app.setting_defaults;

// Every call the page can make, as it makes them, without the database.
export type MediaMethods = AppMethodsOf<typeof app>;

export const method_names = app.method_names as (keyof MediaMethods & string)[];

// What every call does and takes, for programs other than the page.
export const media_api = app.api_spec;

// The calls run on the database given; after each write the features catch up, the history records what it touched and
// on_change tells the other pages and devices.
export const bind_methods = app.bind_methods;
