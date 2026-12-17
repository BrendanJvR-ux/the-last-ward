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

- [x] Named combos, as data in `style.ts`. Each step must land within 1 s of the one before (0.45 s after a dash). These sequences are my own reading of the names:

  | Combo | Input |
  |---|---|
  | Bramble | X, X, X |
  | Uproot | X, X, Up + X |
  | Harvest | Down + X, Up + X |
  | Autumn Fall | Up + X, jump, X, Down + X |
  | Wild Growth | Up + X, jump, Up + X |
  | Woodpecker | X three times in the air |
  | Root-Walker | three Thorn Bounces |
  | Crushing Root | plunge, then Down + X |
  | Running Briar | Shift, X, X |
  | Seed and Thorn | C, then a Piercing Vine |
  | Last Leaf | Retreating Lash, then C |
  | Thornstorm | X, X, then a damaging spell |

  Only blows that land count, and swinging at the air names nothing. No combo is needed anywhere in the game.
- [x] Perfect dodge: something that would have hit Sprig meets him inside a dash's dodge (once a dash). Its effects:
  - slow motion for 0.45 s at 35%, which can be turned off;
  - an ink ring;
  - the dash's wait is given back;
  - a 0.9 s counter window in which his next blow does 1.5×.
- [x] Parry: a live swing that meets a parryable throw sends it back faster, at the nearest foe or boss ahead, for 1.5× his blow.
  - Parryable shots carry a turning gold glint; a shot already sent back trails a green ring.
  - Stones, wisps, brine, coal, runes and brands cannot be parried.
- [~] Seed Sling:
  - **Done:**
    - a tap throws at once;
    - Up + C throws nearly straight up;
    - Down + C in the air throws down and ahead with a hop, once a jump;
    - held past 0.22 s, the sling is aimed: Up and Down tilt it, a dotted arc shows where the seed will fly, and Sprig walks at half pace;
    - on release, an aimed seed flies 1.3× faster for 2× damage, with a longer wait after.
  - **Not done:** separate ammunition types. For now the five ranged weapons (sling, slingshot, blowpipe, boomerang, bow) are the only different kinds of shot.
- [x] Style ranks: Bud, Sprout, Bramble, Thicket, Old Oak, Ancient Root.
  - Each move is worth less while it repeats among the last six, so mashing one move stays near Bud and mixing climbs.
  - The meter drains after 2.5 s without a blow, and a hurt drops a whole rank.
  - The reward is extra sap for felled creeps, at most +20%.
  - The rank and combo names can be hidden.
- [x] Damage numbers (off by default) and a "Fewer" particles setting (rings stay).
  - A system set to reduced motion starts with fewer particles and no slow motion.

## Phase 3: signature mechanics

