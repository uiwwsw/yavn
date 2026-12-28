# YAVN — Visual Novel and Story RPG Game Maker

[한국어](README.md) · [Play demos](https://yavn.vercel.app/en/) · [Creator guide](docs/DEVELOPMENT_GUIDE.en.md) · [Contributing](CONTRIBUTING.en.md) · [Add a game](docs/ADDING_A_GAME.en.md)

Make choice-driven browser games with YAML scenes, dialogue, branching choices, state and inventory. Add characters, music, video and Live2D, then package your game as ZIP and play it in the browser. YAVN is a narrative engine, not a 3D combat or tile-map editor.

## Features

- YAML V3 with separate global config, shared assets and chapters.
- Visual novel presentation, character direction, music and cinematic effects.
- Story RPG progression through choices, state and inventory.
- Numbered investigation targets, evidence review within choices, and explicit music stops. See the [creator guide](docs/DEVELOPMENT_GUIDE.en.md#narrative-and-presentation) for YAML examples.
- Phone messenger scenes (`say.channel: message`) with chat threads, photos and clips, and a messenger's yellow unread count beside a bubble (`say.unread: true` or a group's number). See the [creator guide](docs/DEVELOPMENT_GUIDE.en.md#unread-counts-on-phone-messages-2026-11-25).
- Chapter story maps, discovered paths and replay checkpoints.
- Always-on autosave, three manual slots with scene previews, portable save backups, and a notice when a new version is deployed.
- Automatic location/story-time labels on background changes, with reusable metadata and per-transition text/visibility overrides. See the [creator guide](docs/DEVELOPMENT_GUIDE.en.md#automatic-location-and-story-time-labels).
- Locked but visible options (`choice.options[].requires` / `choice.options[].lockedText`) for options that show a reason when clicked but remain non-selectable until a condition is met.
- Korean and English launcher/engine controls; catalog language labels, search and filters.
- Browser demos with per-game public search pages and language metadata.

## Development

Use Node 22.13+ and pinned pnpm. Run `pnpm install`, `pnpm dev`, `pnpm test`, then `pnpm build`. Follow the workspace SSD rules when applicable.

Start with [sample.yaml](sample.yaml) and complete game packages in `public/game-list/`. See the English guide for packaging and language declarations, and the [Korean reference](docs/DEVELOPMENT_GUIDE.ko.md) for the detailed DSL. Interface language does not translate creator-authored story content. Only declare languages actually available in a game.

## Contributing and adding games

See [CONTRIBUTING](CONTRIBUTING.en.md) for setup, collaboration, validation and PR review. Follow [Add a game](docs/ADDING_A_GAME.en.md) for a runnable starter and catalog submission. ZIP upload runs locally; public listing requires review, merge and deployment.

Use [the scene continuity guidelines](docs/DEVELOPMENT_GUIDE.en.md#scene-continuity) when staging a cut, moving between times or places, or introducing a character.

The [Korean horror demo](https://yavn.vercel.app/en/game-list/signal/) lets you test two voices over a train intercom. Listen to Jin’s voiced lines or follow the captions. A knock shared by the sisters becomes a way to test what is behind the door. Player auto-advance waits for voice playback. Use `assets.backgroundFocusX` to frame each shot on narrow screens. New inventory items trigger a brief visual and sound. Use `pickup`, `move`, `nextDay`, `inspect`, `confirm` or `knock` in a sound action or dialogue without supplying an audio file.

## Production hosting

Vercel installs and builds `main` directly and serves `dist/`; automatic branch previews are disabled. Keep the existing public origin so browser saves remain accessible. Manage retained output with Vercel’s [Deployment Retention Policy](https://vercel.com/docs/deployment-retention). Docker Compose is an optional local runner and does not serve the production Vercel address.
