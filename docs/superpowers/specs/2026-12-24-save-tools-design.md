# Save tools (#109)

Approved under the `[auto]` tier. Backlog text: "reset, export and import in Settings. Progress lives only in localStorage."

## Why
Clearing browser data, changing phone or installing to the home screen loses everything, and a tester (#114) cannot start over without developer tools.

## What exists (checked 2026-12-24)
- `SaveManager` keeps one JSON envelope (version 5) under `lastlight_save`. Three instances share it and re-read before each use. `_normalize` trusts field contents: it does not clamp stars or filter upgrade ids.
- Settings opens only from the map screen (`MapSelectScene._bindSettings`). On landscape phones it is a two-column grid that must stay usable at about 340 px high; it already scrolls.
- Scenes and the audio manager copy save values at start, so a changed save needs a fresh boot.

## Design
**What moves:** progress only: map stars, best records, upgrades, stats, selected hero, seen story beats. Settings (volume, motion, graphics, auto-send) belong to the device: they are not exported, and neither import nor reset changes them.

**Save code:** `LL1.` followed by base64url of the progress JSON (UTF-8), with the envelope `version`. Text, not a file: it pastes between Safari, a home-screen copy and another phone.

**Decoding** strips all whitespace, then returns either a clean progress object or a reason. Nothing from the code reaches storage unchecked:
- not `LL1.`, not base64, not JSON, or longer than 20,000 characters: `invalid`
- `version` above the current one: `newer`
- stars: 10 entries, each an integer clamped to 0-3, else `invalid`
- upgrades: known ids only, no duplicates; stats: known keys, finite and at least 0, otherwise 0
- records through `sanitizeRecord`; hero: a known id, else `rael`; story beats: only `true` values, only ids matching `/^[a-z0-9_]{1,64}$/i`

**Settings panel, new "Progress" block** with three buttons and one status line (`role="status"`):
- **Copy save code:** shows the code in a text box, selected, and copies it. Status: "Copied. Paste it on your other device." If the clipboard is refused: "Copy the code above."
- **Load save code:** first press opens the empty text box. Press again with text: a bad code says "That code is not valid." or "That code is from a newer version of the game."; a good one says "This has N stars on M maps and replaces your progress." and the button becomes "Replace progress".
- **Reset progress:** first press says "This erases all stars, upgrades and records." and the button becomes "Erase everything".
- A second press on an armed button acts, then reloads the page. Editing the text, pressing another button, or closing the panel disarms it. An armed button uses the danger style. A confirming press within 500 ms of arming is ignored, so a double-click cannot erase a save.

The map button that opens Settings is renamed from "Audio" to "Settings", or players would not find this.

## Approaches
1. **Text code with copy and paste (chosen).** Works everywhere the game runs, including the itch iframe's text box when clipboard access is blocked.
2. File download and upload: awkward on iPhone and in home-screen copies.
3. Cloud save: accounts, a server and a privacy policy.

## Non-goals
Cloud sync, several save slots, exporting settings, cheat protection (a code can be edited; it is a single-player game).

## Edge cases
- Same code loaded twice, or a code with line breaks added by a chat app: works.
- Storage full or blocked while importing: the old save stays, the status says "Could not save on this device.", no reload.
- A fresh save exports and imports as zero stars.
- Keyboard events in the text box must not trigger game keys; Escape still closes the panel.
- Phones: controls at least 44 px, text at least 11 px, panel scrolls rather than overflowing.

## Done when
In a real browser, on desktop and phone sizes: a code copied from one profile loads in a clean one with the same stars, upgrades and records and the clean one's own settings; reset returns to map 1 with settings kept; a bad code changes nothing.
