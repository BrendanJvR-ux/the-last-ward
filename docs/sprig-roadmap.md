# Sprig: audit and phased roadmap

A plan for growing Sprig from a finished storybook platformer into a shareable, replayable indie game, without losing what it already is.

## 1. Audit: what exists today

**Engine.** About 6,000 lines of TypeScript. It uses Canvas 2D and Vite, and deploys to GitHub Pages.
- `world.ts` is a pure simulation, stepped at a fixed 1/120 s. Physics are frame-rate independent.
- Drawing is separate: `draw.ts`, `scenery.ts`, `bosses*.ts`, `chapters-art.ts`, `cape.ts` and `winelands.ts`.
- `main.ts` holds the loop, screens and events (sound, saves, banners).
- 181 Vitest tests and a balance toolkit (`tests/balance-sim`) cover the simulation.

**Movement.**
- Already in: coyote time (100 ms), jump buffer (120 ms), variable jump height (jump cut), separate ground and air acceleration, fall-speed cap (950), ladders, moving platforms and lifts, and a double jump (Scout path, Leaf Glide).
- Missing: skid and turn feel, apex hang, any look-ahead in the camera beyond facing direction, and every kind of presentation feedback (shake, hit-stop, particles, squash).

**Sprig.** Drawn in ink each frame: a protea head, a leaf cloak, a red scarf and gear.
- He has five forms (little, sprout, scout, knight, bloom) and visible armour, weapons and spell glow.
- Missing: idle life (breathing, blinking, looking around), a look that responds to his condition, and reactions.

**Content.**
- Hollow Green hub, 15 chapters, each with an objective and a boss, plus the Downs.
- Story, NPC talk, quests, a shop with 5 gear slots, a level-up path with growth upgrades, the journal and remappable keys.
- Every boss shares one state machine (stalk / spear / leap / horn / winded), tuned per boss with summons, shot kinds and rings.

**Saves.** `sprig.save` in localStorage, with field-by-field defaults on load. There is no explicit version number yet.

**Gaps against the brief.**
- No root-traversal abilities.
- No prologue: the game starts in Hollow Green.
- Bosses are one shared pattern with different tuning, and have no phases or set pieces.
- No challenge modes, sharing, corruption system, settings for motion or flashes, analytics, controller support or touch controls. (A d-pad overlay exists; check before rebuilding.)

## 2. Guiding rules

- Preserve the story, saves, gear, progression and art identity. Extend; don't rebuild.
- The simulation stays pure and testable. Effects that are only for show (particles, shake, squash) live in a render-side module and never change gameplay.
- Each feature ships behind tests, is checked in the browser, and is deployed only on request.
- The first five minutes matter more than more content.
- Never fake data: no invented rankings, players or statistics.

## 3. Phases

### Phase 1: core gameplay (done)

