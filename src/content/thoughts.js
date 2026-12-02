// The cat's lines. Short, dry, lower-case-ish. The cat has opinions about the human.
// A value may be an array: one is picked, never the same twice in a row.

export const INTRO = [
  '02:17...', // said to the clock by the bed: the cat looks at it first
  "He's finally asleep. Took him long enough.",
  'The screen is still warm. So is the chair. Both are mine now.',
  "The door is open. He never learns.",
  'Somebody in this city is still awake. Let us go and judge them.',
];

export const THOUGHTS = {
  pc: [
    'He stares at this for hours. It has never once fed him.',
    'Warm. Glowing. Useless.',
    'Forty tabs. One of them is playing music. He will never find which.',
    'He calls it work. It looks exactly like sitting.',
    'The little arrow runs when he moves his hand. I have tried to catch it. I will try again.',
    'He talks to it at night. It never answers. I, at least, blink.',
    'It hums. I hum better.',
  ],
  window_look: [
    'Rooftops, wires, one water tank. All of it mine after midnight.',
    'Somebody left a light on down there. Careless. I approve.',
    'Same lane as yesterday. I check anyway. That is the job.',
    'A whole town to walk through, and he sleeps through it.',
    'The moon is out. So am I, soon.',
  ],
  clock: ['02:17...', '02:17... It has said that for a while now.', '02:17... Still. Good. Morning is cancelled.'],
  bowl_eat: ['Dry. Fish-shaped. Acceptable.', 'Crunch. He buys the cheap one. I have noticed.', 'One more. For strength.'],
  bowl_empty: ['Empty. This is an emergency.', 'Empty. The bag, however, is not.'],
  bowl_pour: ['Self-service. He must never know.', 'The bag never ends. I do not ask why.'],
  fan_on: ['Wind, on demand. I am a god.', 'It turns its head and looks at nothing. Relatable.'],
  fan_off: ['Off. Now he will sweat. Justice.', 'Quiet. I prefer to be the only thing here that purrs.'],
  locked_bath: ['The room of water. No.'],
  locked_1: ['Closed. I will remember this.'],
  locked_2: ['Not my door. Yet.'],
  locked_3: ['Someone behind this one snores.'],
  lift_first: ['The box that goes down. I press nothing. It simply knows.'],
  street_first: ['Outside. Smells like chai and a little like rain.'],
  lamp: ['I touched it and it went out. I am very powerful.', 'A small sun. Badly installed.', 'It hums when it is nervous.', 'Moths. Later.'],
  bell: ['Loud. I meant to do that.', 'One ring. Somebody up there owes me fish.'],
  keyboard: ['Warm. I live here now.'],
  nap: ['Five minutes.'],
  pool: [
    'A whole room of water, outdoors, on purpose. Rich people are strange.',
    'It glows. It is still water. I am not fooled.',
    'Somebody pays to keep this wet. I would pay to keep it far away.',
  ],
  milk: ['Milk. On the ground. Free. This is the best night of my life.', 'I did not knock that over. I was simply nearby, and grateful.'],
  // the keys below wait for the code that says them once (see docs/progress/cast.md, "Needs from others")
  hoist_first: ['A cage on a string. Up we go. I have made worse choices.', 'The builders ride this. The builders are brave, or tired.'],
  villa_first: ['Glass walls, stone floors, nobody home. I will allow it.', 'So this is where the money sleeps.'],
  perch_first: ['A good seat. I have claimed it.', 'From up here everybody is beneath me. As it should be.'],
};

// The keyboard easter egg (game/easteregg.js). The monitor shows his terminal prompt.
export const TERMINAL = {
  prompt: 'visitor@webs:~$ ',
  target: 'sudo hire yatharth', // completed key by key once the cat has walked enough
  reply: ['[sudo] password for cat: ********', 'permission granted.', 'he is asleep. try the morning.'],
  idle: ['# the best commit message is the one', '# you will understand at 2 a.m.'],
};
