# 2026-12-28: Blender moon maps

- Redrew the roads and pads of Lunar Gate and The Crater, then rendered both in Blender with road and pads painted in.
- Automatic pad placement lost Lunar Gate at every reward level: no pad covered two lanes. Placing them by hand between the lanes and at the hairpins fixed it.
- With the first tuning, auto-send was harder than waiting for the board to clear. Raising the countdown to 46 s and lowering the reward fixed that and put the map back at today's 55%.
- Re-recording the simulator reference rewrote every map's entry with newer log fields. Kept the old entries for the other maps, so they still show the simulator did not change.
- Added a check that a painted backdrop matches its map data, and broke the data to prove it notices.
