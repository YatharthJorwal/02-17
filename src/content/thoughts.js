// The cat's lines. Short, dry, lower-case-ish. The cat has opinions about the human.
// A value may be an array: one is picked, never the same twice in a row.

export const INTRO = [
  '02:17.',
  "He's finally asleep. Took him long enough.",
  'The screen is still warm. So is the chair. Both are mine now.',
  "The door is open. He never learns.",
  'Somebody in this city is still awake. Let us go and judge them.',
];

export const THOUGHTS = {
  pc: ['He stares at this for hours. It has never once fed him.', 'Warm. Glowing. Useless.'],
  window_look: ['The whole planet out there, and he looks at a rectangle.'],
  locked_bath: ['The room of water. No.'],
  locked_1: ['Closed. I will remember this.'],
  locked_2: ['Not my door. Yet.'],
  locked_3: ['Someone behind this one snores.'],
  lift_first: ['The box that goes down. I press nothing. It simply knows.'],
  street_first: ['Outside. Smells like chai and a little like rain.'],
  street_lamp: ['A small sun. Badly installed.', 'Moths. Later.'],
  keyboard: ['Warm. I live here now.'],
  nap: ['Five minutes.'],
};

// The keyboard easter egg (game/easteregg.js). The monitor shows his terminal prompt.
export const TERMINAL = {
  prompt: 'visitor@webs:~$ ',
  target: 'sudo hire yatharth', // completed key by key once the cat has walked enough
  reply: ['[sudo] password for cat: ********', 'permission granted.', 'he is asleep. try the morning.'],
  idle: ['# the best commit message is the one', '# you will understand at 2 a.m.'],
};
