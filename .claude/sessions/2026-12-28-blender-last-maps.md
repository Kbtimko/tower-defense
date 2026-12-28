# 2026-12-28: last three Blender maps

- Redrew and repainted maps 6, 9 and 10, so all ten maps are now Blender art with their own road.
- Homeworld's approved sketch could not be won; an extra lap and an exit on the left fixed it.
- Learned: tune the countdown against `matchesBefore` for both strategies, not just the best one. A sweep of the best strategy alone passed two settings the test rejects.
- Learned: scenery helpers in `terrain.py` must not draw random numbers on maps that do not use them, or finished maps render differently.
- Tests that borrowed "the first unpainted map" had none left; they now switch one over.
- Left for the user: deleting the replaced backdrops of maps 6, 9 and 10 (a safety check blocked it).
- Next: icons.
