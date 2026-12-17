// The Last Ward: The Houses Below the Tide. Sprig's story in fifteen chapters, one to each level, with Hollow
// Green as home between them. Each chapter has its pages (shown when Sprig first sets out on it), what he must
// do there (three things to find or set right before the boss will face him), and how the boss is fought.
// Pure: no drawing, no DOM.
import { LEVELS, levelCleared, type AreaId, type Save } from './rpg';

/** How a chapter's three objective pieces look where they lie. */
export type TokenShape = 'door' | 'flag' | 'bulb' | 'bell' | 'lever' | 'wheel' | 'page' | 'stone' | 'post' | 'drop';

export interface Chapter {
  n: number;
  area: AreaId;
  title: string;
  /** The chapter's pages, paragraph by paragraph. */
  prose: string[];
  objective: string;
  boss: string;
  /** Optional gear quest told in the chapter. */
  gear?: string;
  /** The pieces of the objective: how many, what one is called, the word when one is done, and how it looks. */
  token: { need: number; one: string; many: string; done: string; shape: TokenShape };
}

export const CHAPTERS: Chapter[] = [
  {
    n: 1, area: 'wood', title: 'A Knock in the Flour',
    prose: [
      'The day Sprig came back to Hollow Green, somebody knocked from inside a loaf of bread.',
      'The Miller cut it open. A little brown trout fell onto the flour board, spat out a brass house number, and expired. Mistress Heron turned the number over with the tip of her beak. “Fourteen, Lower Apricot Lane. I used to buy buttons there.”',
      'Sprig knew that lane. He had carried its people uphill the night the sea took it. He had also carried the order to shut the floodgate. Being a small root-walker with quick feet had once seemed an uncomplicated sort of luck.',
      'Three more knocks travelled up the millrace. Sprig followed them into the Old Wood. Old Gnarl stood knee-deep in the channel, driving numbered doors into the mud. Sprig unhooked the doors with his Root Whip. The old fellow sat down hard in the sawdust and began, very quietly, to weep.',
      'Somebody had written on the last door in wet chalk. Sprig. Bring a cup. Our tap has gone salt. Only his sister Nell ever ended a letter like that.',
    ],
    objective: 'Follow the millrace from Hollow Green and free three doors before the water reaches the mill wheel.',
    boss: 'Old Gnarl. Jump his ground strikes and whip a door loose each time his arm sticks in the bank. The last door unfolds into a footbridge to the Mountain Road.',
    token: { need: 3, one: 'door', many: 'Doors freed', done: 'A numbered door, freed', shape: 'door' },
  },
  {
    n: 2, area: 'mountain', title: 'The Mountain Wears a Tablecloth',
    prose: [
      'From far off, Tableback looked flat enough to lay supper on. Up close it was all knees and elbows. Sprig climbed into its white cloud with Nell’s old enamel cup knocking against his belt.',
      'Mevrou Hadeda sat beside three eggs on a narrow shelf. She had once paid Sprig for fetching them. Apparently this had given her a permanent opinion of his climbing. “Left foot higher,” she said. “You still do that funny thing with your ankle.”',
      'Above her, the Old Pincushion had caught a signal flag in its flowering crown. Each south-easter gust pulled the cord tighter. Sprig scrambled up between showers of needles and picked apart the sailor’s knot with his teeth. The flag streamed out over the city of Kettlebay. From the drowned quarter came a flash of answering glass.',
      'At his feet the flagpole bent, then straightened. Far below, a counterweight lifted the iron lid off the Miller’s well.',
    ],
    objective: 'Climb three wind shelves, shelter in the cloud breaks, and reach the signal mast.',
    boss: 'The Old Pincushion. Duck behind granite during its volleys. Cross after each leap and cut the flag bindings with the Root Whip. Descend through the opened well.',
    gear: 'A Coat for Weather: collect two scraps of moss lining from abandoned lookout huts. Mistress Heron stitches them into a Moss Cloak.',
    token: { need: 3, one: 'wind shelf', many: 'Wind shelves', done: 'A wind shelf reached', shape: 'flag' },
  },
  {
    n: 3, area: 'tunnel', title: 'What the Well Remembered',
    prose: [
      'The well smelled of wet pennies. Halfway down, Sprig found the nick he had cut in the ladder as a boy. Nell had cut hers a rung lower and insisted this proved she was taller underwater.',
      'At the bottom lay the Miller’s Acorn Hammer. Sprig hefted it and broke through the bramble wall. Beyond it, the Burrow Mother slept across a drain, her babies tucked into the curled fingers of a stone saint. Every time the water rose she woke and packed another mouthful of earth into the outlet. On the other side of that plug, somebody was trying to breathe.',
      'Sprig took the smallest baby first. The mother came after him like a landslide. By the third trip she had realised where he was going. She carried the last two herself.',
      'The drain coughed. A voice came through from the barrows. “About time. I’ve been dead forty years and I still have to clear my own gutters.”',
    ],
    objective: 'Take the loan hammer beside the ladder, break the bramble wall, and move three litters from the drain to high shelves.',
    boss: 'The Burrow Mother. Dodge her digging charges while carrying the first two litters. On the third trip, open the high nesting chamber and let her pass. The cleared drain leads into the barrows.',
    token: { need: 3, one: 'litter', many: 'Litters moved', done: 'A litter, carried to safety', shape: 'bulb' },
  },
  {
    n: 4, area: 'barrows', title: 'A Witness Under Oath',
    prose: [
      'The Barrow-Wight wore a burial shroud and half-moon spectacles. The spectacles kept sliding through his nose.',
      '“I recorded the flood inquiry,” he said. “I distinctly remember acquitting everybody.”',
      'Sprig set Number Fourteen on his desk. The Wight’s hand began to write without him. One line appeared on the blotter over and over. All houses accounted for.',
      'Sprig chased the blotter through a hall of sliding tombs while the Wight tried to stamp him FILED. Three buried witness bells still had their tongues. Sprig rang them with his Seed Sling. At the third note the Wight’s hand opened. In its palm lay the evacuation tally. Fourteen houses had never answered roll call. Somebody had counted their closed shutters as a reply.',
      '“My spectacles, please,” said the Wight. Sprig put them back for him. Together they read the signature at the foot of the tally. The Hunt-Master had signed from his saddle at the gate of Goosebridge Castle.',
    ],
    objective: 'Carry Number Fourteen through the records hall and ring the three witness bells.',
    boss: 'The Barrow-Wight. Bait his stamp onto sliding tomb lids to hold them still long enough to line up each bell shot. Take his signed tally up the Barrow Lift.',
    token: { need: 3, one: 'witness bell', many: 'Witness bells rung', done: 'A witness bell rings', shape: 'bell' },
  },
  {
    n: 5, area: 'downs', title: 'The Man Who Shut the Gate',
    prose: [
      'The Hunt-Master had put a kitchen chair beside the castle gate. One leg was short. A folded piece of paper kept it steady.',
      '“I waited here for your all-clear,” Sprig said.',
      '“I know.”',
      '“Did you hear the people on the far side?”',
      'The Hunt-Master picked up his horn. Sprig knew the old trick. After the long call the man always needed one extra breath. Once, on freezing mornings, Sprig had held the horn inside his coat so the brass would spare his master’s lips.',
      'He let the old man blow. On the breath after, his seed struck the mouthpiece clean away.',
      'The chair tipped. Sprig unfolded the sheet beneath its foot. It was his own dispatch, still sealed. He had spent eleven years afraid of what he had carried. The man entrusted with reading it had needed a steady chair.',
      'Beyond the gate, grapevines had climbed the castle windows. Every bunch held fourteen little reflections of the drowned houses.',
    ],
    objective: 'Cross the Downs under spear fire and lower the two barriers at the castle gate.',
    boss: 'The Hunt-Master. Clear his hounds, evade the spear, and shoot the horn after its long call. Open the gate and take the dispatch into the vines.',
    gear: 'The Squire’s First Lance: find the broken shaft in the kennel loft and the thorn head beneath the practice dummy. Squire Gander fits them into a Thorn Pike for Sprig.',
    token: { need: 2, one: 'barrier', many: 'Barriers lowered', done: 'A barrier lowered', shape: 'lever' },
  },
  {
    n: 6, area: 'vines', title: 'Grapes for the Missing',
    prose: [
      'The first page of Sprig’s dispatch was a map. The second was a list of fourteen families and a recipe for apricot jam. Nell had written the recipe in the margin because paper was dear.',
      'Sprig followed her pencil line into the vineyard at Copperbosch. The Old Vine grew out of a supper table laid for fourteen. One of its roots went into every empty plate. Its fruit was almost ripe. Inside a grape, a woman was taking in washing. As Sprig watched, she pegged up a shirt three times.',
      'He broke the irrigation pots. Between lashes of the vine he turned the channels downhill. Fresh water reached the roots. The woman in the grape finished pegging up the shirt and went inside.',
      'At the bottom of the vineyard, a dry furrow filled. A paper boat came sailing upstream. Nell had folded it from a fishmonger’s bill. On the back she had drawn a bird with boots on. Sprig laughed for the first time since the trout died. He knew exactly which bird she meant.',
    ],
    objective: 'Reroute three irrigation channels into the dry furrow beneath the vineyard.',
    boss: 'The Old Vine. Use its sweeping lashes to smash the clay covers, then turn each exposed sluice between attacks. Follow the paper boat to Boot Heron’s ferry.',
    token: { need: 3, one: 'channel', many: 'Channels turned', done: 'A channel turned downhill', shape: 'wheel' },
  },
  {
    n: 7, area: 'vlei', title: 'The Ferry Takes Buttons',
    prose: [
      'Boot Heron charged one button a crossing. Nobody knew what he did with them until Sprig went below deck and saw the constellations sewn into the ceiling. The ferryman’s eyesight was going. At night he steered by touch.',
      '“I took your sister down once,” he said. “Never fetched her back. A small distinction. Keeps me up all the same.”',
      'They crossed Mirror Vlei between drowned rooftops. The ferry lurched. Out of the reeds rose a great white pelican with the chain of the old toll boom tangled round its bill. Every time it tried to scoop a fish, the ferry went backwards.',
      'Sprig ran the length of the bucking deck and slipped the chain a link at a time. On the last lurch his enamel cup went overboard. A hand reached through an upstairs window, caught it by the handle, and set it on the sill.',
      'Boot Heron tied up beside the window. Inside, the wallpaper was dry.',
    ],
    objective: 'Keep the ferry afloat across three reed channels and bring it alongside Number Fourteen.',
    boss: 'The Toll Pelican. Jump the sweeping chain, shoot its catches when the bird surfaces, and release the boom before the ferry hits the roof tiles.',
    token: { need: 3, one: 'mooring post', many: 'Reed channels crossed', done: 'A reed channel crossed', shape: 'post' },
  },
  {
    n: 8, area: 'fourteen', title: 'Number Fourteen, Lower Apricot Lane',
    prose: [
      'Nell had grown older. That was the first thing. Sprig had somehow expected to find the girl he had left. Instead a grey-haired root-walker stood at the stove scorching onions.',
      '“You brought the small cup,” she said.',
      '“You asked for a cup.”',
      '“Yes. Well. That is certainly one.”',
      'They ate the onions. Upstairs a tide mark crept across the bedroom ceiling. Nell showed him the street through a knot in the shutters. Fourteen houses hung in a bubble under the vlei. At the far end a woman in a blue municipal coat walked the same beat with a measuring rod.',
      '“The Keeper allows us yesterday’s water every morning,” Nell said. “She has begun to give us yesterday’s morning, too.”',
      'A silverfish big as a mattress wriggled out of the wallpaper and ate the last sentence off Nell’s tide chart. They cornered it in the pantry. Nell rescued the chart. “You can shoot straight,” she told Sprig. “I can read a tide. This time we go together.”',
    ],
    objective: 'Search three rooms as their waterlines rise and recover Nell’s tide chart.',
    boss: 'The Almanac Silverfish. Use the pantry shutters to funnel it into lamplight, then sling seeds to shake the stolen chart strips from its scales. Nell marks a way out through the salt pans.',
    token: { need: 3, one: 'room', many: 'Rooms searched', done: 'A room searched: a strip of the tide chart', shape: 'page' },
  },
  {
    n: 9, area: 'pans', title: 'An Inch of Salt',
    prose: [
      'On the pans outside White Kettle, the sky lay so perfectly underfoot that Sprig felt seasick walking across it. Nell tested the crust with her measuring stick. In all those years below the vlei she had learnt to leave room beside her for somebody who was no longer there. Sprig kept stepping into that room. Neither mentioned it.',
      'A salt ram followed their reflections beneath the crust. When Sprig ran, it ran. When he stopped, its white horns punched up beside his boots. Nell tried walking backwards and fell on her backside. The ram fell over too.',
      '“Oh,” said Nell. “It’s an idiot.”',
      'They led it towards the brine wheels, where the reflection of the sun looked like a second ram. It charged magnificently. Salt shattered. In the newly opened channel the real sea was moving uphill, drawn towards the Keeper’s pumping station at Bellows Pass.',
    ],
    objective: 'Find a safe route across three salt pans and release the jammed brine wheel.',
    boss: 'The Looking-Glass Ram. Watch its reflection to dodge horn strikes, then angle the three wheel mirrors until it charges the salt dam.',
    gear: 'In the Salt Locker: retrieve the cooper’s key from a dry wheel bucket and open her locker before leaving the pans. Inside hangs her spare Bark Mail.',
    token: { need: 3, one: 'salt cairn', many: 'Pans crossed', done: 'A safe way across a pan', shape: 'stone' },
  },
  {
    n: 10, area: 'pass', title: 'The Pass That Breathed',
    prose: [
      'The pump at Bellows Pass had been built inside a kloof. At every intake of breath the reeds bent inland. At every exhalation the whole mountainside smelled of somebody else’s low tide.',
      'A young pumpjack showed them where his father had marked the safe pressure in red. The needle stood a hand’s breadth above it. “She said the people under the lake needed another day,” he said. The red line had been painted over eleven times.',
      'In the engine room a brass dassie ran inside a wheel. There was a winding key between its shoulder blades and a tiny grease cup behind each ear. Sprig caught the key with his whip while Nell eased the wheel to a stop. The dassie sat down. Under the machinery’s racket it had been squeaking for oil all these years.',
      'They oiled its ears. In the sudden quiet they heard fourteen distinct knocks from inside the return pipe. Then came a fifteenth. Three slow taps. The young pumpjack went white. “That’s my dad.”',
    ],
    objective: 'Cross the piston galleries and lower the pump pressure to the red mark.',
    boss: 'The Brass Dassie. Dodge its flywheel, vent two steam valves, and catch its winding key when the wheel slows. Enter the exposed return pipe.',
    token: { need: 3, one: 'pressure valve', many: 'Valves eased', done: 'A valve eased toward the red mark', shape: 'wheel' },
  },
  {
    n: 11, area: 'light', title: 'A Man in the Speaking Tube',
    prose: [
      'The return pipe came out at Cape Candlestick. Below the lighthouse, two oceans’ worth of weather seemed to be arguing over a small patch of rock.',
      'The missing pumpman sat in the lamp room eating limpets. He had lived there three months. Whenever he tried to leave, the lighthouse lens swung after him. What the light touched turned flat and black on the rock. He showed them his left heel. It peeled up at the edges like paper.',
      'Each dusk the lenskeeper, an enormous candle moth, polished the glass with its belly. Sprig saw the trouble when it spread its wings. Fourteen little squares of lamplight had burnt holes clear through them. The moth had been keeping those houses warm.',
      'Nell took the lamp down herself. The pumpman trimmed its wick. Working together they turned the lens inland, towards the old receiving tower. In the beam appeared a woman in a blue coat, holding a door shut with her shoulder.',
    ],
    objective: 'Reach the lamp room between sweeps of the beam and turn the lens towards the receiving tower.',
    boss: 'The Candle Moth. Move in its wing shadows and shoot the three mirror latches as it passes. Each released mirror narrows the beam until Nell can safely lift the lamp.',
    token: { need: 3, one: 'lens crank', many: 'Lens cranks turned', done: 'A crank of the lens, turned inland', shape: 'lever' },
  },
  {
    n: 12, area: 'gorge', title: 'The Unfinished Bridge',
    prose: [
      'The bridge to the receiving tower ended halfway across a red sandstone gorge. On the far side, an elderly mason was still laying stones in midair. Each sank as soon as he turned his back.',
      'Sprig recognised the cut of his apron. “You built Lower Apricot Lane.”',
      '“Twice,” the mason said. “Once for people. Once from memory. Got the front step of Fourteen wrong.”',
      '“Three inches too high,” said Nell. “I trip over it every morning.”',
      'The mason smiled. “Somebody lives there, then.”',
      'At the sound of his relief the unfinished bridge gathered itself into a long stone back and stood up. Sprig ran along it while Nell called the order of the mason’s marks. One by one he knocked the keystones home. When the bridge finally lay still, the mason took his apron off and crossed it barefoot. He wanted to feel whether his last piece of work was level.',
      'In the receiving tower hung a map of Kettlebay. A heavy brass weight marked RETURN hung directly above Goosebridge Castle.',
    ],
    objective: 'Carry the mason’s three keystones across the moving spans to reach the receiving tower.',
    boss: 'The Spanback. Ride its arches as they buckle. Seat one stone at each low point, then cross its settled back to inspect the RETURN weight.',
    gear: 'The Rafter Bow: take the mason’s short detour under the last arch. Collect his bow and its waxed string from opposite scaffolds. He restrings the Longbow for Sprig.',
    token: { need: 3, one: 'keystone', many: 'Keystones carried', done: 'A keystone, carried', shape: 'stone' },
  },
  {
    n: 13, area: 'kite', title: 'What the Weight Weighed',
    prose: [
      'Nell did the arithmetic on the back of her jam recipe. Dropping the RETURN weight would raise the fourteen houses. It would also send eleven years of borrowed seawater through Hollow Green. The Keeper had been holding the door against that sum for a very long time.',
      'Sprig looked at all the little blue lines on the map. As a boy he had dragged one ink-stained finger from Goosebridge’s inkwell to its towers and made them shine. “What happens if the ward carries water?”',
      '“Wet ink,” said Nell. Then she looked again. The old leylines ran downhill to the abandoned harbour.',
      'Someone had nailed the map to a living kite. The moment Nell loosened its corners, the great paper bird took off through the tower roof. Sprig caught its tail. He spent the flight home hanging by one hand above fields of yellow flowers, trying with the other to fold a bird that had emphatic views on folding.',
      'They landed in the Miller’s duck pond. The map floated. So did all three of them.',
    ],
    objective: 'Release the map, ride it back to Hollow Green, and preserve the three harbour routes marked on its folds.',
    boss: 'The Surveyor’s Kite. Jump between its spars, avoid the snapping tail, and lash down each fold when a gust slackens. Land beside the castle inkwell.',
    token: { need: 3, one: 'harbour route', many: 'Routes kept', done: 'A harbour route, kept on its fold', shape: 'page' },
  },
  {
    n: 14, area: 'ward', title: 'The Last Dry Street',
    prose: [
      'The old castle inkwell was half empty. The Miller brought soot. Mistress Heron brought Gilded Leaves beaten thin enough to carry a current. Boot Heron came with a bucket of buttons. Nobody could think of a use for these, but it was good to see him.',
      'Sprig traced the first leyline to the Bramble Tower. A blue thread ran down the street gutter. He traced the second through the market. Beneath the cobbles the old harbour gate began to lift.',
      'At the third tower stood an empty blue coat with the Keeper’s orders stitched inside its cuffs. Every time Sprig finished a line it wiped the ink away. Nell stepped into the gutter and took the coat by its sleeves. “I’ve done washing for eleven years,” she said. “You’re going to wish you had buttons.”',
      'Boot Heron tipped his bucket. They buttoned the coat round the tower rail. The third line ran unbroken to the sea. Under the castle, the Keeper took her shoulder off the door.',
    ],
    objective: 'Trace three leylines from the inkwell and defend their towers through three waves until all harbour gates open.',
    boss: 'The Bailiff’s Coat. Relight any line it wipes, drive its loose sleeves towards Nell with sling shots, and hold the third tower while she fastens it. Enter the chamber below the keep.',
    token: { need: 3, one: 'leyline', many: 'Leylines traced', done: 'A leyline traced to its tower', shape: 'drop' },
  },
  {
    n: 15, area: 'keep', title: 'The Woman at the Door',
    prose: [
      'The Keeper of the Last Ward had a groove in her shoulder deep enough to hold a spoon. Behind her door Sprig could hear crockery shifting in fourteen kitchen cupboards.',
      '“I tried opening it once,” she said. “The water reached the first cradle before I could close it.”',
      'Nell laid the wet map at her feet. “We’ve dug you another way.”',
      'The Keeper looked at the map. For eleven years she had trusted nothing but the pressure against her shoulder. When Sprig reached for the latch, she fought him.',
      'He let her break his slingshot against the third harbour wheel. The wheel caught the broken fork and held. Water rushed past his ankles, turned at the shining lines and went singing out to sea. The Keeper took one step aside. Nell opened the door.',
      'Fourteen houses rose at low tide. A woman in an apron came out of Number Six to complain that somebody had moved her washing line. The Keeper sat on the step and laughed until she needed help getting up.',
      'That evening Nell put the large cup beside Sprig’s bed. Something knocked against the enamel. Inside lay a green plum, a dry train ticket and a note in their mother’s unmistakable hand.',
      'Change at Red Karoo Junction. Bring your sister.',
      'Their mother had never seen a train.',
    ],
    objective: 'Keep all three harbour wheels open long enough to raise Lower Apricot Lane.',
    boss: 'The Keeper of the Last Ward. First dodge her measuring rod and sling open the outer wheel. Then jump the flood pulses and whip the middle wheel into its catch. At the final wheel, wedge Sprig’s slingshot in the teeth while Nell lifts the latch.',
    token: { need: 3, one: 'harbour wheel', many: 'Harbour wheels open', done: 'A harbour wheel, opened', shape: 'wheel' },
  },
];

