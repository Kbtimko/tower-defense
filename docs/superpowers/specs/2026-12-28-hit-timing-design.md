# Hits timed to the new animations

**Why.** Damage, sound and sparks fired on the first frame of a swing, while the weapon was still drawn back. The blow then landed on screen with nothing happening.

**Rule.** Damage keeps its exact timing, so balance and the simulator are untouched. The picture moves instead: the swing starts early, so its contact frame meets the damage.

- `hit` in the art tables is the contact frame, counted from 0: people 1, enemies 3, brute 5.
- `EntitySprite.windUp` is how long before the damage the swing must start. `land()` shows the contact frame when the damage is dealt, cutting to it if there was no wind-up (the first blow on a new enemy).
- A blocked enemy deals steady damage, so it has no beat to meet. `takeBlow()` reports its contact frame once per swing, and the scene draws a bite, or dust for large enemies.
- Hero blows show on the enemy: `HERO_STRIKE_FX`. Vex's bow draws a streak from the bow; the hit stays instant.
- Animations run at game speed: twice as fast at 2x, still during a hit-stop. Death effects follow the same speed.
- Large bodies throw debris when they hit the ground (400 ms). The titan falls more slowly, so its body is still there for the last blast (900 ms).

**Not changed.** Towers and the sentry already recoil on the shot. Vex aims through three views, so the drawn arrow can point a little away from the streak.
