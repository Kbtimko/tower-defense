# 2027-01-02: building from the side list (#130)

- The user reported it while the release PR for #129 and #125 was being prepared, so the release waits for this fix.
- Price: the side list's prices were fixed text in `index.html`. Only the tooltip and the dimming used the discount, and the test covered only those two.
- Placing: a tower stayed picked after it was placed, so the next press of the same button switched it off. The preview snapped from 60 px but the tap only counted within 22.
- Changed on purpose: a placed tower is no longer left picked for the next bay. One pick, one tower, as in the open-bay menu.
- Lesson: the device checks arm a tower and cancel it, then build from the open bay. They never built from the side list.
