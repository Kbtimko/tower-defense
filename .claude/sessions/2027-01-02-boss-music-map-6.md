# 2027-01-02: boss music on map 6 (#125)

- #212 (#129) merged by the user.
- The user picked moving `boss-mid` to map 6 over a new cue on map 5.
- The fault went unnoticed because the old test handed map 5 a titan that its waves never send. The new test reads the real waves for every boss track.
- Browser check lesson: after leaving a level `window.__game` is null, so keep a reference to its sound manager; and wait for the expected tracks, since WebKit decodes them seconds later than Chromium.
