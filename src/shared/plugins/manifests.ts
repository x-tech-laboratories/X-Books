// Every bundled plugin's manifest, for the settings that hide their secret fields from other programs.

// ── Imports ──────────────────────────────────────────────────────────────────

import type { PluginManifest } from "@x-tech-laboratories/x-app/plugins";

import { book_catalog_manifests, book_file_manifests } from "../books/manifests.ts";

// ── Manifests ────────────────────────────────────────────────────────────────

export const plugin_manifests: PluginManifest[] = [...book_catalog_manifests, ...book_file_manifests];
