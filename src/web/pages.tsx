// The sections of the app in the order the sidebar lists them: Books, with its pages folding open under it, its search in
// the top bar and its own settings, then History.

// ── Imports ──────────────────────────────────────────────────────────────────

import type { AppChrome, AppPage, AppPages } from "@x-tech-laboratories/x-app/app/web/app_page";
import { HistoryView } from "@x-tech-laboratories/x-app/app/web/item_history";
import type { SettingsCategory } from "@x-tech-laboratories/x-app/web/react/layout";

import { BookSearchBar, BooksView, book_settings, books_pages } from "./books/index.tsx";
import { app } from "../shared/store.ts";
import { page } from "./api.ts";
import type { FeatureSettingsProps } from "./features.tsx";
import { FolderPluginRows } from "./plugins.tsx";

// ── Pages ────────────────────────────────────────────────────────────────────

export const pages: AppPage[] = [
  { id: "books", label: "Books", children: books_pages, view: (parts) => <BooksView parts={parts} />, settings: book_settings },
  { id: "history", label: "History", view: () => <HistoryView subtitle="The latest changes to books with their reads and journal, collections and follows." /> },
];

// The book search in the top bar.
export function use_chrome(): AppChrome {
  return { tools: <BookSearchBar /> };
}

// ── Settings ─────────────────────────────────────────────────────────────────

// The plugins installed in the folder of whichever host the page works on; a phone has none.
export function plugin_settings(props: FeatureSettingsProps): SettingsCategory[] {
  const { plugin_base, host, device } = page();
  if (!plugin_base) return [];
  const on_server = host === "web" || (host === "desktop" && !device);
  return [{
    heading: "Plugins",
    sections: [{
      id: "plugins",
      heading: "Plugins",
      hint: `Plugins from the ${on_server ? "plugins folder beside the server's database" : "plugins folder in this app's profile"}. They run with the app's full rights: install only ones you trust.`,
      content: <FolderPluginRows {...props} />,
    }],
  }];
}

// ── App ──────────────────────────────────────────────────────────────────────

// What the base app draws: the pages, the book search and the plugins under Settings.
export const app_pages = {
  app,
  pages,
  use_chrome,
  settings_categories: plugin_settings,
  // Keys and tokens for other services, such as Hardcover's, can go in a settings export when asked.
  exports_secrets: true,
  // The phone's cover downloads load only on the phone, so a browser never fetches them.
  phone_services: async () => (await import("./hosts/phone_covers.ts")).start_phone_covers,
} satisfies AppPages;
