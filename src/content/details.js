// What each interaction point does, keyed by point id (the part after "pt_").
// kind: 'card'    opens a card with text and real links (the visitor clicks the link, so nothing is blocked)
//       'thought' the cat says a line from thoughts.js (same key)
//       'look'    the window view
//       'lift'    rides the lift
//       'bowl'    eat, or pour when it is empty (game/bowl.js)     'fan'  switches the fan
//       'lamp'    the lamp goes out for a moment                   'bell' rings it
//       'person'  somebody to bother (life/people.js adds these points itself)
// radius (optional) overrides the reach the model gave the point.
// Rule 4: no phone number and no WhatsApp link, ever.

const LINKS = {
  email: { label: 'websyatharth@gmail.com', url: 'mailto:websyatharth@gmail.com' },
  github: { label: 'GitHub · YatharthJorwal', url: 'https://github.com/YatharthJorwal' },
  instagram: { label: 'Instagram · @yatharthwebs', url: 'https://instagram.com/yatharthwebs' },
  x: { label: 'X · @yatharth404', url: 'https://x.com/yatharth404' },
};

export const DETAILS = {
  // His room
  about: {
    kind: 'card',
    kicker: 'the human',
    title: 'Yatharth Jorwal',
    // Draft copy by Claude; the owner should rewrite it in his own voice.
    body: [
      'Web developer, Delhi. Builds websites, mostly at this hour.',
      'Everything in this town is something he made, or somewhere to find him.',
    ],
    links: [LINKS.email, LINKS.github, LINKS.instagram, LINKS.x],
  },
  detent: {
    kind: 'card',
    kicker: 'on his desk',
    title: 'Detent',
    body: ['A made-to-order mechanical keyboard you build layer by layer and turn around in 3D.'],
    links: [{ label: 'Open Detent', url: 'https://detent-keys.netlify.app/' }],
  },
  terminal: {
    // unlocked by the keyboard easter egg (game/easteregg.js), not by a point
    kind: 'card',
    kicker: 'permission granted',
    title: 'sudo hire yatharth',
    body: ['You typed it. Well, the cat did. There is a whole terminal where that came from.'],
    links: [{ label: 'Open the terminal', url: 'https://yatharthwebs.site/terminal.html' }],
  },
  window: { kind: 'look' },
  pc: { kind: 'thought' },
  clock: { kind: 'thought', radius: 1.5 }, // reachable from the floor by the bedside table; on the bed the window is nearer
  bowl: { kind: 'bowl' },
  fan: { kind: 'fan' },
  locked_bath: { kind: 'thought' },

  // His building
  lift_0: { kind: 'lift' },
  lift_1: { kind: 'lift' },
  locked_1: { kind: 'thought' },
  locked_2: { kind: 'thought' },
  locked_3: { kind: 'thought' },
  locked_stairs: { kind: 'thought' },

  // The street
  espresso: {
    kind: 'card',
    kicker: 'at the coffee bar',
    title: 'CAVARO Barista One',
    body: ['He needs a machine to stay up all night. I just take a nap at four.'],
    links: [{ label: 'Explore Barista One', url: 'https://cavaro-barista.netlify.app/' }],
  },
  gemstones: {
    kind: 'card',
    kicker: 'in the velvet tray',
    title: 'Vedic Ratna',
    body: ['Nine little stones. Nine lives. I think this set is mine.'],
    links: [{ label: 'Explore Vedic Ratna', url: 'https://yatharthwebs.site/Mockup-vedicratna/' }],
  },
  auren: {
    kind: 'card',
    kicker: 'left on the bench',
    title: 'Auren Frame',
    body: ['Somebody forgot their glasses. Median I: one bold square frame, shown part by part.'],
    links: [{ label: 'Open Auren Frame', url: 'https://yatharthwebs.site/Mockup-aurenframe/' }],
  },
  pagani: {
    kind: 'card',
    kicker: 'under the cover',
    title: 'Pagani Imola',
    body: ['Something fast is asleep under there. A film in ten verses, then a car you can take apart.'],
    links: [{ label: 'Open Pagani Imola', url: 'https://pagani-imola.netlify.app/' }],
  },
  email: {
    kind: 'card',
    kicker: 'post box',
    title: 'Write to him',
    body: ['Letters go in here. He reads them in the morning, which for him is the afternoon.'],
    links: [LINKS.email],
  },
  lamp: { kind: 'lamp' }, // every street lamp, park lamp, gali lamp and villa bollard
  bell: { kind: 'bell' },
  milk: { kind: 'drink' }, // the puddle under a knocked-over cycle (game/props.js)

  // The construction site's hoist (three stops)
  hoist_0: { kind: 'lift' },
  hoist_1: { kind: 'lift' },
  hoist_2: { kind: 'lift' },

  // The backlit plaque on the villa's right gatepost
  dkcc: {
    kind: 'card',
    kicker: 'the big house',
    title: 'DKCC',
    // Draft copy by Claude; the owner should rewrite it in his own voice.
    body: [
      'DKCC is a construction company in Delhi. He built its website.',
      'You can explore this villa room by room there, too. No squeezing through the gate required.',
    ],
    links: [{ label: 'Open DKCC', url: 'https://dkcc-pvt-ltd.netlify.app/' }],
  },
  pool: { kind: 'thought' },
};

// Points with no entry here fall back to a thought using their own label.