- [x] Grapple (R or O; LT on a pad; a touch button), reach 300 px, in line of sight, with a short wait after a miss:
  - **knots:** he swings from them, even from the ground, reeled in to the vine's length while the button is held; letting go keeps his speed. Needs the vine, as before;
  - **light creeps:** yanked to him and staggered;
  - **heavy creeps and bosses:** pull him to them; he stops beside them with a little hop, ready to strike, and they never move;
  - **latches:** the iron ring on a bramble gate hauls the gate up (the Long Tunnel's gate);
  - **dropped leaves and nectar:** pulled in;
  - it counts in combos (a "hook" token) and is recorded on ghost tapes.
- [x] Wall slide and wall jump (moved here from Phase 1). Pushing into a tall wall in the air slows the fall; jump kicks him up and away and gives back the air dash. Kicks must alternate sides until he lands, so one wall can't be climbed but a narrow chimney can.
- [x] Optional traversal challenge: a "line of knots" in 8 of the 14 chapters from Chapter 2 on. It is four knots over a gap or a floor, and a ring at the end; crossing without touching the ground gives sap (8 × chapter), once per chapter. A line is only placed where a simulated crossing in the real level gets through. Levels with no such spot have none: Mountain, Tunnel, Vlei, Pass, Light and Gorge, as well as the Old Wood.
- [x] Hints the first time each comes up; grapple line, target corners, latch and ring art; sounds and particles for each.

## Phase 4: visual polish

- [x] Scarf as cloth (`cloth.ts`): a short Verlet chain pinned at his neck. It drapes down his back at rest, streams behind at a run, flies up in a fall and swings across when he turns, in the colour of any feat scarf worn. The original drawn flutter stays in the wardrobe ("Scarf moves: flowing / classic"); ghosts and portraits keep the drawn one.
- [x] Reaction poses, on top of the existing idle life (breathing, looking about, the butterfly, sleep):
  - **ready:** feet set, hand up, near a creep or a boss that is up; he doesn't doze then;
  - **whoa:** a startled lean back after a perfect dodge;
  - **proud:** chest out, hand on hip, after a named combo (in place of the old arms-up cheer).
- [x] The ground answering a fight (`stir.ts`): living grass blades in green levels. They part around Sprig and lean with him as he runs, and are thrown flat by heavy blows, plunges, hard landings, boss stomps and a boss's fall, then spring back. Heavy blows near a tree shake leaves out of it. Drawn still when background life is off.
- [x] The camera leans in on finishers: a named combo 6%, a third chain hit 3.5%, a parry 5%, a long plunge 4%, a boss's fall 10%. It comes in quickly and eases out, is kept off the screen's edges, and is halved by the "less camera" comfort setting.
- [x] Footsteps by surface (`surface.ts`): earth and grass, stone, wood (ledges, planks, rafts, bridges and rooms), wet ground and salt-pan sand, with landings louder. The grapple's line creaks as it reels in. (The grapple's other sounds came in Phase 3.)
- [x] Debug overlay: grapple, wall, pose, zoom, surface and live grass pulses.

## Phase 5: campaign polish

- [x] **The opening escape** (`prologue.ts`). The prologue was already a playable run from the hunt, skippable and replayable from the journal. It now also teaches the new moves in order:
  - running and jumping;
  - the Root Whip, on a levy the hunt left behind and on a bramble wall across the path (two lashes);
  - the grapple, on a hunters' hook-knot over the ravine, which works before Sprig has the vine.

  Captions name the keys as the player has bound them. The run ends in Hollow Green as before. It follows the brief's order (chase, jumps, whip and a first foe, grapple escape) but is not timed to its exact 15, 45, 90 and 120-second beats.
- [x] **The title** reads **New Adventure** when there is no save yet, and **Continue** otherwise.
- [x] **Objectives.**
  - The first objective is the first chapter. In Hollow Green the HUD names the next chapter and which way to go ("west from the mill" for the Old Wood, the Waystone after that), and a gold arrow marks the way.
  - The wizard no longer hands out the Hunt-Master quest until the Downs are open. Before then he points to the next chapter and calls the Hunt-Master "a fight for later", so the two objectives no longer clash.
  - The Waystone is kept as it was.
- [x] **Old Gnarl** (`world.ts`, drawn in `bosses.ts`).
  - He **rises** out of the millrace, with roots and branches bursting from the ground, and can't be hurt until he is up.
  - His **slam** is telegraphed: the arm goes up and shakes while a crack marks where it will land. Then shockwaves run both ways (jumpable).
  - The **arm sticks** in the bank for 2.6 s (2.1 s when he is angry). He is open to blows, and the numbered door on his back (11, 12, 13) hangs loose beside the arm, glowing.
  - **Whipping the door frees it.** Each door freed is a third of him; other blows can't carry him past the next door. The door falls and becomes a ledge to stand on, and the fight moves on: his roots tear free, then his canopy comes down.
  - **The third door ends it**: he sits down hard, his eyes close and he weeps. His defeat line now says so.
- [x] **Storybook** (`storybook.ts`).
  - Chapter 1 opens with six moving pictures: the loaf knocking, the Miller's knife, the trout and the brass number, Mistress Heron turning it over, Sprig knowing the lane, and the night of the flood. Then a title card.
  - Every caption is the chapter's own sentence, unchanged (a test checks this).
  - Any key, click or pad button skips it. It plays once, on first coming home to Hollow Green, and can be watched again from the journal's Story pages.