| Item | Status |
|---|---|
| Movement: coyote 120 ms, buffer 150 ms, apex hang, skid on turn-around | Done |
| Feel module (`juice.ts`): pooled particles (dust, leaves, ink), trauma-based shake, hit-stop, squash and stretch, landing compression | Done |
| Camera: velocity look-ahead and look-down while falling | Done |
| Comfort settings: shake, flashes, camera motion | Done |
| Sprig: about 20% larger on screen with an unchanged hitbox; breathing, blinking, looking around, a butterfly that comes to bother him, falling asleep, startled awake | Done |
| Sprig: condition looks (leaves wilt as hearts fall, half-shut eyes and trembling on the last heart, leaves dropping when low) | Done |
| Sprig: poses for running lean, skid, swinging | Done |
| Abilities: **Flower Bounce** (protea pads in the Old Wood and on the Mountain Road; hold jump to go higher) | Done |
| Abilities: **Vine Swing** (unlocked when Old Gnarl falls; knots in the Old Wood and on the Mountain Road; hold the whip to swing, momentum kept on release, a jump off it adds lift) | Done |
| Contextual prompts the first time a pad or knot is near, using the player's own keys | Done |
| Abilities: **Seed Platforms** (from the Pincushion; the root key plants a leaf under him in the air, one per jump and not refreshed by standing on a seed, or ahead and up on the ground; two at once, wilting after a few seconds) | Done |
| Abilities: **Root Burrow** (from the Burrow; down on soft soil goes under, safe from everything; jump pops him out unless something stands overhead) | Done |
| Abilities: **Protective Bark** (from the Wight; hold down on firm ground; slow, no jumping, thorns and shockwaves do nothing, shots glance off; about 3 s, then a short wait) | Done |
| Abilities: **Living Bridges** (from the Vine; at a root socket on a gap's lip the root key grows a bridge that holds, then crumbles from the root end) | Done |
| Touch: a down button and a root button | Done |
| Poses: climbing (limbs alternate), casting (arm raised), hurt (flung back), celebrating (arms up and a hop on a lantern, token, chest or boss) | Done |
| Poison and corruption looks | Waits for Phase 5 systems |
| Pads, knots, bridge sockets and soft soil under a thorn bed laid over chapters 3–15 from each level's own ground (`rootCourse` in areas.ts; `tests/balance-sim/roots.ts` lists them). None is ever needed to finish a level | Done; hand-placed set pieces come with the level work |

All seven root abilities now work, and each is taught by a one-time prompt where it is first useful. Phase 2's level work should still give each one a hand-built space in the chapter where it is learned, beyond the generic placement.

### Phase 2: first impressions (done)

| Item | Status |
|---|---|
| The prologue (`prologue.ts`, `chase-art.ts`): night in the Old Wood. Sprig wakes in a hollow; the hunt's horn; the great hound runs him down; a log to vault and two root-bridges whose planks fall once trodden on; a root-walker's seed teaches the seed platform; a ravine too wide to jump without it; the hound's leap falls short over the ravine; dawn and the lamps of Hollow Green, then down the bank into the first arrival. About 20 s for a perfect run, around a minute for a first-timer | Done |
| It plays on Begin for a brand-new save only, on a throwaway save (all writes go through `persist()`, which does nothing while it runs); nothing in it can kill Sprig (a bite or fall puts him back a little way, no hearts lost) | Done |
| Escape skips it once it has been seen; "Replay the prologue" in the journal, which returns to the journal | Done |
| The chase, crumbling planks and gifts are general simulation pieces (`w.chase`, `w.crumbles`, `w.gift`), ready for The Great Chase in Phase 4 | Done |
| Contextual prompts for each ability where it is first needed | Done in Phase 1 |
| Seven layers (far, fog banks, mid, near silhouettes, stage, motes, foreground fringe) with ambient life for every theme (`ambient.ts`): pollen, fireflies, falling leaves, dust, spray, salt glints, embers, small flocks. Budget: 28 motes, 4 fog banks, one painted strip; the fringe stays below every walkable surface in view. "Background life" (Full / Less / Off) in Controls, starting at Less under reduced motion | Done |
| Adaptive music (`audio.ts` intensity, `mood.ts`): explore, danger (a creep near, held 2.5 s), chase, boss and last heart, each with its own tempo, drum, bass line and muffling, switching on the beat. The tower game's music is unchanged | Done |

### Phase 3: signature encounter (done)

- **Done.** Old Gnarl fights in three phases (`BOSS_PHASES` in world.ts):
  - He roars at two thirds and at one third of his hearts, and can't be hurt while he roars.
  - Phase two: he tears his roots free, and root spikes burst up where Sprig stands, after 0.8 s of cracks.
  - Phase three: the canopy comes down, and acorns fall a little off from Sprig.
  - His look changes with each phase (thrashing roots, red eyes, a bare crown).
  - The balance bot now steps off cracks the way a player would. Gnarl: 8 wins out of 8.
- **Done.** "The Many Unfortunate Endings of Sprig" (`endings.ts`):
  - 16 comic endings, one for each way down, plus per-boss endings.
  - Each shows as a small card over the play and goes away at any key.
  - They are collected in the journal and kept in this browser.
- **Done.** Retries are immediate: on the step after dying, Sprig is back at the lantern and can move (tested). The card never blocks.

### Phase 4: shareable play (done)

- **Done.** Sprig's Trials (`trials.ts`), from the title screen:
  - **The Great Chase:** a course laid out from a seed (gaps, steps, logs, crumbling bridges, hops, sprints), with the hound behind.
  - **Proven courses:** the validator runs a bot through each course in the real simulation. A course the bot can't finish uncaught is never offered; the next variant of the seed is used. A test covers 30 seeds, plus a hound too fast to escape, which the validator rejects.
  - **Daily Escape:** the date is the seed.
- **Done.** Personal records, kept in this browser only.
- **Done.** Result cards:
  - an illustrated 1200x630 card;
  - Copy challenge link, Save the card, and Share… (Web Share, where the browser has it);
  - nothing is sent unless the player presses a button.
- **Done.** Challenge links (`?trial=chase&seed=…&v=1`) open the Trials with the challenge ready. Malformed links are ignored; links from another course version are flagged.
- **Done.** Clips: the run is recorded from the canvas (MediaRecorder, capped at two minutes) and saved only with "Save the clip". Where the browser can't record, the card stands in.

### Phase 5: campaign depth (this release done; boss phases continue)

- **Done.** The thorn, a corruption from 0 to 100% (`blight.ts`):
  - **What moves it:** falls feed it, as do bramble thorns that prick Sprig. Lanterns, a chapter's work and felled bosses ease it.
  - **Warnings:** every line it crosses (25, 50, 75) is announced with what it does and how to turn it back.
  - **Effects:** at 25% his leaf greys; at 50% he grows spurs and his whip strikes one harder; at 75% his eyes glow and he has one heart fewer.
  - **Reactions:** villagers greet him differently.
  - **Endings:** the last page reads one of four ways; the journal shows where the road is heading.
  - **Saves:** old saves load at 0%.
- **Done.** Secrets: a pressed flower in Hollow Green and each of the 15 chapters, kept off ledges that already hold a find. A Discoveries page in the journal gives hints for places visited.
- **Done.** The recurring hadeda: one feeds in 10 places. Startling each one is counted in Discoveries.
- **In progress.** Boss phases (shared `BOSS_PHASES` table):
  - done: Old Gnarl (three phases), the Burrow Mother (root spikes from half) and the Barrow-Wight (falling wisps from half), each still won 6 out of 6 or better by the balance bot;
  - not yet: the other 12 bosses, two per release.

### Phase 6: replayability (done)

- **Done.** New trials:
  - **One Leaf:** a single hurt or fall ends it.
  - **Weekly Trial:** a year-and-week seed.
  - **Boss Rush:** every boss already beaten, back to back, fought as Sprig is now, with one heart back between fights. A death ends it.
  - **Endless Ascent:** floor after floor to climb, each one screen tall (the renderer paints the stage one screen high), with a thorn rising faster on each floor. The climbing bot proves every floor; if no variant passes at a difficulty, an easier one is offered. Scored by floors.
- **Done.** Ghost Race: a best run's inputs are recorded (run-length coded, 10 courses kept) and replayed in a second world on the next run, drawn as a pale Sprig. A test proves a replay retraces the run exactly; the simulation is deterministic on these courses.
- **Done.** Feats and cosmetics:
  - 14 feats shown as wax seals, worked out from the save, the endings and the trial records (nothing is counted twice);
  - they unlock scarves (red, blue, gold, moss), crowns (daisy, acorn, thorn) and trails (petals, sparks), chosen in the wardrobe.
- **Done.** New Game Plus (from the journal once the Keeper falls): Sprig keeps his level, gear, leaves and finds; the story starts over; the wild has 40% more hearts on each round.
- **Done.** Chapter select: the Waystone opens from the title as well.
- **Done.** Speedrun timer (Controls, "Speedrun timer"): total play time on the save, a split for the current place, and the best time to the Keeper.

### Phase 7: commercial polish (done)

- **Done.** Gamepad support through the Gamepad API, in the standard layout:
  - stick or d-pad to run and climb, A jump, X whip, B sling, Y spell, RB roots, LB use;
  - Start pauses (or skips the prologue, or gives up a trial); Back opens the journal;
  - in the menus the d-pad moves focus, A presses and B goes back.
  - Not yet tried on real hardware: tested with a simulated pad in unit tests only.
- **Done.** Touch layout:
  - run buttons left or right, large buttons;
  - a Skip / Give up button for the prologue and trials;
  - a full-screen button.
- **Done.** High-contrast cues (off by default, on if the system asks for more contrast): hazards are ringed in yellow on black and Sprig has a white halo. Panels and focus outlines are stronger.
- **Done.** Versioned saves (format 2):
  - older saves migrate forward, and the original is kept once under `sprig.save.v1`;
  - every write keeps the save before it as `sprig.save.bak`;
  - a damaged save falls back to that backup, and a save from a newer build is loaded, never wiped;
  - Controls can save a copy to a file, load one back, and restore the backup.
- **Done.** Performance budget:
  - particles stay capped at 260 (pooled);
  - foes, leaves, shots, lanterns and other things off screen are culled from drawing;
  - if drawing averages over 12 ms for 3 seconds, the drifting background life is turned down. Play is never touched.
- **Done.** Playtest notes, local only (`sprig.metrics`, never sent):
  - time to first move, falls by place, places tried again, ability use, trials run;
  - shown in Controls, where they can be saved to a file or cleared.

## 4. Risks and limits

- **Art cost.** Everything is drawn by code in ink. New creatures and poses are code, so each one costs real work. Scope per release accordingly.
- **Balance.** New traversal must not trivialise the 15 chapters. The balance toolkit and bot should be extended with each ability.
- **Clip recording.** This depends on the browser (MediaRecorder with canvas capture). Safari support is partial, so a screenshot or result-card fallback is required.
- **Global leaderboards** need a backend. Until one exists, records stay local, by design.
