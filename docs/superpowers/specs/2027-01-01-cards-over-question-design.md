# An open info card covers "Abandon level?" (#129)

## The fault
`_showConfirmExit` leaves the enemy and hero cards open. They sit at z-index 40, the question at 31. Measured on the released build with a card open mid-board when Exit is pressed: 34-43% of the question is covered on a 1280x720 desktop, 60-63% at iPhone size, including both answers.

## Approaches
1. **Close the cards when the question opens (picked).** `_openSettings`, `_openCodex` and `_showResults` already do this.
2. Raise the question above the cards. Rejected: the card would stick out around the box, and the box would have to be re-stacked against Settings and the Codex.
3. Reopen the card after Cancel. Rejected: Settings and the Codex don't, and a tap brings it back.

## Design
In `_showConfirmExit`, after `_closeRadial()`, call `this.inspector?.dismiss()` and `this.inspector?.hidePeek()`. Nothing else changes.

## Edge cases
- Pinned enemy card, pinned hero card, and a hover or long-press card: all closed.
- No card open, or a scene with no inspector: the question still opens.
- Level already won or lost: still a no-op, so the cards are left alone.
- A level already paused: cards are closed and the scene is not paused twice.
- Cancel: the game resumes and a tap opens a card again.

Not covered: reopening a card while the question is up. The scene is paused, so the board takes no taps.
