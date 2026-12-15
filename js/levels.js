/*
 * THE CURSED — story, characters and level designs.
 * Edit names, dialogue and maps here; the engine is in game.js.
 *
 * {name} is replaced with the heroine's name, Nimue.
 * Every level is played bottom → top (start near the bottom, exit at the top).
 *
 * Step fields:
 *   say:   [[who, text], ...]   dialogue shown when the step starts
 *   give:  'sword' | 'gun' | 'roots' | 'poppy' | 'callum'   unlocked after the dialogue
 *   spawn: ['groupId', ...]     enemy groups that appear when the step starts
 *   goal:  text shown at the top of the screen
 *   reach: {x, y, r}  or {x, y, above: Y}   complete by walking there (or above line Y)
 *   clear: true       complete when the spawned groups (or all enemies) are defeated
 *   drive: true       complete when the player gets into a vehicle
 *   open:  'gate'     removes walls with that id when the step is complete
 *   tip:   text shown as a hint when the step starts
 *
 * Enemy unit kinds: raider, gunner, wolf, brute, boss, car (a raider car with a driver and a shooter)
 */
window.CURSED = {
  title: 'THE CURSED',

  characters: {
    hero:   { name: '{name}', color: '#ff8a80' },
    poppy:  { name: 'Poppy',  color: '#a5d6a7' },
    callum: { name: 'Callum', color: '#90caf9' },
    dad:    { name: 'Dad',    color: '#ffcc80' },
    mum:    { name: 'Mum',    color: '#f8bbd0' },
    warden: { name: 'The Warden', color: '#ef5350' },
    bandit: { name: 'Highwayman', color: '#bcaaa4' },
  },

  prologue: [
    { title: 'Thornbury', text: 'In the quiet village of Thornbury, between the hills and the old forest, lived a girl named {name}.' },
    { title: 'The Gift', text: '{name} was born with a power nobody could explain. Flowers turned towards her. Roots moved when she called them.' },
    { title: 'The Secret', text: 'Her mum and dad taught her to hide the gift, and they taught her to fight. But secrets do not stay buried.' },
    { title: 'The Blackcoats', text: 'One night, the Blackcoats rode into Thornbury. They were looking for her.' },
  ],

  // end of Chapter 1 (leads straight into Chapter 2)
  ending: [
    { title: 'Ravensgate', text: 'The great gates of Ravensgate swung open. {name}, Poppy and Callum stepped into the city of the witch.' },
    { title: 'End of Chapter 1', text: 'Morwenna was waiting at the top of her tower. And she already knew {name}\'s name.' },
  ],

  // Chapter 2: The Hollow Hunt (3D chase, see runner.js)
  chapter2: {
    name: 'The Hollow Hunt',
    intro: [
      { title: 'Chapter 2: The Hollow Hunt', text: 'Morwenna laid the sword on her table. "This blade is not cursed," she said. "It is a lock."' },
      { title: 'The Lock', text: '"Under this city is a gate. Behind it are the Hollow, demons of ash and hunger. The sword keeps the gate shut."' },
      { title: 'The Gate Breaks', text: 'The tower shook. "Mordaunt has spilled blood on the gate stones," said the witch. "Take the sword west, to the sea, and sail for Avalon."' },
      { title: 'Run', text: '"I shall slow them down. Now, child: run. And whatever you hear behind you, do not stop."' },
    ],
    outro: [
      { title: 'The Grey Gull', text: 'The trawler pulled away from the quay. On the dockside, the Hollow howled. They cannot cross running water.' },
      { title: 'At Sea', text: 'For the first time in two days, {name} sat down. Callum put his jacket round her shoulders, and she let him.' },
      { title: 'Coming Next', text: 'Chapter 3: The Grey Sea. Boat battles on the way to the Isle of Avalon. Coming in the next update.' },
    ],
  },
  comingChapters: ['The Grey Sea', 'The Isle of Avalon', 'War for Avalon'],

  levels: [
    // ------------------------------------------------------------------ 1
    {
      name: 'Night of Ashes', w: 1400, h: 2200, night: true, ground: 'village', wind: 0.35,
      intro: [{ title: 'Episode 1: Night of Ashes', text: '{name} was walking home from the river when she saw flames rising over Thornbury.' }],
      start: { x: 700, y: 2100 },
      loadout: { weapons: ['knife'], ammo: 0, roots: false, allies: [] },
      roads: [{ x: 640, y: 0, w: 120, h: 2200, type: 'dirt' }],
      walls: [{ x: 0, y: 150, w: 630, h: 18, type: 'fence' }, { x: 770, y: 150, w: 630, h: 18, type: 'fence' }],
      cottages: [
        { x: 60, y: 480, w: 540, h: 1560, n: 10 },
        { x: 800, y: 320, w: 540, h: 1720, n: 12 },
      ],
      home: { x: 450, y: 300, w: 140, h: 90 },
      burning: 0.55,
      trees: [{ x: 0, y: 170, w: 70, h: 2030, n: 45, spacing: 0.6 }, { x: 1330, y: 170, w: 70, h: 2030, n: 45, spacing: 0.6 }, { x: 0, y: 0, w: 1400, h: 145, n: 60, spacing: 0.6 }],
      pickups: 8,
      groups: [
        { id: 'g1', x: 700, y: 1700, r: 80, units: [['raider', 3]] },
        { id: 'g2', x: 430, y: 1250, r: 80, units: [['raider', 2], ['gunner', 1]] },
        { id: 'g3', x: 960, y: 880, r: 80, units: [['raider', 3]] },
        { id: 'amb', x: 720, y: 640, r: 110, wave: true, units: [['raider', 4], ['gunner', 1]] },
        { id: 'amb2', x: 300, y: 560, r: 60, wave: true, units: [['raider', 2]] },
        { id: 'chase', x: 700, y: 1050, r: 120, wave: true, units: [['raider', 4], ['gunner', 1]] },
      ],
      steps: [
        { say: [['hero', 'Thornbury... it\'s on fire! Mum! Dad!']], goal: 'Get home to your parents', reach: { x: 520, y: 430, r: 60 }, tip: 'Drag anywhere to move. Your knife flies at enemies by itself, or tap anywhere to throw.' },
        {
          say: [
            ['dad', '{name}... they came for you. For your gift.'],
            ['mum', 'Take this sword. Carry it to the witch Morwenna in the city of Ravensgate. Only she can lift its curse.'],
            ['dad', 'When you hold it, you\'ll be stronger than any of them. But it takes your strength too. Use it wisely.'],
            ['hero', 'I\'m not leaving you!'],
            ['mum', 'You must, love. Run. RUN!'],
          ],
          give: 'sword', spawn: ['amb', 'amb2'], goal: 'Defeat the Blackcoats', clear: true,
          tip: 'Cursed Sword: it swings by itself and sends blades of light through everything. She can hold it in a fight for about 5 seconds, then she must rest.',
        },
        { say: [['hero', 'More of them, coming up the lane! Run for the gate!']], spawn: ['chase'], goal: 'Escape through the north gate', reach: { x: 700, y: 80, above: 130 }, tip: 'You are being chased. Don\'t stop!' },
      ],
      outro: [{ title: 'Gone', text: '{name} looked back only once. The fire had taken her home and her parents. All she had left was the sword.' }],
    },

    // ------------------------------------------------------------------ 2
    {
      name: 'Wychwood Forest', w: 1800, h: 3000, ground: 'forest', wind: 0.7,
      intro: [{ title: 'Episode 2: Wychwood Forest', text: '{name} ran through the night. At dawn, deep in Wychwood, someone was waiting for her.' }],
      start: { x: 890, y: 2900 },
      loadout: { weapons: ['knife', 'sword'], ammo: 0, roots: false, allies: [] },
      roads: [
        { x: 830, y: 1540, w: 120, h: 1460, type: 'dirt' },
        { x: 300, y: 1540, w: 650, h: 120, type: 'dirt' },
        { x: 300, y: 0, w: 120, h: 1660, type: 'dirt' },
      ],
      clearings: [{ x: 360, y: 950, r: 210 }, { x: 1350, y: 900, r: 200 }, { x: 1300, y: 2300, r: 160 }],
      trees: [{ x: 0, y: 0, w: 1800, h: 3000, n: 1500, spacing: 0.6 }],
      rocks: [{ x: 0, y: 0, w: 1800, h: 3000, n: 40 }],
      pickups: 14,
      groups: [
        { id: 'w1', x: 890, y: 2250, r: 90, units: [['wolf', 4]] },
        { id: 'w2', x: 620, y: 1600, r: 80, units: [['wolf', 3]] },
        { id: 'w3', x: 1350, y: 900, r: 90, units: [['wolf', 3], ['raider', 1]] },
        { id: 'sc', x: 360, y: 900, r: 130, wave: true, units: [['raider', 4], ['gunner', 2]] },
        { id: 'g4', x: 360, y: 420, r: 80, units: [['raider', 2], ['gunner', 1]] },
        { id: 'pack', x: 360, y: 1280, r: 90, wave: true, units: [['wolf', 6]] },
      ],
      steps: [
        {
          say: [
            ['poppy', '{name}! I saw the smoke from the hill. I\'m so sorry...'],
            ['hero', 'Poppy. They\'re gone. I have to get this sword to Ravensgate.'],
            ['poppy', 'Then I\'m coming with you. Don\'t argue. My arrows never miss.'],
          ],
          give: 'poppy', goal: 'Follow the forest path north', reach: { x: 360, y: 1300, r: 110 },
          tip: 'Poppy fights beside you with her bow. Watch out for the wind. Gusts push everything about!',
        },
        {
          say: [
            ['poppy', 'Blackcoat scouts, up ahead. Loads of them.'],
            ['hero', 'Wait... the trees. I can feel them. They\'re listening to me.'],
          ],
          give: 'roots', spawn: ['sc'], goal: 'Defeat the Blackcoat scouts', clear: true,
          tip: 'New power: ROOTS. Vines grab every enemy near you and hold them still.',
        },
        { say: [['poppy', 'Listen... wolves. A whole pack. RUN!']], spawn: ['pack'], goal: 'Outrun the wolves to the edge of the forest', reach: { x: 360, y: 80, above: 140 } },
      ],
      outro: [{ title: 'The Gift Awakens', text: 'For the first time, {name} did not hide her power. The forest answered her.' }],
    },

    // ------------------------------------------------------------------ 3
    {
      name: 'The Twin Rivers', w: 1800, h: 3000, ground: 'grass', wind: 0.5,
      intro: [{ title: 'Episode 3: The Twin Rivers', text: 'Past Wychwood flow two wide rivers. Highwaymen guard every bridge.' }],
      start: { x: 900, y: 2880 },
      loadout: { weapons: ['knife', 'sword'], ammo: 0, roots: true, allies: ['poppy'] },
      rivers: [
        { y: 2000, h: 170, bridges: [380, 1300] },
        { y: 1000, h: 190, bridges: [850] },
      ],
      roads: [
        { x: 380, y: 2170, w: 120, h: 830, type: 'dirt' }, { x: 380, y: 2170, w: 1040, h: 100, type: 'dirt' },
        { x: 1300, y: 2170, w: 120, h: 830, type: 'dirt' }, { x: 850, y: 0, w: 120, h: 2000, type: 'dirt' },
        { x: 380, y: 1840, w: 590, h: 100, type: 'dirt' }, { x: 380, y: 1840, w: 120, h: 160, type: 'dirt' },
        { x: 850, y: 1840, w: 570, h: 100, type: 'dirt' }, { x: 1300, y: 1840, w: 120, h: 160, type: 'dirt' },
      ],
      trees: [{ x: 0, y: 0, w: 1800, h: 3000, n: 420, town: true, spacing: 0.7 }],
      rocks: [{ x: 0, y: 1930, w: 1800, h: 300, n: 30 }, { x: 0, y: 930, w: 1800, h: 330, n: 30 }],
      pickups: 16,
      groups: [
        { id: 'b1', x: 440, y: 2300, r: 80, units: [['raider', 2], ['gunner', 1]] },
        { id: 'b2', x: 1360, y: 2300, r: 80, units: [['raider', 2], ['gunner', 1]] },
        { id: 'm1', x: 900, y: 1500, r: 100, units: [['wolf', 3]] },
        { id: 'b3', x: 910, y: 1300, r: 80, units: [['raider', 2], ['gunner', 2]] },
        { id: 'riders', x: 910, y: 1280, r: 40, wave: true, units: [['car', 2]] },
        { id: 'cap', x: 910, y: 600, r: 90, wave: true, units: [['brute', 1], ['raider', 3], ['gunner', 1], ['car', 1]] },
      ],
      steps: [
        { say: [['poppy', 'Two bridges, and both are guarded.'], ['hero', 'Then we fight our way across one.']], goal: 'Cross the first river', reach: { x: 900, y: 1880, above: 1960 } },
        {
          say: [['poppy', 'Look, a pistol! One of the highwaymen dropped it. Still loaded.'], ['hero', 'Hand it here. The sword is for the ones who get close.']],
          give: 'gun', goal: 'Cross the second river', reach: { x: 910, y: 900, above: 960 },
          tip: 'Pistol unlocked. Pick weapons from the bar at the bottom. Every weapon attacks by itself.',
        },
        { say: [['bandit', 'Oi! Hand over that sword, or the river takes you!']], spawn: ['cap'], goal: 'Defeat the bridge captain', clear: true },
        { say: [['poppy', 'Engines! Blackcoat cars coming over the bridge!'], ['hero', 'Then we don\'t stop running.']], spawn: ['riders'], goal: 'Escape north to the road', reach: { x: 910, y: 80, above: 140 } },
      ],
      outro: [{ title: 'Across', text: 'The bridges were theirs. Ahead lay the long road to Ravensgate.' }],
    },

    // ------------------------------------------------------------------ 4
    {
      name: 'The Highwaymen\'s Road', w: 2000, h: 4000, ground: 'moor', wind: 0.9,
      intro: [{ title: 'Episode 4: The Highwaymen\'s Road', text: 'The road across the moors is long and windy, and the Blackcoats are hunting for the sword. In cars.' }],
      start: { x: 880, y: 3880 },
      loadout: { weapons: ['knife', 'sword', 'gun'], ammo: 60, roots: true, allies: ['poppy'] },
      roads: [
        { x: 940, y: 0, w: 120, h: 4000, type: 'asphalt' },
        { x: 0, y: 2200, w: 2000, h: 110, type: 'asphalt' },
      ],
      blocks: [{ x: 1150, y: 1950, w: 750, h: 600 }, { x: 120, y: 2380, w: 700, h: 500 }],
      walls: [{ x: 880, y: 1840, w: 70, h: 20, type: 'barricade' }, { x: 1050, y: 1840, w: 70, h: 20, type: 'barricade' }],
      trees: [{ x: 0, y: 0, w: 2000, h: 4000, n: 150, town: true }],
      rocks: [{ x: 0, y: 0, w: 2000, h: 4000, n: 60 }],
      vehicles: [['jeep', 1000, 3780, -Math.PI / 2, '#3f6b3a'], ['car', 1600, 2255, Math.PI, '#d63a3a'], ['car', 300, 2255, 0, '#2f6fd6']],
      pickups: 18,
      groups: [
        { id: 'r1', x: 1000, y: 3200, r: 90, units: [['raider', 4]] },
        { id: 'r2', x: 1120, y: 2700, r: 90, units: [['gunner', 3]] },
        { id: 'r3', x: 600, y: 2250, r: 90, units: [['raider', 3], ['gunner', 1]] },
        { id: 'ch', x: 1000, y: 3960, r: 30, wave: true, units: [['car', 2]] },
        { id: 'blk', x: 1000, y: 1700, r: 140, wave: true, units: [['raider', 5], ['gunner', 2], ['brute', 1], ['car', 1]] },
        { id: 'r4', x: 1000, y: 900, r: 100, units: [['raider', 3], ['gunner', 2], ['car', 1]] },
      ],
      steps: [
        { say: [['poppy', 'Look! An old Land Rover. Faster than walking.'], ['hero', 'Get in. I\'ll drive.']], goal: 'Get into the Land Rover', drive: true, tip: 'Walk to it and tap the CAR button.' },
        { say: [['poppy', 'Behind us! Blackcoat cars!'], ['hero', 'Hold on tight!']], spawn: ['ch'], goal: 'Drive north and lose them', reach: { x: 1000, y: 2050, above: 2100 }, tip: 'They will ram you. Ram them back, or shoot. You can fire while driving.' },
        {
          say: [
            ['callum', 'Get down!'],
            ['hero', 'Who are you?'],
            ['callum', 'Callum. A hunter. These Blackcoats burned my village too, three months ago.'],
            ['callum', 'You fight well... for someone carrying a cursed blade.'],
            ['poppy', '(whispering) {name}, he can\'t stop looking at you.'],
            ['hero', '...Just help us break through.'],
          ],
          give: 'callum', spawn: ['blk'], goal: 'Break the Blackcoat blockade', clear: true,
          tip: 'Callum joins you. His spears hit hard.',
        },
        { goal: 'Reach the hills before Ravensgate', reach: { x: 1000, y: 80, above: 140 } },
      ],
      outro: [
        { title: 'By the Fire', text: 'That night, by the fire, Callum told {name} about his family. She told him about her gift.' },
        { title: 'A Smile', text: 'For the first time since Thornbury burned, {name} smiled. Poppy pretended to be asleep.' },
      ],
    },

    // ------------------------------------------------------------------ 5
    {
      name: 'The Gates of Ravensgate', w: 1800, h: 2600, ground: 'stone', dusk: true, wind: 0.5,
      intro: [{ title: 'Episode 5: The Gates of Ravensgate', text: 'The walls of Ravensgate rose above the hills. The man who led the attack on Thornbury was guarding the gate.' }],
      start: { x: 900, y: 2500 },
      loadout: { weapons: ['knife', 'sword', 'gun'], ammo: 80, roots: true, allies: ['poppy', 'callum'] },
      roads: [{ x: 840, y: 0, w: 120, h: 2600, type: 'stone' }, { x: 300, y: 1700, w: 1200, h: 100, type: 'stone' }],
      walls: [
        { x: 0, y: 290, w: 840, h: 50, type: 'citywall' }, { x: 960, y: 290, w: 840, h: 50, type: 'citywall' },
        { x: 840, y: 300, w: 120, h: 34, type: 'gate', id: 'gate' },
      ],
      blocks: [{ x: 60, y: 900, w: 700, h: 760 }, { x: 1040, y: 900, w: 700, h: 760 }, { x: 60, y: 1850, w: 700, h: 600 }, { x: 1040, y: 1850, w: 700, h: 600 }, { x: 60, y: 20, w: 1680, h: 220 }],
      clearings: [{ x: 900, y: 620, r: 260 }],
      trees: [{ x: 0, y: 360, w: 1800, h: 2240, n: 50, town: true }],
      pickups: 16,
      groups: [
        { id: 'c1', x: 900, y: 2050, r: 100, units: [['raider', 3], ['gunner', 1], ['car', 1]] },
        { id: 'c2', x: 600, y: 1750, r: 90, units: [['gunner', 3]] },
        { id: 'c3', x: 1200, y: 1750, r: 90, units: [['brute', 1], ['raider', 2]] },
        { id: 'c4', x: 900, y: 1150, r: 100, units: [['raider', 3], ['gunner', 2]] },
        { id: 'boss', x: 900, y: 560, r: 10, wave: true, units: [['boss', 1]] },
      ],
      steps: [
        { say: [['callum', 'There. The Warden. He\'s the one who led the attack on Thornbury.'], ['hero', 'Then he\'s mine.']], goal: 'Fight your way to the gate', reach: { x: 900, y: 950, above: 1000 } },
        {
          say: [
            ['warden', 'So you\'re the girl with the cursed sword. Hand it over and I\'ll make this quick.'],
            ['hero', 'You took my family. You will NOT take this sword.'],
          ],
          spawn: ['boss'], goal: 'Defeat the Warden', clear: true, open: 'gate',
          tip: 'Use ROOTS to hold him still, then strike with the sword. Don\'t wear yourself out!',
        },
        { say: [['poppy', 'The gate\'s open!'], ['callum', 'Ravensgate. We made it.']], goal: 'Enter the city of Ravensgate', reach: { x: 900, y: 200, above: 270 } },
      ],
      outro: [],
    },
  ],
};
