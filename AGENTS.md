## Game Invariants

- Weapon/tower cells on player snakes must always be packed from the head toward the tail.
- Segment `0` is the head and must not hold a player weapon.
- The first weapon cell belongs on segment `1`, then segment `2`, then segment `3`, continuing head-to-tail.
- Movement, growth, shrink, damage, respawn, and pickup logic must preserve this invariant. Do not allow weapons to drift toward the tail while earlier body cells are empty.
- In `src/game/engine.ts`, use `compactWeaponsFromHead(player)` after snake shape mutations and before removing the movement tail.

## Controls

- The game supports 1-3 selected players from the start screen; do not assume `state.players.length === 3`.
- When only one player is selected, that player uses `WASD`.
- Green snake / P3 is controlled by physical numpad keys: `Numpad8`, `Numpad4`, `Numpad5`, `Numpad6`.
- Keep `KeyboardEvent.code` handling for P3 so numpad control works across keyboard layouts and NumLock states.

## Waves

- Wave progression is target-based, not score-based.
- A wave ends only after every queued enemy and static enemy tower for that wave has spawned and been destroyed.
- Wave 4 is the post-wave-3 boss wave and must include the `Nacht-Einhorn` boss as a required target.
- In wave 4, no additional enemy towers may spawn; only the boss can provide boss-wave pressure.
- Barriers are attackable hazards but do not count as wave-completion targets.
- `teamScore` is score/highscore only and must not advance waves by itself.
- "Neuer Wellen-Rekord" must be based on `wave > stored waveRecord`, never on whether UI text contains the word `Rekord`.
- Fruit spawn pressure should scale up with the selected player count.
- Strong enemy and tower kills can drop either weapon pickups or temporary power pickups.
- After each cleared wave, surviving snakes compress their tail into a reinforced block instead of only growing longer.
