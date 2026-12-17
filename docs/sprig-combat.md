# Sprig: combat and game feel checklist

The working checklist for the combat, movement and presentation brief. Each item is marked:

- **[x]** done and tested;
- **[~]** partly done (the note says what is missing);
- **[ ]** not started.

"Tested" means a unit test, a bot or balance run, or a check in the running game, named against the item.

## What was already there (kept)

- **Movement:**
  - coyote time 120 ms, jump buffer 150 ms;
  - variable jump height (release to cut), apex hang while holding jump;
  - a harder bite when turning, with a skid;
  - knock-back on hurt; a fall into a pit returns Sprig to safe ground.
- **The Root Whip:**
  - one lash at a time, with four close weapons (Root Whip, Thorn Pike, Acorn Hammer, Cone-Mace Staff);
  - the vine swing from anchors;
  - seed platforms, burrowing, bark and living bridges.
- **Feel:**
  - pooled particles (capped at 260), hit-stop that takes the longest request rather than stacking, trauma screen shake;
  - squash and stretch, idle life;
  - comfort settings (shake, flashes, camera, background life).
- **Damage to Sprig:** only what foes throw, their shockwaves, root spikes and bramble thorns hurt. Walking into a creep does not.

## Phase 1: core gameplay

- [x] Movement:
  - heavier fall after letting go of jump: **tried and set back to 1×** (see the test log);
  - head-bump corner correction;
  - consistent fixed step (the world already steps at 1/120 s).
- [x] Dash (Shift): a ground dash and one air dash per jump, with a cooldown, a short invulnerability window and an afterimage.
- [x] Combat state machine in `combat.ts`, driven by data:
  - each attack has startup, active and recovery times, a damage multiplier, knock-back, stagger, a hitbox, lunge, cancel windows and follow-ups;
  - an input buffer, a combo window, protection against button mashing, and cancels.
- [x] Three-hit combo: Root Lash (1.0×), Returning Thorn (1.2×), Bramble Breaker (1.8×).
- [x] Directional attacks:
  - Rising Root (Up + X, launches);
  - Thorn Sweep (Down + X);
  - Piercing Vine (hold X, up to 2.2×, breaks shields and bramble);
  - Retreating Lash (back + X during a combo).
- [x] Aerial attacks:
  - Air Lash (slows the fall a little, less each time);
  - Skyward Thorn (a small lift on a hit);
  - Root Plunge (a fast drop and a landing shockwave that scales with the height of the fall, capped);
  - Thorn Bounce (a plunge hit bounces Sprig up, less each time).
- [x] Foe weight classes:
  - light foes launch and juggle, with less lift each time and a cap;
  - medium foes resist;
  - heavy foes and bosses are not moved.
- [x] Impact feedback:
  - hit-stop by weight (light 40 ms, heavy 75 ms, finisher 90 ms; never stacked);
  - directional kick on the camera;
  - ink and leaf bursts;
  - a whip trail and a distinct arc for each attack;
  - a different sound for each attack, with small pitch variation.
- [x] "Up also jumps" becomes a setting (off by default), so Up + X can aim.
- [x] Debug overlay (`?debug`): hitboxes, hurtbox, attack state, buffer, combo, frame rate and particle count.

## Phase 2: combat depth

- [ ] Named combos:
  - Uproot, Autumn Fall, Harvest, Seed and Thorn, Woodpecker, Running Briar, Crushing Root;
  - Thornstorm (the spell finishers), Last Leaf, Wild Growth, Root-Walker.
- [ ] Perfect dodge, with slow motion, an ink ring and a counter window.
- [ ] Parry: a well-timed lash turns parryable shots, which carry a visual cue.
- [ ] Seed Sling:
  - tap and hold (with a trajectory preview), Up + C, Air Down + C;
  - ammunition types.
- [ ] Style ranks, Bud to Ancient Root: diminishing reward for repeats, small capped bonuses, can be hidden.
- [ ] Optional damage numbers; a reduced-particles setting.