- [x] **Story told in order.**
  - Each chapter's pages are split into an opening and a conclusion. Before its boss is down only the opening shows, with a note that the rest is written as you play. A few seconds after the boss falls, the closing pages open ("how it ended").
  - The journal has a **Story pages** section: every chapter read so far, as much of it as has been played, and the storybooks to watch again.
- [x] **Training yard** (`yard.ts`), through a gate in Hollow Green.
  - Four dummies: a post, an armoured one that turns its shield to Sprig, a light one to launch, and one that paces.
  - A slow bramble tower for parries and perfect dodges, and two knots over a gap for the grapple.
  - Dummies take blows but never fall or strike back, and Sprig's hearts are kept full.
  - A board shows damage per second (over 5 s, and the best), the total, the longest chain, perfect dodges, parries, the last combinations landed and the last ten buttons pressed, with seven drills that tick off.
  - Backspace sets it all back. Walking west leaves.
- [x] **Combat section of the journal.**
  - Every attack with its input, damage multiplier, effects (launches, trips, finisher and so on) and purpose, beside a small looping picture of Sprig doing it.
  - Every combination, hidden until first landed, then shown with its input, style worth, times landed and mastery out of 10.
  - Defence (dash, perfect dodge, parry, grapple).
  - Landing a combination for the first time names it in a banner and pays 10 sap. The count is saved (`Save.combos`), and old saves gain the field empty.
