// What the people of Hollow Green say, and the quests they give: pure, so it can be tested.
import { SAILS, COLLARS, EGGS, picksOf, completeQuest, rewardText, levelOpen, LEVELS, levelCleared, type Save } from './rpg';
import { chapterOf } from './story';
import type { NpcId } from './world';

export interface Choice {
  label: string;
  /** What choosing it does to the save; returns the words that follow (if any). */
  act?: (s: Save) => string | void;
  /** Open the shop after choosing. */
  shop?: boolean;
}
export interface Talk { lines: string[]; choices: Choice[] }

const bye: Choice = { label: 'Goodbye' };
/** Where the sails still to find are, as the Miller guesses. */
const SAIL_HINTS: Record<string, string> = {
  sail_tunnel: 'one went down my own well, into the old tunnel',
  sail_wood: 'one blew into the tallest tree in the Old Wood',
  sail_downs: 'one caught on the high ridge past the Barrow Lift, out on the downs',
  sail_barrows: 'and one was carried off to the barrows, past the bramble in the tunnel',
};

export function talk(s: Save, who: NpcId): Talk {
  const first = !s.met.includes(who);
  switch (who) {
    case 'wizard': {
      const q = s.quests.hunt;
      // the Hunt-Master is the fifth chapter's: until the Downs are open, the wizard points Sprig at the chapter in front of him
      if (q === 'none' && !levelOpen(s, 'downs')) {
        const next = LEVELS.find((a) => !levelCleared(s, a)) ?? 'wood', c = chapterOf(next)!;
        return {
          lines: [
            first ? 'Ah, a little root-walker who left the hunt! Welcome to Hollow Green.' : 'Back again, little one.',
            next === 'wood'
              ? 'Did you hear the knocking in the Miller’s bread? It came up the millrace from the Old Wood. Old Gnarl is up to something in the channel. Go west, past the mill.'
              : `The next road is ${c.title.replace(/^The /, 'the ')}. The Waystone by the signpost will take you.`,
            'The Hunt-Master holds the castle gate far off on the Downs. That is a fight for later, when you are stronger.',
          ],
          choices: [bye],
        };
      }
      if (q === 'none') return {
        lines: [
          first ? 'Ah, a little root-walker who left the hunt! Welcome to Hollow Green.' : 'Back again, little one.',
          'The Hunt-Master holds the castle gate at the far end of the downs, and while he stands, the road home to Goosebridge is shut.',
          'Bring him down. And do look in on the Miller: the hunt did his mill no kindness.',
        ],
        choices: [{ label: 'I’ll face the Hunt-Master', act: (v) => { v.quests.hunt = 'active'; return 'Strike while he is winded from his horn. And mind his spears.'; } }, { label: 'Not yet' }],
      };
      if (q === 'active' && !s.bossBeaten) return {
        lines: ['The Hunt-Master waits past the Barrow Lift, at the castle gate. Strike while he winds his horn: he is winded after, too.', 'If the way is hard, grow stronger first. Mistress Heron sells good gear for leaves.'],
        choices: [bye],
      };
      if (q === 'active' && s.bossBeaten) return {
        lines: ['You brought him down! I heard the horn go quiet from here. The road to Goosebridge is open.'],
        choices: [{ label: 'It was nothing', act: (v) => { completeQuest(v, 'hunt'); return `The wizard pays you from his own purse: ${rewardText('hunt')}. And the castle gate stands open.`; } }],
      };
      return { lines: ['Goosebridge is waiting for you, little one, whenever you are ready.'], choices: [bye] };
    }
    case 'miller': {
      const q = s.quests.sails, n = s.sails.length;
      const missing = Object.keys(SAIL_HINTS).filter((id) => !s.sails.includes(id)).map((id) => SAIL_HINTS[id]);
      if (q === 'none') return {
        lines: [
          'My sails! The hunt tore all four off my mill in the night and flung them who knows where.',
          `I think ${missing.slice(0, 2).join(', and ')}. Bring them back and my mill will turn again.`,
        ],
        choices: [{ label: 'I’ll find your sails', act: (v) => { v.quests.sails = 'active'; return `${n ? `You have ${n} already! ` : ''}Bless you. Four sails, mind.`; } }, { label: 'Not now' }],
      };
      if (q === 'active' && n < SAILS) return {
        lines: [`${n} of ${SAILS} sails. Still out there: ${missing.join('; ')}.`],
        choices: [bye],
      };
      if (q === 'active') return {
        lines: ['All four! Look at them. Help me hang them back up.'],
        choices: [{ label: 'Hang the sails', act: (v) => { completeQuest(v, 'sails'); if (!v.owned.charm.includes('protea')) v.owned.charm.push('protea'); return `The mill turns again! The Miller gives you ${rewardText('sails')}, and a Protea Charm (+1 heart) to wear from the stall.`; } }],
      };
      return { lines: ['Hear her turn! Flour for the whole green, thanks to you.'], choices: [bye] };
    }
    case 'heron':
      return {
        lines: [first ? 'Coins? No, no: Gilded Leaves, little one. I trade in leaves. Have a look.' : 'Something sharp for the road? Or something lucky?'],
        choices: [{ label: 'Show me your wares', shop: true }, bye],
      };
    case 'gander': {
      const q = s.quests.collars;
      if (q === 'none') return {
        lines: [first ? 'Squire Gander, at your service! Youngest goose of Goosebridge, and its finest lance, nearly.' : 'Ready to help with my training?',
          `To prove myself I need ${COLLARS} war-dog collars, and I am not quick enough to catch the dogs. Will you?`],
        choices: [{ label: 'I’ll bring you collars', act: (v) => { v.quests.collars = 'active'; return 'Splendid! The dogs drop them when they fall. Watch the downs and the wood.'; } }, { label: 'Not now' }],
      };
      if (q === 'active' && s.collars < COLLARS) return { lines: [`${s.collars} of ${COLLARS} collars. The dogs run on the downs, and in the wood.`], choices: [bye] };
      if (q === 'active') return {
        lines: [`${COLLARS} collars! Now no one can say I am not a proper squire. Here, let me show you something.`],
        choices: [{ label: 'Show me', act: (v) => {
          completeQuest(v, 'collars');
          if (picksOf(v, 'double') === 0) { v.picks.push('double'); return `Gander teaches you the Leaf Glide (jump again in mid-air), and pays ${rewardText('collars')}.`; }
          v.leaves += 15; return `You glide already! Gander pays ${rewardText('collars')}, and fifteen leaves more.`;
        } }],
      };
      return { lines: ['Hup! Hup! Practising my charge. Thank you, friend.'], choices: [bye] };
    }
    case 'hadeda': {
      const q = s.quests.eggs, n = s.eggs.length;
      const where: Record<string, string> = {
        egg_lookout: 'one rolled up and up, to the lookout ledges above the road',
        egg_shelf: 'one fetched up on the sandstone shelf, past the pit',
        egg_rockfall: 'and one went all the way west to the rockfall, where the Pincushion stands guard',
      };
      const missing = Object.keys(where).filter((id) => !s.eggs.includes(id)).map((id) => where[id]);
      if (q === 'none') return {
        lines: [
          first ? 'HA-HA-HAAA! Oh! Forgive me, little one. I shout when I am upset, and I am very upset.' : 'HA-HAA! You again. Have you thought about my eggs?',
          'The wind came down off the mountain like a broom, swept my nest clean out of the silver tree, and my three eggs rolled away down the road.',
          `${n ? `You have found ${n} already! ` : ''}Will you bring them back to me? Carefully, mind.`,
        ],
        choices: [{ label: 'I’ll find your eggs', act: (v) => { v.quests.eggs = 'active'; return `Bless your roots. I think ${missing.slice(0, 2).join(', and ')}.`; } }, { label: 'Not now' }],
      };
      if (q === 'active' && n < EGGS) return { lines: [`${n} of ${EGGS} eggs. Still out there: ${missing.join('; ')}.`], choices: [bye] };
      if (q === 'active') return {
        lines: ['All three! And not a crack on them. HA-HA-HAAA! That one was a happy shout.'],
        choices: [{ label: 'Give her the eggs', act: (v) => {
          completeQuest(v, 'eggs');
          if (!v.owned.charm.includes('quill')) v.owned.charm.push('quill');
          return `Mevrou Hadeda pays you ${rewardText('eggs')}, and pulls a Hadeda Quill from her own wing: wear it from the stall, and run 12% faster.`;
        } }],
      };
      return { lines: ['The chicks will hatch any day now. Come back and hear them shout!'], choices: [bye] };
    }
    case 'nell': {
      if (s.area === 'lane') return {
        lines: [
          'Fourteen houses, up at low tide. The woman at Number Six says somebody moved her washing line.',
          'There’s a note in the big cup. Our mother’s hand: “Change at Red Karoo Junction. Bring your sister.”',
          'She never saw a train in her life, Sprig. I’ll fetch my coat.',
        ],
        choices: [bye],
      };
      return {
        lines: [
          first ? 'You brought the small cup.' : 'The tide mark is on the ceiling again.',
          first ? 'Yes. Well. That is certainly one. Sit. The onions are nearly burnt, which is how you like them.' : 'You can shoot straight. I can read a tide. This time we go together.',
        ],
        choices: [bye],
      };
    }
    case 'child': {
      const tips = [
        'The bramble in the tunnel? Nothing gets through. Only a heavy blow: a hammer, or a Bramble-Knight’s whip.',
        'Up in the Old Wood the trees have ladders. The tallest has a sail in it! I saw it.',
        'Mistress Heron sells weapons, armour and even spells. The pike reaches far.',
        'The well goes down and down. My mum says don’t, so I don’t.',
        'Past the Old Wood the road climbs under the great flat mountain. The hadedas there shout at everybody: HA-HA-HAAA!',
        'The Waystone by the signpost knows every road. Read it! The Old Wood first, then the Mountain Road, then down the well, then the Barrows, then the Downs.',
        'Every wild place has a big one waiting in a ring of bramble. Old Gnarl in the wood throws acorns! Hit them when they’re puffed out.',
      ];
      return { lines: [tips[(s.met.length + s.sails.length + s.collars) % tips.length]], choices: [bye] };
    }
  }
}

/** Who has something for Sprig: a new quest (!) or one ready to hand in (?). */
export function marks(s: Save): Partial<Record<NpcId, '!' | '?'>> {
  const m: Partial<Record<NpcId, '!' | '?'>> = {};
  if (s.quests.hunt === 'none' && levelOpen(s, 'downs')) m.wizard = '!'; else if (s.quests.hunt === 'active' && s.bossBeaten) m.wizard = '?';
  if (s.quests.sails === 'none') m.miller = '!'; else if (s.quests.sails === 'active' && s.sails.length >= SAILS) m.miller = '?';
  if (s.quests.eggs === 'none') m.hadeda = '!'; else if (s.quests.eggs === 'active' && s.eggs.length >= EGGS) m.hadeda = '?';
  if (s.quests.collars === 'none') m.gander = '!'; else if (s.quests.collars === 'active' && s.collars >= COLLARS) m.gander = '?';
  return m;
}