## Phase 3: signature mechanics

- [ ] Grapple (R): swing points, pulling foes and pulling Sprig to heavy ones, mechanisms, momentum on release.
- [ ] Optional traversal challenges that never touch the ground.

## Phase 4: visual polish

- [ ] Scarf with cloth physics (the original look stays selectable in the wardrobe), more idle and reaction poses.
- [ ] Environmental reactions to combat; camera emphasis on finishers; audio for surfaces and grapples.

## Phase 5: campaign polish

- [ ] Playable hunt opening; New Adventure on the title; objective fixes (Hunt-Master quest against Old Gnarl).
- [ ] Old Gnarl encounter rework: the doors in the fight, shockwaves to jump, stuck arms.
- [ ] Storybook sequences for Chapter 1; story pages in the journal.
- [ ] Training ground in Hollow Green; combat section of the journal.

## Phase 6: quality assurance

- [ ] Regression and balance (full duel), crowded-combat performance, all frame rates and window sizes.

## Test log

(Results are added as each phase lands.)

### Phase 1 (17 December 2026)

- **Unit tests.** `tests/sprig-combat.test.ts` has 27 tests. They cover:
  - the chain's multipliers (1, 1.2, 1.8) and its window;
  - mashing (presses that come too early are dropped, so the chain cannot be hurried) and the late buffer;
  - one hit per swing;
  - facing locked during a swing, with running cutting the recovery short;
  - Rising Root launching light foes but not heavy ones, and never moving a boss;
  - juggle decay and its cap;
  - the sweep's stagger;
  - a full Piercing Vine breaking bramble, and a short draw doing nothing;
  - the Retreating Lash;
  - the attack-choice order;
  - Air Lash hang falling off;
  - the plunge shockwave and its capped drop bonus;
  - Thorn Bounce and its decay;
  - Down + X diving rather than catching a vine;
  - the dash: its distance, cooldown and single air dash, dodging shots but not thorns, and waiting out a locked swing;
  - a fall resetting the fight state;
  - the corner correction;
  - the plain lash on ladders;
  - the ghost tape keeping the new bits.

  The whole suite passes: 271 tests. tsc is clean.
- **Descent gravity.** At 1.12× and then 1.08× after a release, the seed-bridge test came up about 20 px short of a gap. Every level is spaced for the old arc, so it stays at 1×, and the jump is unchanged. The other movement work stands: the buffered jump through attacks, the corner nudge (7 px) and the dash.
- **Balance duel** (`DUEL=1 N=3 … all casual`; the bot mashes X):

  | Run | Result | Times |
  |---|---|---|
  | Before Phase 1 | chapters 1–14 3/3, the Keeper 1/3 | |
  | First timings | every boss 3/3 | 7–15 s: about 30% more damage per second than the old lash, which made the bosses easy |
  | Retimed | | |

  The retiming:
  - longer recoveries for the second and third blows;
  - a later link point;
  - a buffer that only opens near the link;
  - weapons other than the whip pace by their old swing plus wait.

  The bosses then take about as long as before (10–43 s), and the Moth and the Keeper still cost the bot a life now and then. Damage per second under mashing is back to the old lash's, so the chain rewards timing (each third blow is 1.8×) rather than speed.
- **Browser** (`sprig.html?debug`, the Old Wood):
  - the chain runs Root Lash, Returning Thorn, Bramble Breaker;
  - Rising Root lifts a levy (shown as j1);
  - the dash greys the hurtbox for the dodge;
  - a drawn Piercing Vine reaches about 1.9 whip lengths;
  - no console errors.

  Frames are in `renders/combat-phase1/`, which is not tracked. A hit taken during the check turned out to be the area's two acorn turrets, not the combat.
- **Left for later phases:**
  - wall slide and wall jump (Phase 3, with the grapple);
  - perfect dodge, parry and damage numbers (Phase 2).
