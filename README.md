# The Last Ward

*The Siege of Goosebridge*: a five-level fantasy tower defence campaign to hold Goosebridge Castle, drawn as a sheet from an old notebook of studies, after the Renaissance anatomical notebooks: sepia ink on mottled parchment, folded once across and once down, with ink smudges and blocks of mirror-script notes in the margins. The drawing itself has dense hatching, gnarled trees full of knots, fynbos and protea, a turning windmill, butterflies in pen ticks, and a river that wells up from a spring among stones. An old wizard in a patterned robe and crooked hat keeps the inkwell, leaning on a quill as tall as a staff; he raises it while you trace and pulse. The sheet hangs in a thin silver frame on a sage-green wall. The creatures are gentle impossible hybrids: root-walking fynbos spirits, lean war dogs, a goggled wanderer and a walking citadel-fish with a stern human face. Two roads lead to Goosebridge Castle; your magic runs in ink along a separate network of leylines, from the wizard's inkwell in the castle garden out to thirteen tower foundations.

**Play it:** https://brendanjvr-ux.github.io/the-last-ward/

**Its anatomy offshoot:** *Defend the Heart* began as a conversion of this game and now lives in its own repository: [defend-the-heart](https://github.com/BrendanJvR-ux/defend-the-heart) (play at https://brendanjvr-ux.github.io/defend-the-heart/).

**Art style studies:** https://brendanjvr-ux.github.io/the-last-ward/styles.html (the same battle moment in alternative art directions, led by the sepia notebook look the game now uses, with notes on what each would mean in Unity; source in `src/styles/`)

## The first pulse

The heart of the game is one decision in the opening wave: you trace two towers and get **one shared pulse**. Grow a Bramble hedge on the Mill Road now, wait for more of the file to walk into it, or keep the pulse for the Ember Kiln at the crossroads.

- **A guided first wave.** The first time you play Gate Defence, a short, skippable lesson runs on the battlefield itself (no pop-up): the inkwell and the Bramble are ringed and you are invited to trace it (drag on the map or press its Trace button), then to choose a second tower and start. As the first file nears the Bramble's hedge, the battle slows for a few seconds and the Bramble's pulse preview opens: fire now, wait, or keep the pulse; the choice is yours. Building is introduced once you can afford a tower, binding when you first hold three Gilded Leaves, and war dogs and the Stone-Bearer just before they first come. Returning players go straight into play; the full guide is under **?** (How to play), which can also replay the guided wave.
- **What the pulse did.** The hedge grows across the road and leans as the crowd presses on it, with a running count ("4 held"); a fire shows its footprint, enemies it catches jolt, and the count sits where it burns ("3 hit"). Outcomes are written where they happened, with a tick; a miss gets a crimson cross and says whether it was too early or too late. When a lasting effect ends, its note says how many had already passed (fire earlier) or arrived just after (fire later). Previews are dashed and say *Preview*: they estimate what will happen when the ink arrives; outcomes are solid. Once the shared pulse is spent, the battle margin folds its instructions away and shows the latest results.
- **A readable battlefield.** Enemies are drawn darker than the trees, each with a small crimson accent (a ribbon on the levy, a collar and tongue on the dogs, a scar on the giant). A chevron runs ahead of each group: one for marching infantry, two for running hounds, a heavy bar for a giant. When a group comes onto the map, chevrons march in at its road's entrance with the road's name. Blue-black ink is kept for the player's magic: prepared threads rest quietly, and a travelling pulse is the strongest moving mark on the page.
- **A forecast on the bookmark.** Under each wave's verse, a compact forecast read from the wave itself, in the map's road names: for example *Mill Road infantry first · King's Road hounds later*. Hover, focus or tap a line to see where that road comes in. It gives the order, not the exact timing.
- **The spellbook.** After wave 2 you write one rule into the spellbook for the rest of the run:
  - **Patience**: holding the shared pulse strengthens it over 18 s of the wave, up to a cap (the hedge stands longer, the fire reaches wider, and so on for every tower). A ring fills round the ink drop and the preview shows the growing effect. An early pulse is never weaker than without the rule.
  - **Echo**: your shared pulse lands at 80%, and 1.5 s after it lands the tower you traced next (counting on round from the one you fired) answers at 60% of its own, without spending a charge. The preview numbers the order. Fire the Bramble first to pin a file for the Ember, or the Ember first so the hedge holds the burning. Gilded towers' free pulses never echo or answer, and an echo never echoes.
  Both run on the game's clock, so pause and double speed behave. The rule belongs to the run: it is kept when you resume and cleared when you start again.
- **Feats.** Each rule has a feat in the casebook: **Patient Ink** (a Patience pulse fired at 80% charge or more that catches eight or more) and **The Echo Snare** (an echo that strikes three or more of the enemies the first pulse caught). The casebook gives a clue for each.

All of these numbers live in `BALANCE.spellbook` and `BALANCE.guide` in [`src/balance.ts`](src/balance.ts).

## Menu and levels

The game opens on a **menu** (the **Menu** button returns to it at any time):

- **Start** chooses a level: **Level 1: Gate Defence**, **Level 2: The Castle Courtyard**, **Level 3: The Keep**, **Level 4: The Flooded Fen** or **Level 5: The Barrows**, each with a drawn thumbnail, its four towers and your best result.
- **Resume** returns to the game in progress.
- **Redeem rewards** spends **Wizard's Seals**. You earn 1 seal for every wave held, 5 for winning a level, 5 more the first time you win it, and 3 more for a flawless defence (no castle health lost). Seals buy lasting rewards, kept in this browser:

  | Reward | Seals | What it does |
  |---|---|---|
  | Deep Inkwell | 8 | Begin every level with 30 more gold. |
  | Gilded Start | 10 | Begin every level with one Gilded Leaf. |
  | Stout Walls | 14 | The castle starts every level with 5 more health. |
  | Owl Familiar | 5 | A small ink owl sits by the inkwell. |
  | Crimson Ink | 6 | Traced threads run in crimson ink. |

  Perks apply from the next level you start; any reward you own can be switched off and on again.
- **How to play** opens a short guide on a sheet of parchment (it also appears the first time you start a level, and the **?** button beside **Menu** brings it back at any time; close it with **Got it**, **×** or Escape). On the Flooded Fen and the Barrows it adds that level's own rule.
- **Rare creature casebook** records the very rare creatures you have met (see below).
- **Exit** closes the book (the game waits on its page until you close the tab).

1. **Gate Defence**: two roads across the fields to the castle gate (the Fen Levy and the war dogs), with the Bramble, Ember, Bell and Verdigris towers. Everything below describes this level unless it says otherwise.
2. **The Castle Courtyard**: the outer wall has fallen. The levy pour through the ruined gatehouse in the west wall (the Gatehouse Passage); the war dogs leap the breach in the north wall (the Breach, announced by a warning at the stable yard). Both meet at the gate stair before the east gate, beside its guard tower. Curtain walls enclose the whole yard, and the yard is full of life: a well, chapel, smithy, stables, beehives, a kitchen garden, a market stall, a washing line, archery butts, a weapon rack, a dovecote, a founder's statue, hens, woodpiles, ivy and torches on the walls. Four different towers defend it: the Gargoyle Perch, the Mangonel, the Ink Fountain and the Banner Tower. Same rules, same enemies, six new waves; 60 starting gold.

3. **The Keep**: inside the keep itself, drawn in cut-away like an architect's section: four floors from the cellars to the roof. The levy come in at the broken west door and climb the **Great Stair**; the dogs come up from the cellars by the **Cellar Stair** (a warning shows there). The two stairs meet on the landing of the Great Hall, and one grand stair climbs to the top floor and along it to the **study door**, where the wizard keeps his inkwell. Towers stand on the floors and on stone ledges and landings between them: the Suit of Armour, the Flapping Library, the Chandelier and the Great Hearth. Kitchen, library, Great Hall with its long table, tapestries, chandeliers, cellar casks and the wizard's study fill the rooms. Six new waves; 70 starting gold.
4. **The Flooded Fen**: the water meadows in flood, the levy's own home ground. The levy wade in along the **Reed Causeway**, which zigzags across the drowned fields in three switchbacks; the dogs come up the **Eel Dyke** from the sluice in the south (a warning shows there), stepping east and north. Both meet below the Withy Bed and one causeway runs east to the **Weir House**, where the wizard keeps his inkwell. **The flood:** each wave one road is under water, the Eel Dyke on odd waves and the Reed Causeway on even ones (the margin says which). The levy, bearers and giants wade the flooded stretch at 60% speed; the war dogs swim through at full speed. Every foundation is a little island of firm ground. Towers: the Waterwheel, the Heron Roost, the Eel Trap and the Marsh Lantern. Six new waves; 75 starting gold.
5. **The Barrows**: the chalk downs at dusk, where the dogs are kennelled in the old burial mounds and the giants sleep. The levy come over the hill by the **Corpse Road**, which loops north round the dolmen before turning east; the dogs break out of the **Kennel Barrow** in the south and run the sunken **Hollow Way** east and back north. Both meet below the **Ward Ring**, a henge where the wizard makes his last stand. **Nightfall:** each wave starts at dusk and grows dark over 35 s; by full night every tower reaches 25% less far, except towers within the light of a **Barrow Beacon**, which keep their full range (the margin shows how dark it is). Towers: the Standing Stone, the Bone Chimes, the Barrow Beacon and the Barrow Warden. Six new waves, the hardest in the game; 100 starting gold.

Winning each level offers the next one straight away (the fields, the courtyard, the keep, the fen, the barrows), and the barrows end the story. Each level remembers your best result (castle health) in the browser.

TypeScript, Vite, HTML Canvas for the battlefield and HTML/CSS for the controls. All artwork is made procedurally: no image files, no fonts or services from the internet, no accounts or API keys.

## The central rule

Three separate decisions:

| | When | What it does |
|---|---|---|
| **Trace** | Between waves | Drag a line of ink from the inkwell along a leyline to a tower. It prepares that tower for the *next wave only*. |
| **Pulse** | During a wave | Double-click a traced tower (or press its Pulse button) to send a pulse down its thread. Its special ability fires when the pulse arrives. |
| **Bind** | Between waves, from wave 4 | Spend 3 Gilded Leaves to bind one tower in gold. From then on it has its own free pulse every wave, with no trace and no shared charge. Bound towers can't be traced; their leyline is gilded, a burnished vine of gold leaves. |

Always: **shared pulses < traces < unbound towers.** Binding is refused if it would leave too few unbound towers to fill the traces (in waves 4–6 you need five towers before you can bind one).

| Waves | Traces required | Pulses |
|---|---|---|
| 1–3 | exactly 2 distinct towers | 1 |
| 4–6 | exactly 3 distinct towers | 2 |

If you still own only three towers when wave 4's preparation begins, the Crown sends a free fourth tower (you choose its type and foundation), so the rule always holds.

The castle defends itself too: a weak, short-range volley at anything that reaches the gate.

Every tower attacks on its own, traced or not. Shared pulse charges never recharge during a wave and never carry over; each tower fires at most once per wave. Every ink thread fades at the end of every wave; gold stays.

### Learning it in the first wave

Level 1, wave 1 teaches the core rule through play. The margin opens with *"All towers attack. Trace two. During the wave, choose one to pulse."* above the towers, the towers still to be traced are ringed on the map, and the Build and Bind sections start folded (they open with a click; from wave 2 the usual panels return). Both freehand tracing and the Trace buttons work.

**Previewing a pulse is free.** Hover or keyboard-focus a tower's Pulse button, or hover the tower on the map, and its pulse is previewed: the tower is ringed, its area (a circle, a stretch of road, the spot a hedge would grow, the crowd a mangonel would aim at, or the towers a banner would rally) is marked in a light ink line, and the enemies it could affect are outlined: a solid ring for those affected now, a dashed ring for those it should catch by the time the ink arrives or the effect has run. A short label says what it would do. On a touch screen, **press and hold** a tower (or its Pulse button) for about half a second to see the same preview; it lingers a moment after you lift your finger. A quick tap still pulses, or opens the tower between waves, exactly as before, and sliding your finger away before the hold completes cancels it. Nothing is spent, nothing pauses, and clicks, taps and number keys work as before.

**Every pulse reports what it did**, beside its tower, from what actually happened: "3 enemies knocked back and dazed", "2 enemies set burning", "No enemies in range", "5 towers shoot twice as fast for 8 s". Lasting effects add a closing line when they end ("The hedge held 9 enemies", "The fire burned 4 enemies"). When the shared charge is spent, the label says so, a dashed thread runs to the other prepared towers with "Thread dry: the shared pulse is spent · still attacking on its own", their ink drop dries, and the margin explains that every tower keeps attacking.

## Run it locally

Needs Node.js 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173/ (the game) or http://localhost:5173/styles.html (art studies). Other commands: `npm test` (rules and balance tests), `npm run build` (production build into `dist/`), `npm run preview` (serve the build), `npm run deploy` (test, build and publish `dist/` to the `gh-pages` branch that GitHub Pages serves).

## Controls

| | Mouse / touch | Keyboard |
|---|---|---|
| Menu | **Menu**: Start (choose a level), Resume, Redeem rewards, Exit | `Esc` goes back, or returns to a game in progress |
| Trace a tower | Press the inkwell, follow a leyline, release on a tower | Tab to **Trace** beside the tower in the margin |
| Undo / clear threads | **Undo last**, **Clear all**, or click a traced tower → **Remove this thread** | `U` undoes the last thread |
| Build | Click an empty foundation, pick a tower | Pick a foundation in the margin's **Build** list |
| Bind | Click a tower → **Bind in gold**, or margin → **Bind a tower**; hover to preview, confirm | Tab to a tower in **Bind a tower** (focus previews it), Enter |
| Start wave | **Start wave** (active once the exact number of threads is drawn) | `Enter` |
| Pulse | Double-click / double-tap a tower with a wet ink drop or a gold seal, or press its **Pulse** button in the margin. Hover (or press and hold on touch) to preview first | `1`–`9` pulse ready towers in margin order (gilded first); focus a Pulse button to preview |
| Pause | **Pause** | `P` or `Space` |
| Speed | **Speed ×1 / ×2** in the top bar runs the battle at double speed (lit while on; remembered in this browser) | `F` |
| Sound | **Sound on / off** in the top bar (and on the title menu) turns the background sound on or off, remembered in this browser. Each level has its own ambience (wind and birds over the fields, crows and a chapel bell in the courtyard, the hearth crackling and water dripping in the keep, lapping water and frogs in the fen, a howling wind and owls on the downs) under a quiet modal tune that quickens, with a soft drumbeat, while a wave is on. It is all made in the browser with Web Audio; there are no sound files. It starts with your first click or key press, as browsers require. | `M` |
| Inspect an enemy | Click / tap it during a wave | |
| Restart | **Restart** (immediate) | |
| Wave preview | The ▴/▾ on the bookmark folds it (it folds itself during battle) | |
| Cancel | | `Esc` closes a popover or drops a thread |

## Enemies

Click (or tap) any enemy during a wave to see its health, armour and speed.

| Enemy | Health | Armour | Speed | Notes |
|---|---|---|---|---|
| **Fen Levy** | 36 | 2 | 40 | Fynbos root-walkers: protea-bud heads, one eye, bodies of tangled roots. Steady infantry that march down the Mill Road in tight files, three abreast, spaced so a Bramble hedge bunches the front ranks for the Ember Kiln's splash. |
| **War Dog** | 24 | 0 | 108 | Lean war dogs in studded collars, loosed in small packs on the King's Road. A warning appears at the bridge about 3.5 s before they reach it, enough to save an Ember pulse for the crossing. |
| **Stone-Bearer** | 130 | 0 | 26 | A goggled wanderer with a spiky crest, patterned coat and oxblood sash, carrying the Cairn-Born's stolen name-stone. |
| **Cairn-Born** | 360 | 4 | 24 | A walking citadel-fish with a stern human face, a little town on its back and an empty socket where its stone belonged, following its bearer. When the bearer falls, the giant walks to the stone, kneels there for 7 s blocking everything behind it on that road (both roads if on the shared stretch), then rises with its stone and marches on towards the gate: it must be brought down, and costs 3 castle health if it gets through. Time a pulse against the bearer to choose where the blockade forms. If the bearer reaches the gate, the giant marches on. Cannot be knocked back. |

Later creeps, each met first on its own level and then part of that level's later waves:

| Creep | Health | Armour | Speed | First met | What it does |
|---|---|---|---|---|---|
| **Restio Runner** | 30 | 0 | 78 | Level 2, the Courtyard | A bundle of jointed reeds on three stilt roots. Fast and light; slips through in ones and twos. |
| **Pincushion Warden** | 140 | 5 | 28 | Level 3, the Keep | A pincushion head on a stout bark trunk, behind a round bark shield. Creeps walking up to 70 behind it on its road gain +3 armour. Costs 2 castle health. |
| **Bulb Mother** | 420 | 2 | 19 | Level 4, the Fen | A great striped bulb hung with levy-buds. Drops a Fen Levy every 2.6 s as she walks, up to 9; the buds pay no bounty. Costs 3 castle health. |
| **Cone-Bush Lancer** | 80 | 2 | 44 | Level 5, the Barrows | A cone head in a collar of bracts, with a thorn lance. Throws it once at the first tower within 150: that tower is pinned and cannot shoot for 3.5 s. |

Waves: Levy alone (1), War Dogs join (2), both together (3), a calmer wave to try your first bind (4), the Cairn-Born and its bearer on a quiet Mill Road (5), the pair on the Mill Road while the dogs threaten the bridge (6). The bookmark gives each wave a title and a line of verse; it does not tell you what is coming, where, or how many.

### Rare creatures

In about a third of games (`BALANCE.rares.chance`), one very rare creature wanders onto a road during a random wave from 2 onwards, ringed by little gold stars. It never harms the castle: if it reaches the gate, or is still on the road when the wave ends, it simply slips away. Catch it for gold and Wizard's Seals.

| Creature | Rarity | Health · armour · speed | Caught |
|---|---|---|---|
| **Lantern Moth** (eyes on its wings, carrying a lantern) | rare | 70 · 0 · 58 | 12 gold, 1 seal |
| **Clockwork Heron** (brass gears showing through) | rare | 110 · 3 · 74 | 18 gold, 2 seals |
| **Teapot Tortoise** (its shell a steaming teapot) | rare | 300 · 6 · 18 | 28 gold, 2 seals |
| **Cathedral Snail** (a cathedral for a shell) | very rare | 420 · 5 · 13 | 40 gold, 3 seals |
| **Golden Hare** (beaten gold leaf) | rarest | 50 · 0 · 150 | 60 gold, 5 seals |

The **Rare creature casebook** in the menu keeps a page for each: a silhouette until you first see it, then its picture, when and where you first saw it (date, level and wave), and how many times you have seen and caught it. It is kept in this browser.

## Towers

| Tower | Attack | Pulse |
|---|---|---|
| **Bramble Tower** (a gnarled trunk; something watches from the knothole) | Thorns, single target | **Hedge**: a hedge grows across the nearest road; enemies on that lane halt and bunch up. On the shared stretch by the gate it blocks both lanes. |
| **Ember Kiln** (a hollow stump breathing smoke) | Lobbed coals, splash | **Firebrand**: the road near the kiln burns for several seconds. Burning ignores armour. The kiln at the Crossroads covers both roads. |
| **Bell Spire** (a striped spire with a crescent finial) | Periodic ring around it | **Great Toll**: knocks nearby enemies a short way back along their own road and dazes them briefly (not the Cairn-Born). |
| **Verdigris Font** (the eye-flower) | Copper spray that strips 2 armour per hit (up to 6, wears off after 4 s) | **Tarnish**: a green mist removes all armour from enemies nearby and makes them take 30% more damage for 6 s. |


### Courtyard towers

| Tower | Attack | Pulse |
|---|---|---|
| **Gargoyle Perch** (a winged stone gargoyle on a fluted pillar) | Long-range stone shards, single target, heavy and slow | **Stone Gaze**: everything nearby is turned to stone (stunned) for 4 s and chipped. The Cairn-Born only stiffens briefly. |
| **Mangonel** (a throwing engine on a stone platform) | Lobbed boulders, splash, very long range, slow | **Boulder Barrage**: seven boulders land one after another on the thickest crowd in reach. |
| **Ink Fountain** (a stone fountain; a striped fish spouts ink) | Gobs of ink that stain and slow the target | **Inkflood**: the nearby road floods with ink for 4 s; everything wading through slows to a little under half speed and is slowly stained. |
| **Banner Tower** (a tall pole with a swallow-tailed pennant) | Light arrows. Every tower within a wide reach of a banner always reloads 25% faster | **Rally**: every tower across a broad swathe of the yard shoots twice as fast for 8 s. |
| **Quiver-Tree Archery** (a plated kokerboom with quivers hung in its forks) | Long-range thorn arrows, single target | **Volley of Thorns**: eight arrows rain on the thickest crowd in reach. |

### Keep towers

| Tower | Attack | Pulse |
|---|---|---|
| **Suit of Armour** (plumed helm, crescent shield, halberd) | Thrown daggers: short reach, hard hits | **Shield Wall**: the armour plants a wall of shields across the nearest stair for 6 s; enemies on that way halt behind it, and those right at it are struck. |
| **Flapping Library** (a bookcase whose books fly off like birds) | Fast, light flying books | **Paper Storm**: a whirl of pages blinds and slows everything nearby for 5 s. |
| **Chandelier** (an iron wheel of candles on a gibbet post) | Drips of hot wax that splash | **The Fall**: the chain is cut and the chandelier crashes onto the thickest crowd in reach. |
| **Great Hearth** (a stone fireplace with a hooded chimney) | Embers that splash | **Back-draught**: fire roars across the nearby floor; everything on it burns, ignoring armour. |
| **Shell Bastion** (an old angulate tortoise with a turret on its back) | Slow, heavy crossbow bolts | **Shell Wall**: the tortoise plods onto the nearest stair and draws in its head; enemies on that way halt behind it for 7 s. |

### Fen towers

| Tower | Attack | Pulse |
|---|---|---|
| **Waterwheel** (a timber wheel-house on piles, its wheel turning) | Buckets of water flung in an arc, splashing | **Sluice Surge**: a wall of water washes everything nearby back down the causeway and dazes it. Giants stand firm. |
| **Heron Roost** (a stilted reed platform with herons on guard) | Fast stabs of the bill | **Stoop**: every heron dives at once onto the thickest crowd in reach. |
| **Eel Trap** (wicker traps hung on a post, eels curling out) | Thrown eels that slow what they hit | **Eel Snare**: eels coil across the nearest causeway for 6 s; enemies on that way halt behind them, and those right at it are bitten. |
| **Marsh Lantern** (a horn lantern on a crooked pole, wisps circling) | Wisps of light | **Marsh Lights**: everything nearby is lit up, loses its armour and takes 30% more damage for 6 s. |
| **Shoal Lantern** (a reed lighthouse, its lamp circled by striped air-fish) | Fast darting fish, single target | **Shoal Swarm**: the fish swarm everything nearby, nipping them and slowing them for 4 s. |

### Barrow towers

| Tower | Attack | Pulse |
|---|---|---|
| **Standing Stone** (a carved menhir whose rune glows) | Heavy chips of rune-stone | **Stone Sleep**: everything nearby is turned to stone for 4 s; giants only stiffen. |
| **Bone Chimes** (a dead thorn hung with bone chimes) | A ring that hurts everything in reach | **Dirge**: a low dirge slows everything nearby for 5 s and hurts it. |
| **Barrow Beacon** (an iron fire-basket on a cairn) | Firebrands that splash | **Beacon Blaze**: burning brands set the nearby road alight; everything on it burns, ignoring armour. |
| **Barrow Warden** (a hooded warden of the dead with a spear) | Javelins | **The Old Watch**: every tower nearby shoots twice as fast for 8 s. Towers beside a warden always shoot a little faster. |
| **Sugarbird Spire** (a twisted protea stem under a woolly crown, sugarbirds perched) | Fast pecking birds, single target | **Flock Dive**: the flock drives everything nearby back down the road and dazes it. Giants stand firm. |

## Sprig (a side-on exploration RPG, beside the tower game)

`sprig.html` (also **Play Sprig** on the title menu) is a side-on exploration RPG set on the same downs. Sprig, a root-walker who left the hunt, finds his way home to Goosebridge.

**The world** is six areas joined at their edges and doors, saved as you go:

- **Hollow Green**, the village in the middle: the **Miller** (whose sails the hunt tore off), the **old wizard**, **Mistress Heron**'s stall (the shop), **Gander** the gosling squire, and Little Burr, who knows things. Press **E** to talk.
- **The Old Wood** to the west: tall trees with ladders up their trunks, and a sail in the highest crown.
- **The Mountain Road**, past the Old Wood: a sandstone road through the fynbos under Table Mountain (its tablecloth of cloud, Devil's Peak and Lion's Head behind), with king proteas, silver trees, white-gabled farmhouses, a climb to a high lookout, and hadedas: flocks cross the sky, and the ones feeding on the turf take off shouting when Sprig comes close.
- **The Downs** to the east: the long road (below) to the Hunt-Master and the castle gate, where the first chapter ends.
- **The Old Tunnel**, down the well (press **E** at the well): dark, with a chest, a sleeping levy and a bramble wall that only a heavy blow breaks (a hammer, or a Bramble-Knight).
- **The Barrows**, past that bramble: the barrow downs at night, and the last sail.

**The Last Ward: The Houses Below the Tide.** Sprig's story runs in fifteen chapters, one level each, with Hollow Green as home between them. The first time Sprig reaches a chapter's place its pages open: the chapter told in full, what it asks of him, how its boss is fought, and any gear it offers (the Waystone's **Read** button opens them again). Each chapter asks for three things to be found or set right (two barriers on the Downs): numbered doors, wind shelves, litters, witness bells, channels, reed channels, rooms, salt cairns, valves, lens cranks, keystones, harbour routes, leylines and harbour wheels. They glow where they lie, the HUD counts them, and the boss stays asleep (*First: …*) until they are done. Bring the boss down and the road home to Hollow Green opens, and the next chapter with it; every chapter's place also has a way home along its west edge.

| Chapter | Place | Boss |
| --- | --- | --- |
| 1 A Knock in the Flour | The Old Wood | Old Gnarl |
| 2 The Mountain Wears a Tablecloth | The Mountain Road | The Old Pincushion |
| 3 What the Well Remembered | The Old Tunnel | The Burrow Mother |
| 4 A Witness Under Oath | The Barrows | The Barrow-Wight |
| 5 The Man Who Shut the Gate | The Downs | The Hunt-Master |
| 6 Grapes for the Missing | The Winelands | The Old Vine |
| 7 The Ferry Takes Buttons | Mirror Vlei: drowned rooftops in the reeds | The Toll Pelican (fish) |
| 8 Number Fourteen, Lower Apricot Lane | Number Fourteen: a dry house under the vlei, with Nell at the stove | The Almanac Silverfish (scales) |
| 9 An Inch of Salt | The Salt Pans, the sky underfoot | The Looking-Glass Ram (salt) |
| 10 The Pass That Breathed | Bellows Pass's pumping station | The Brass Dassie (cogs) |
| 11 A Man in the Speaking Tube | Cape Candlestick, below the lighthouse | The Candle Moth (wax) |
| 12 The Unfinished Bridge | The Red Gorge | The Spanback (stones) |
| 13 What the Weight Weighed | The Yellow Fields | The Surveyor's Kite (paper darts) |
| 14 The Last Dry Street | Goosebridge's last dry street and its leyline towers | The Bailiff's Coat (buttons) |
| 15 The Woman at the Door | The Last Ward, the chamber below the keep | The Keeper of the Last Ward (brine) |

When the Keeper steps aside, the Waystone opens the **Epilogue**: Lower Apricot Lane, fourteen houses risen at low tide, and Nell waiting at the end of it. Past the sixth chapter foes toughen more gently, and Sprig can now grow to level 20.

**Chapters, one after another.** Hollow Green is home; the other places are levels, played in order: **1 The Old Wood → 2 The Mountain Road → 3 The Old Tunnel → 4 The Barrows → 5 The Downs → 6 The Winelands**. Each ends in a boss; bring it down and a glowing **road home** to Hollow Green opens in its arena, and the next level with it. Ways into a level that is not yet open turn Sprig back ("Not yet: clear … first"). The **Waystone** by the signpost on the green (press **E**) lists every level, its boss, the Sprig level and gear it suggests, and sets out on any open road. Walking out of a place darkens the screen with a word on where Sprig is going ("Setting out from Hollow Green…", "Leaving The Old Tunnel for home…"); coming in, a card names the place: its level, a line on what it is like, and its boss with the Sprig level it suits (or that it is cleared). Back in Hollow Green, the card says which road he came from and what the Waystone opens next, or which boss still waits.

| Level | Suggested | Foes' toughness | Hurts for |
| --- | --- | --- | --- |
| 1 The Old Wood | level 1, the Root Whip | ×1 | 1 heart |
| 2 The Mountain Road | level 3, Thorn Pike and Moss Cloak | ×1.5 | 1 heart |
| 3 The Old Tunnel | level 5, Acorn Hammer and Bark Mail | ×2 | 1 heart |
| 4 The Barrows | level 7, a spell and Bark Mail or better | ×2.5 | 2 hearts |
| 5 The Downs | level 9, Heartwood Plate and the Cone-Mace or Longbow | ×3 | 2 hearts |
| 6 The Winelands | level 11, the best blade at the stall, Heartwood Plate and a spell | ×3.5 | 2 hearts |

Bosses grow a quarter tougher per level; creeps, towers and bosses pay more sap the further along they are, and bosses spill three more leaves per level. Nothing is locked behind gear, but the later levels are hard going without it.

**Wild towers.** Towers from the tower game stand in the levels, gone wild, and fire on Sprig while he is in reach: the **Bramble Tower** (thorns, straight), the **Ember Kiln** (coals lobbed to where he stands), the **Bell Spire** (its toll runs along the ground both ways: jump it), the **Gargoyle Perch** (fast stone shards from far off), the **Standing Stone** (rune-chips) and the **Barrow Beacon** (lobbed firebrands). Strike them with weapons, shots or spells; each has a strength bar once struck, and falls to a stump and rubble, spilling leaves and sap. Two stand in the Old Wood, three on the Mountain Road and in the Old Tunnel, four on the Barrows, seven along the Downs and four in the Winelands, tougher the further the level.

**The Winelands.** Once the Hunt-Master falls, the Waystone opens a sixth road, out past the downs to the Winelands of the Western Cape: a late-summer afternoon in a valley of vineyards under blue-grey fold mountains, with cypresses, old oaks and white Cape Dutch farmsteads on the slopes, and hadedas on the road. It starts at a homestead with a curled gable, green shutters and a whitewashed werf wall, beside casks at the cellar door; then come trellised vine rows heavy with black grapes, a terrace to climb, a washed-out gully, ledges up to a high run of leaves, and the Old Vine at the end of the oldest rows. Its foes are the toughest yet (×3.5), with an Ember Kiln, a Bell Spire, a Gargoyle Perch and a Barrow Beacon among the vines. The way back is the long road west to Hollow Green, or the road home once the Old Vine is down.

**Quests** (the journal, **Q** or **Tab**, keeps them, with a map of places found): *The Miller's Lost Sails* (find four), *Gander's Training* (war dogs drop collars while it is on; he teaches the Leaf Glide), *The Hunt on the Downs* (the wizard's), and on the Mountain Road *Mevrou Hadeda's Eggs* (the wind blew her nest out of the silver tree: find her three eggs, on the high lookout, on the sandstone shelf past the pit, and at the rockfall; she gives a Hadeda Quill charm, run 12% faster). Every quest pays Gilded Leaves and sap when handed in (sails 30 and 60, collars 25 and 45, eggs 35 and 55, the Hunt 40 and 50), shown in the journal. People with something for you show a gold **!**, or **?** when a quest is ready to hand in.

Controls (the usual keys): ← → run · Space (or ↑) jump · ↑ ↓ climb ladders · E talk, open, use doors · X close weapon · C ranged weapon · V cast a spell · Q journal · P pause · M sound.

**Choose your own keys.** **Controls** on the title screen lists every action with two keys each (a main one and a spare). Click a key and press the one you want; Backspace clears it, Escape cancels, and a key already in use moves over (the panel says from where). **Back to the usual keys** undoes it all. Your keys are kept in this browser, and the title screen, the pause card, the talk and door prompts and the spell sign all show the keys you chose. Escape always pauses and closes panels, and 1–4 always answer choices, so those cannot be taken. The touch pad works the same whatever keys you choose.

The stage runs a long way across the downs before the Hunt-Master's arena (about two minutes for a typical run): the first pit and ledges, the drifting raft, the hound field and the broken causeway; then the **Chalk Steps** up to a high plateau, the **Two Rafts** over a wide gap, the **Hound Run** with ledges overhead, the **Barrow Lift** up the face of a ridge, **Bramble Hollow**'s thorn beds and hopping ledges, and the **Broken Bridge** of stepping stones; then the last stretch to the gate. Six lanterns and thirty-one Gilded Leaves along the way.

The downs are patrolled by Fen Levy and war dogs, and by the later creeps: **Restio Runners** that dash and hop at you, a **Pincushion Warden** whose shield turns light blows from the front (strike from above or behind it, or with a heavy weapon), **Cone-Bush Lancers** that throw their lances from range, and a **Bulb Mother** who drops levy-buds while you are near.

**The Hunt-Master** guards the castle gate. Step into his arena and bramble walls close behind you; the gate's portcullis stays down until he falls. He works through a round of attacks: stalking toward you, a volley of boar-spears in high arcs, a crouch and a leap that sends shockwaves along the ground (jump them), and his horn, which calls war dogs into the arena. While he winds the horn, and for a moment after, he is **winded** and takes double damage: that is the time to close in. Below half health he is quicker, throws more spears and calls more dogs. Running into him (or into any creep) does no harm: only spears, shockwaves, thrown things and bramble thorns hurt. Lose and the fight starts over from the lantern just outside; win and he drops ten Gilded Leaves and a great deal of sap.

**A boss in every wild place.** Each of the other wild places has a boss of its own, asleep in an arena of bramble. They fight the same way the Hunt-Master does: a round of attacks that ends in a call, then a moment **winded**, when they take double damage. Each drops Gilded Leaves and sap when it falls, and once beaten it stays down (the journal counts *Bosses felled, of 6*). Hollow Green, the village, has none.

| Area | Boss | Throws | Its call | Leaves |
| --- | --- | --- | --- | --- |
| The Old Wood | **Old Gnarl**, the walking oak, among the tallest trees | acorns | runners | 8 |
| The Old Tunnel | **The Burrow Mother**, a great old bulb, before the bramble wall (she never leaps under the low roof) | seeds | buds | 8 |
| The Barrows | **The Barrow-Wight**, risen from the great mound, between Sprig and the last sail | cold wisps | levies | 10 |
| The Mountain Road | **The Old Pincushion**, at the rockfall, guarding Mevrou Hadeda's last egg | quills | none: it bristles and fires a ring of quills, and it curls up and rolls when it leaps | 8 |
| The Winelands | **The Old Vine**, a twisted vine stock torn loose from its trellis at the end of the oldest rows | bunches of grapes, four at a time | buds | 12 |
