---
name: custom-icons
description: >-
  Create, curate, and evolve first-class `kind: "icon"` (Tier 1) Artifacts and
  project icon sets in vibit. Animate individual SVGs with named entrance, hover
  and click states, forge multi-style icon grids, review candidates
  with stroke-weight diagnostics, respect per-icon `locks.items`, link `@alias/name`
  slots via `update_artifact_refs` with atomic `423`-guarded canvas sync, and
  export SVG/PNG packs across Antigravity and Codex.
---

# Custom Icons (`kind: "icon"` · Tier 1 Artifact & Forge)

Create and maintain dedicated **`kind: "icon"` Artifacts** (opened in Desktop's native **`IconWorkbench`**) as well as backwards-compatible project icon libraries (`projects/<projectId>/icons/`), using the connected AI host for reference-grid image editing and local Studio tools for deterministic slicing, vectorization, candidate comparison, and atomic canvas sync.

## 1. Artifact Model & Tiered References (`Tier 1`)

- **Dedicated `kind: "icon"` Artifact**:
  - Persists structured `icon-artifact.json` (`style`: `outline | solid | chunky | duotone | clay`, `revision`, icons map with `current`, `previous`, `history`, and pending candidate versions) plus `ArtifactSummary` (`{ kind: "icon", style, count, revision, pendingCandidates?, previewSvgs? }`) via `icon_artifact_op`. Never call HTML-only `upsert_artifact` on an `icon` artifact (`400 UNSUPPORTED_ARTIFACT_KIND`).
  - Non-destructive legacy compatibility: existing `projects/<projectId>/icons/` sets remain intact and can be imported into a first-class `icon` artifact without deleting legacy files.
  - **Outbound `refs` (Tier 1 → Tier 0)**: An `icon` artifact may optionally reference **at most 1** `kind: "palette"` artifact via `update_artifact_refs` (e.g. for duotone `--icon-accent` and primary stroke tokens).
  - **Inbound `refs` (Tier 1 → Tier 3 `design-system` / Tier 4 `design`)**: Link one or more `icon` artifacts (each with a unique `alias`, e.g. `alias: "nav"` or `"brand"`) to a `design-system` or `design` canvas via `update_artifact_refs` (`Direct Ref > Transitive DS Ref > Built-in` Lucide/Heroicons).

## 2. Inspect, Scope & Respect Locks

1. Resolve `projectId` and inspect `get_project_state` / `get_artifact` (when updating an existing `kind: "icon"` artifact) or `icon_artifact_op` with `op: "list"`. Reserve `op: "import-legacy"` for migrating existing project icons.
2. **Per-icon Lock Guard (`locks.items` & `meta.locked`)**:
   - Check `meta.locked` and `locks.items` on the `icon` artifact. Never regenerate, overwrite, or re-select an icon whose `name` is listed in `locks.items` (`423 Locked`); ask the user to unlock that icon in **vibit** `IconWorkbench` first.
3. Name icons consistently (`custom:assistant`, `lucide:calendar`, `heroicons:bell-solid`). In HTML canvases, author managed slots as empty `<span data-ae-icon="@alias/name"></span>` (or `<span data-ae-icon="lucide:calendar"></span>` for unprefixed/built-in icons), sizing via wrapper `font-size` / `color` and `--icon-accent` for duotone secondary layers. Keep accessible labels on interactive buttons.

## 3. Prepare & Forge Candidate Grids

1. Call `set_canvas_activity` (`{ projectId, artifactId, phase: "working", message }`) when actively updating an open workbench or canvas.
2. Call `icon_artifact_op` with `op: "prepare"`, `projectId`, `artifactId`, `style` (`outline`, `chunky`, `solid`, `duotone`, or `clay`), optional `brief`, and row-major `cells` (up to `16` cells, or `9` for `clay`, one style per sheet):
   - **Extending or single-icon `/design-comments` regeneration**: Include `3–4` approved sibling icons with `reference: true` to anchor stroke weight, corner radius, and optical density, followed by only the unlocked target editable icon(s) (or `2–3` repeated cells with contrasting briefs to propose options). Reference cells are excluded from returned candidates.
3. Edit the returned `gridPath` using the current host's reference-image generation tool (Antigravity `image-generator` or Codex image tool) with the returned `prompt`, preserving square dimensions and cell guide lines. If the active CLI session has no image-editing tool, hand `gridPath` and `prompt` cleanly to the user to resume with the same `jobId`—never fabricate or pass back an unedited template.
4. Compile the generated image via `icon_artifact_op` with `op: "compile"`, the same `projectId` and `artifactId`, returned `jobId` and local `imagePath`. Compilation stores candidate versions (plus optional `adjusted` `+addedWidth` stroke-matched variant when median stroke weight drifts `> 10%`) **without** auto-overwriting approved icons.

## 4. Candidate Review, Selection & Atomic `423`-Guarded Canvas Sync

- **Present candidates clearly**: Show compiled preview comparisons (`Current` vs `Candidate Option` vs optional `Heavier +addedWidth` across `16 / 20 / 24 / 48px` on light & dark surfaces) and surface any stroke-weight warnings in the user's language before promoting a choice. Users can also review and approve candidates interactively inside Desktop **`IconWorkbench`**.
- **Approve / Rollback (`icon_artifact_op`)**: Once approved (or when creating a fresh greenfield set requested directly), use `op: "history"` and `name` to inspect stored versions, then `op: "select"` and `changes: [{ name, versionId }]` with `expectedRevision` optimistic concurrency (`409` on stale revision; `null` restores built-in default; prior `versionId` rolls back from `history`), update `icon-artifact.json` + `summary` (`previewSvgs` up to 8 icons), and call `open_artifact` (`{ projectId, artifactId }`).
- **Inline SVG Snapshot & Atomic `423`-Guarded Canvas Sync**:
  - Linked `design` canvases embed self-contained inline SVG snapshots inside `<span data-ae-icon="@alias/name">` at `lastSyncedRevision` so HTML canvases work 100% offline.
  - When an upstream `icon` artifact's `revision` advances, Desktop displays an outdated-ref sync prompt (and you can apply updates via `icon_artifact_op` with `op: "sync-canvas"`, the icon `artifactId`, `targetArtifactId` of the consumer canvas, `expectedRevision` and `expectedUpdatedAt`).
  - **Zero partial sync on locks**: If **any** targeted `[data-ae-icon]` slot on the target `design` canvas resides inside a locked frame (`locks.frames`) or locked element (`locks.elements`), sync aborts **atomically with `423 Locked`** rather than partially mutating the canvas. Report which frame/element is locked and keep the approved icon revision safely stored in the `icon` artifact.
- Export approved SVG/PNG packs to ZIP when requested. Existing `icons.json` and static files stay intact. Animated sets also include `animations.json` and standalone SVGs under `animations/` that play once on load. Do not mutate a linked codebase's source files unless explicitly asked.

## 5. Animate an approved SVG

1. Read the icon set, locks and revision. Inspect `icons[name].svg` and `icons[name].animationsByVersion?.[current]`. Keep the approved drawing intact. A new drawing starts without clips. Restoring a drawing restores its own clips.
2. Design the motion for the icon's meaning and the requested states. Give each clip a stable lowercase slug and a short action label in the user's language, e.g. “书册起伏” or “扇形开合”. Use separate clips for entrance, hover and click feedback when appropriate. Multiple alternatives for a trigger are allowed. Avoid adding unrelated variants.
3. Use the approved SVG as a whole or split its paths into moving parts. Keep holes with their outlines. If a pose reveals unseen surfaces, request all required full parts, cutouts and missing poses in one reference-based image pass using the host image tool. Trace them into SVG paths, align pivots and check small sizes. Never submit script, CSS, raw SVG markup or URLs as animation fields.
4. Send `icon_artifact_op` with `op: "update-animations"`, project and artifact IDs, the current `expectedRevision`, and `animationChanges`. Supply one entry per name. The whole batch commits once. Merge by clip id, preserve unmentioned clips, and use `removeIds` only for explicit removals. On 409 re-read before retrying. Respect 423 locks.

```json
{
  "op": "update-animations",
  "projectId": "demo",
  "artifactId": "nav",
  "expectedRevision": 2,
  "animationChanges": [{
    "name": "custom:book",
    "animations": [
      {"id":"arrive","label":"轻盈入场","trigger":"enter","durationMs":460,
       "layers":[{"frames":[{"at":0,"y":4,"opacity":0},{"at":0.7,"y":-0.5},{"at":1}]}]},
      {"id":"press","label":"按压回弹","trigger":"click","durationMs":340,
       "layers":[{"origin":[12,12],"frames":[{"at":0},{"at":0.3,"scale":0.8},{"at":0.75,"scale":1.06},{"at":1}]}]}
    ]
  }]
}
```

- Use 1–24 ordered layers per clip, 100–10000 ms and up to 16 clips per version. Omit `path` on one layer to use the approved artwork. Otherwise supply SVG path data in the original viewBox. `paint` can be `primary`, `accent`, `stroke` or `cutout` (subtract from earlier layers). `strokeWidth` sets the line width. Filled shapes use even-odd winding.
- Each layer has 2–60 frames with strictly increasing `at` from 0 to 1. Specify `x`, `y`, `rotate` (degrees), `scale`, `opacity` as needed. Omitted values mean identity at that frame. `origin` defaults to the viewBox center. A morph needs compatible SVG `d` commands on every frame of its path layer. Finish at the static drawing. Check the join by scrubbing.
- To bind a linked canvas slot, add e.g. `<span data-ae-icon="@nav/custom:book" data-ae-motion="arrive press"></span>` and sync the canvas. List at most one ID per trigger, separated by spaces. Omit the attribute for static use. If a selected clip no longer exists, update the binding before syncing. Interactive SVGs need pointer events. Keep normal controls accessible independent of motion.
- Open the icon set for review. The Animated filter shows icons with clips. Choose a tile and compare named states with the static drawing in the inspector. Automatic previews honor reduced motion. Manual playback, half speed and timeline seeking are available.
