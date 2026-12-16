// A library's stored grid size, for its settings and its grid.

// ── Imports ──────────────────────────────────────────────────────────────────

import { media_grid_sizes, type MediaGridSize } from "@x-tech-laboratories/x-app/web/react/media";

// ── Grid size ────────────────────────────────────────────────────────────────

// A stored grid size, or medium when it is none.
export function grid_size_of(value: unknown): MediaGridSize {
  return media_grid_sizes.find((size) => size === value) ?? "medium";
}
