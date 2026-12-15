// X-Books' work beside its calls, which the web server and the desktop daemon both run: the plugins installed in their
// folder, the covers downloaded as their addresses change and the releases looked for by the authors and series
// followed. The server alone sends the book alerts, so each is sent once.

// ── Imports ──────────────────────────────────────────────────────────────────

import { load_plugin_folder } from "@x-tech-laboratories/x-app/plugin_folder";
import type { HostContext, HostServices } from "@x-tech-laboratories/x-app/app/services";

import { keep_checking_releases } from "../shared/books/schedule.ts";
import { cover_file_methods } from "../shared/cover_files.ts";
import { keep_fetching_covers } from "../shared/covers.ts";
import { use_folder_plugins, type MediaPluginApi } from "../shared/plugins/host.ts";
import { app, type MediaMethods } from "../shared/store.ts";
import { send_book_alerts } from "./book_alerts.ts";

// ── Services ─────────────────────────────────────────────────────────────────

export interface MediaServicesOptions {
  // Whether the scheduled release checks and cover downloads run; on unless false, as in a test.
  schedules?: boolean;
}

// Plugins the user installed in the folder, each run with the app's full rights; their store side joins every plugin
// host, and the page imports their web side.
async function load_plugins(folder: string | null): Promise<void> {
  if (!folder) return;
  const loaded = await load_plugin_folder<MediaPluginApi>(folder, "store");
  use_folder_plugins(loaded.plugins);
  for (const problem of loaded.problems) console.warn(`plugin ${problem.name}: ${problem.problem}`);
}

export function media_services(options: MediaServicesOptions = {}): (context: HostContext) => Promise<HostServices> {
  return async (context) => {
    await load_plugins(context.plugins_folder);
    const schedules = options.schedules !== false;
    const announce = (): void => context.announce();
    // The schedules' calls, whose writes the pages hear of from on_ran rather than one by one.
    const methods = (): MediaMethods => app.bind_methods(context.database, () => undefined) as MediaMethods;

    // Covers kept on every device; a write may have changed a cover's address, so the covers are looked at again soon after.
    const covers = schedules && context.files ? keep_fetching_covers({ database: context.database, store: context.files, on_change: announce }) : null;

    const stops: (() => void)[] = [];
    if (schedules) {
      // Each book found is announced once, by the server; a desktop only shows it.
      stops.push(keep_checking_releases(methods, announce, context.kind === "server" ? () => send_book_alerts(methods()) : undefined));
    }

    // The kept covers an export carries, where this host keeps them as files.
    const files = context.files;

    return {
      ...(files ? { tables: { cover_files: { methods: cover_file_methods(files) } } } : {}),
      after_change: () => covers?.soon(),
      // A restored database may name other covers, so they are looked at again.
      after_restore: () => covers?.soon(),
      stop: () => {
        for (const stop of stops) stop();
        covers?.stop();
      },
    };
  };
}