- **Not done:** illustrated move diagrams beyond the looping pictures; storybooks for the other chapters; "unlock requirements" for attacks (they are all Sprig's from the start, which the journal says).

## Phase 6: quality assurance

- [x] Every named combination performed by inputs alone, in the simulation: all 12 (`tests/sprig-qa.test.ts`).
- [x] Random play for 20 s in every place: never inside solid ground, nothing piling up (shots, seeds, numbers, waves, spikes), nothing NaN.
- [x] Old Gnarl: a lost fight puts his doors back.
- [x] Frame rates: the simulation runs at a fixed 1/120 s. The scarf settles the same at 30, 60 and 144 fps. The squash spring holds at 0.1 s frames (Phase 5).
- [x] Crowded combat: 40 extra creeps in the Downs cost 0.14 ms per simulation step on average (1.7 ms at worst).
- [x] A reduced-effects **Performance mode** in Controls. It sets fewer particles, turns off background life and the moving grass, and draws the scarf instead of simulating it. It is saved with the other settings.
- [x] Window sizes: phone upright and on its side, tablet, and 2560×1080. Every touch layout (normal, large, swapped) was checked for overlapping buttons.
- [x] Balance: the full duel at casual, fair and sharp, three seeds each. Every boss was won 3/3 at every skill.
- [ ] Not done: frame timing on a real Apple M2 with the window on screen. The check ran in a hidden pane, where the browser slows frames down, so only draw time per frame was read: about 4.7 ms with 71 creeps, inside the 12 ms budget. Touch was checked with the pointer emulated, not on a real phone.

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
  - wall slide and wall jump (done in Phase 3, with the grapple);
  - perfect dodge, parry and damage numbers (Phase 2).

### Phase 2 (17 December 2026)

- **Unit tests.** `tests/sprig-style.test.ts` has 23 tests. They cover:
  - every combo named by its sequence;
  - the longest match winning, alternative steps, and late steps breaking a combo;
  - Bramble named in the world, and an empty swing naming nothing;
  - rank order, repeats fading, mashing against mixing, the drain, and a hurt dropping a rank, both alone and in the world;
  - the capped sap bonus;
  - the perfect dodge: once a dash, never without the dodge, the counter at 1.5× then spent;
  - the parry: a lance sent back to strike a levy, Sprig unhurt, a far and higher foe still reached, a stone not parried;
  - the sling: a tap, Up + C, Down + C's hop once a jump, aiming and tilting, and an aimed seed's 2× damage.

  The whole suite passes: 294 tests. tsc is clean and the build succeeds.
- **A mistake caught on the way.** I first wrote these tests over `tests/sprig-depth.test.ts`, an existing file of 9 tests. The suite's count dropped from 293 to 284, so I restored that file from git and gave the new tests their own file.
- **Balance duel:**
  - every boss is still won 3/3, in 8–43 s, much as in Phase 1;
  - the Moth and the Keeper still cost the bot a life now and then;
  - the mashing bot now parries some throws by accident, which shaves a few hits off some fights.
- **Browser** (`sprig.html?debug`, the Old Wood):
  - X, X, X on a levy named Bramble, at 66 style points;
  - a lancer's lance showed its glint, was parried and flew back into the lancer (−1.5), with Sprig unhurt;
  - aiming the sling showed the arc and the wound-up pose, and the loosed seed carried 2×;
  - the rank showed bottom right;
  - all four new settings toggle and save;
  - no console errors.

  Frames are in `renders/combat-phase2/`.
- **Fixed during the check:** the first parried lance arced back and fell short of the lancer. Parried shots now fly at the nearest foe ahead and allow for the drop.

### Phase 3 (17 December 2026)

- **Unit tests.** `tests/sprig-grapple.test.ts` has 18 tests. They cover:
  - targeting: the nearest thing ahead, nothing behind or out of reach, nothing through ground, knots only with the vine, Up preferring a knot;
  - a knot swing from the ground, the reel-in, and momentum kept on release;
  - a yank on a light creep; a zip to a heavy creep and to a boss, stopping beside it and never moving it;
  - a latch opening its gate; a leaf pulled in; a miss and its wait;
  - the line of knots starting, failing on the ground and won at the ring; every placed line crossable; saves keeping crossed lines;
  - wall detection (not ledges or short blocks), the slide, the kick and the alternating rule, and a chimney climb;
  - the default keys, the pad's LT, and ghost tapes keeping the grapple.
- **Existing tests:** one coyote-time test now ignores wall jumps (the pit's far wall was kicking him out). Full suite: 312 passing.
- **Balance duel** (`DUEL=1 N=3`, casual): every boss 3/3, in 8–43 s, the same as Phase 2.
- **Browser** (`sprig.html?debug`, the Winelands): crossed the line of knots in 2.4 s, then got the banner and +48 sap, and `hookRuns` was saved. Frames are in `renders/combat-phase3/`.
- **Changed during the work:**
  - the first placement rule (by measured clearance) put lines where a ledge caught Sprig mid-flight;
  - lines are now only placed after a simulated crossing in the real level gets through. It costs at most 28 ms on entering a level;
  - a zip into a heavy creep used to slide him into it, so he now stops with a small bounce back.

### Phase 4 (17 December 2026)

- **Unit tests.** `tests/sprig-feel.test.ts` has 13 tests. They cover:
  - the cloth hanging behind at rest with every link keeping its length, streaming and lifting at a run, swinging across on a turn, flying up in a fall, and being laid out afresh after a long jump;
  - the wardrobe default (flowing) and the classic option;
  - grass thrown out on both sides of a blow, settling and clearing, parting around Sprig, and only in green levels;
  - the surface for five levels and for ledges;
  - proud and the lean-in on a combo, both ending; the comfort setting halving the lean-in;
  - whoa after a perfect dodge; ready near a creep, with no dozing;
  - a plunge stirring the grass and shaking a tree.
- **Full suite:** 325 passing. **Balance duel:** every boss 3/3, unchanged (this phase doesn't touch the simulation).
- **Browser** (`sprig.html?debug`, the Downs): checked the scarf at a run and at rest, the ready stance by a levy, the grass after a pulse, and the camera lean-in on a combo (1.06, back to 1 within half a second). The combo was fired into the feel layer directly, because scripting the chain timing through the page kept dropping the third press; the combo logic itself has its own tests from Phase 2. No console errors. Frames are in `renders/combat-phase4/`.
- **Changed during the check:** at rest the cloth first hung straight down his chest, so it now drapes toward his back. It was also thinned and shortened to match the drawn scarf.


### Phase 5 (17 December 2026)

- **Unit tests.**
  - `tests/sprig-gnarl.test.ts` has 6 tests: the rise, untouchable; the slam's telegraph, waves both ways and stuck arm; jumping a wave; blows capped at the next door; freeing a door (a third of him, a ledge, the next phase); the third door, with the weeping and the road home.
  - `tests/sprig-phase5.test.ts` has 15 tests:
    - every chapter split into an opening and a conclusion, with the Chapter 1 opening not telling the ending;
    - storybook captions word for word from the chapter, and only from its opening, with the scenes in order and an end;
    - old saves gaining `books` and `combos`, and a bad `combos` field set right;
    - the next-chapter goal on a new adventure, and the yard gate in Hollow Green;
    - the yard's dummies, tower and knots; dummies never falling or leaving their place; the mover pacing and the armoured shield turning;
    - the yard's counts, drills and input history.
  - `tests/sprig-feel.test.ts` gained one: the squash spring settles at 10 fps (see below).
- **Existing tests changed for the new rules:** the bosses' "brought down" test now frees Gnarl's last door; the wizard's reward test opens the Downs first; the prologue bot lashes the bramble and can take the knot.
- **Full suite:** 349 passing. `tsc` is clean and the build passes.
- **Balance duel** (`DUEL=1 N=3`, casual): every boss 3/3. The reworked Gnarl fell in 11–12 s, and since blows alone can't finish him, the bot was freeing doors. Every other boss took 8–43 s, as before.
- **Browser** (`sprig.html?debug`, from cleared storage): the title read New Adventure. The storybook played on arriving in Hollow Green and was checked scene by scene. The yard counted damage, damage per second and keys. Gnarl's rise, slam telegraph, stuck arm with its loose door, and weeping were each checked. Frames are in `renders/combat-phase5/`. For the frames, the boss and yard states were set through the debug hooks (`__bookAt`, `__startYard`); the fight logic itself is covered by the tests above.
- **Found and fixed during the check:**
  - The squash-and-stretch spring was stepped once per frame. With frames of 0.1 s it is unstable, and it blew up until Sprig was drawn off the screen. This happens whenever frames slow below about 10 fps (a hidden tab, a slow machine), and the bug dates from Phase 1. It now steps at 1/120 s and is clamped, and a test holds it.
  - The storybook first ran on the frame clock, so slow frames dragged it. It now runs by wall-clock time.
  - Two pictures were redrawn: in "Sprig knew that lane" he was cropped at the bottom, and in the flood he floated above the hill.
  - The yard board was moved down, clear of the arrival banner.

### Phase 6 (17 December 2026)

- **New tests.** `tests/sprig-qa.test.ts` has 35 tests:
  - the 12 combinations, each performed by inputs alone;
  - the Piercing Vine's gap;
  - a close seed hitting four kinds of small creep, and a far throw still lobbing;
  - a dash during a swing's recovery;
  - Gnarl's doors after a lost fight;
  - 15 places of random play;
  - the scarf at three frame rates.

  The whole suite passes: 384 tests. tsc is clean and the build passes.
- **Found and fixed:**
  - **A crash.** A dash with a direction held during an attack's recovery ended the attack, and the run check that came next then read the attack that was gone. The game stopped with an error. The random play found it in seven places. A test now fails on the old code and passes on the new.
  - **Seed + Piercing Vine could never be done.** A tapped seed is lobbed, so it sailed over a creep standing close and nothing hit. It now flies flat at the chest when a creep is near ahead (`SLING.close`, 170 px). Also, the Vine's own draw (up to 0.73 s) counted against the one-second combo gap, so the gap before a Vine is now longer by the draw.
  - **Old Gnarl after a lost fight.** The door ledges stayed behind, and freeing the doors again stacked more on top.
  - **Phone held upright.** The two touch clusters shared one row and lay on top of each other, so the run buttons could not be pressed, and the menu buttons covered the back link. They now stack. Large buttons stack on any screen under 960 px.
- **Balance duel** (`DUEL=1 N=3 … all casual/fair/sharp`): 45 of 45 at each skill.

  | Skill | Fight times | Deaths |
  |---|---|---|
  | Casual | 8–43 s | 4 in 45 fights, all at the Moth, Spanback and the Keeper |
  | Fair | 9–24 s | none |
  | Sharp | 10–24 s | none |