/** The chapter told in an area, if any. */
export const chapterOf = (a: AreaId): Chapter | undefined => CHAPTERS.find((c) => c.area === a);
/**
 * How many of a chapter's paragraphs open it: shown before it is played. The rest (the boss, and how it ended) are
 * shown once the boss is down, so nothing is told before it is played. The writing itself is unchanged.
 */
export const OPENS: Record<number, number> = { 1: 3, 2: 2, 3: 1, 4: 2, 5: 4, 6: 2, 7: 2, 8: 6, 9: 3, 10: 2, 11: 2, 12: 5, 13: 3, 14: 2, 15: 3 };
export const openingOf = (c: Chapter) => c.prose.slice(0, OPENS[c.n] ?? 1);
export const conclusionOf = (c: Chapter) => c.prose.slice(OPENS[c.n] ?? 1);
/** The campaign's next chapter: the first whose boss is still standing (none once all are down). */
export const nextChapter = (s: Save): Chapter | undefined => { const a = LEVELS.find((x) => !levelCleared(s, x)); return a ? chapterOf(a) : undefined; };
/** Where the campaign points from here, for the HUD: nothing inside the chapter itself (its own objective shows). */
export function campaignGoal(s: Save, here: AreaId): string | null {
  const c = nextChapter(s);
  if (!c || here === c.area) return null;
  const way = here !== 'green' ? 'from Hollow Green' : c.area === 'wood' ? 'west from the mill' : 'read the Waystone by the signpost';
  return `Chapter ${c.n}, ${c.title}: ${way}`;
}
/** The ids of a level's objective pieces. */
export const tokenIds = (a: AreaId) => { const c = chapterOf(a); return c ? Array.from({ length: c.token.need }, (_, i) => `tok_${a}_${i + 1}`) : []; };
