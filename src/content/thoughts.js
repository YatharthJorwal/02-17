// The cat's lines. Short, dry, lower-case-ish. The cat has opinions about the human.
// A value may be an array: one is picked, never the same twice in a row.

export const INTRO = [
  '02:17...', // said to the clock by the bed: the cat looks at it first
  'He said “five more minutes” at midnight.',
  'His chair’s still warm.',
  'Wait. He left the door open.',
  'I can make it to the mandi before he rolls over.',
];

export const THOUGHTS = {
  pc: [
    'He named the file final. There are six of them.',
    'He won’t let me on the desk. His mouse lives here.',
    'One tab is playing music. I know which one.',
    'I walked across this once. He got very good at undo.',
  ],
  window_look: [
    'A whole tower full of water. I still prefer his glass.',
    'That pigeon on the crane knows exactly how far I can jump.',
    'I can see my shortcut from here.',
    'That dog’s been guarding the same patch of sand in his sleep.',
  ],
  clock: ['02:17. Still.', 'I’ve had three dinners in this minute.', 'The colon’s blinking. The numbers gave up.'],
  bowl_eat: ['He thinks the little orange ones taste different.', 'That one was for the road.', 'I can see the bottom. Concerning.'],
  bowl_empty: ['I can see my face in the bowl. I look hungry.', 'I’ll have to open the bag myself. Again.'],
  bowl_pour: ['If he finds out I can do this, breakfast is on me.', 'Quietly. Quietly. Oh, that was loud.'],
  fan_on: ['There goes his last electricity bill.', 'The curtain’s alive again.'],
  fan_off: ['Now I can hear the fridge.', 'He’ll wake up in a minute and blame the power cut.'],
  locked_bath: ['The bucket is in there. We have history.'],
  locked_1: ['I can hear a packet opening in there.'],
  locked_2: ['A perfectly good door, wasted.'],
  locked_3: ['That snore rattles the latch.'],
  locked_stairs: ['They put a lock on each end. What did the stairs do?'],
  lift_first: ['He takes the stairs in January. It never lasts.'],
  street_first: [
    'Cardamom. Hot oil. Somebody’s just opened a tin of fish.',
    'The pavement’s still warm. Five more minutes.',
    'Somewhere, a milk packet just hit a doorstep.',
    'I left a perfectly good smell here yesterday. Who swept?',
    'I can smell coffee. More importantly, I can smell milk.',
    'He thinks I’m asleep on his feet. That’s a sock.',
    'Two seventeen. Right on time for my rounds.',
  ],
  lamp: ['I touched it. You saw nothing.', 'The moths are going to be furious.', 'I can do the whole lane if I hurry.'],
  bell: ['I asked for fish. Just so we’re clear.', 'I felt that in my whiskers.'],
  keyboard: ['He types with ten fingers. Let’s see what four paws can do.'],
  nap: ['Wake me at 02:18.'],
  pool: ['That other cat in the water looks worried too.', 'All that water and they still put it in little glasses.', 'One paw. For research.'],
  milk: ['I’ve dealt with the spill. Send my compliments to the cycle.', 'If anyone asks, it was like this when I got here.', 'Missed a drop. Got it.'],
  fish: ['He looked away. Dinner looked back.', 'That was between me and the fish.', 'I should go. My breath is evidence.'],
  hoist_first: ['No buttons. No music. Best lift in Delhi.', 'I can see the chai stall from up here.'],
  villa_first: ['The echo just meowed back. I’ll keep an eye on it.', 'They’ve got a whole balcony for two chairs.'],
  perch_first: ['I’ll keep your spot warm.', 'Wake me at 02:18.'],
  baithak_first: ['Shoes off at the door. Good thing I came barefoot.'],
};

// The keyboard easter egg (game/easteregg.js). The monitor shows his terminal prompt.
export const TERMINAL = {
  prompt: 'visitor@webs:~$ ',
  target: 'sudo hire yatharth', // completed key by key once the cat has walked enough
  reply: ['[sudo] password for cat: ********', 'permission granted.', 'he is asleep. try the morning.'],
  idle: ['# the best commit message is the one', '# you will understand at 2 a.m.'],
};
