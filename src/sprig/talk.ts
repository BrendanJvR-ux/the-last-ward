// What the people of Hollow Green say, and the quests they give: pure, so it can be tested.
import { SAILS, COLLARS, picksOf, completeQuest, rewardText, type Save } from './rpg';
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
    case 'child': {
      const tips = [
        'The bramble in the tunnel? Nothing gets through. Only a heavy blow: a hammer, or a Bramble-Knight’s whip.',
        'Up in the Old Wood the trees have ladders. The tallest has a sail in it! I saw it.',
        'Mistress Heron sells weapons, armour and even spells. The pike reaches far.',
        'The well goes down and down. My mum says don’t, so I don’t.',
        'Past the Old Wood the road climbs under the great flat mountain. The hadedas there shout at everybody: HA-HA-HAAA!',
      ];
      return { lines: [tips[(s.met.length + s.sails.length + s.collars) % tips.length]], choices: [bye] };
    }
  }
}

/** Who has something for Sprig: a new quest (!) or one ready to hand in (?). */
export function marks(s: Save): Partial<Record<NpcId, '!' | '?'>> {
  const m: Partial<Record<NpcId, '!' | '?'>> = {};
  if (s.quests.hunt === 'none') m.wizard = '!'; else if (s.quests.hunt === 'active' && s.bossBeaten) m.wizard = '?';
  if (s.quests.sails === 'none') m.miller = '!'; else if (s.quests.sails === 'active' && s.sails.length >= SAILS) m.miller = '?';
  if (s.quests.collars === 'none') m.gander = '!'; else if (s.quests.collars === 'active' && s.collars >= COLLARS) m.gander = '?';
  return m;
}
