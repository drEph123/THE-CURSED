/*
 * THE CURSED — story, characters and level designs.
 * Edit names, dialogue and maps here; the engine is in game.js.
 *
 * Every level is played bottom → top (start near the bottom, exit at the top).
 *
 * Step fields:
 *   say:   [[who, text], ...]   dialogue shown when the step starts
 *   give:  'sword' | 'gun' | 'roots' | 'zuri' | 'jabari'   unlocked after the dialogue
 *   spawn: ['groupId', ...]     enemy groups that appear when the step starts
 *   goal:  text shown at the top of the screen
 *   reach: {x, y, r}  or {x, y, above: Y}   complete by walking there (or above line Y)
 *   clear: true       complete when the spawned groups (or all enemies) are defeated
 *   drive: true       complete when the player gets into a vehicle
 *   open:  'gate'     removes walls with that id when the step is complete
 *   tip:   text shown as a hint when the step starts
 */
window.CURSED = {
  title: 'THE CURSED',

  characters: {
    amara:  { name: 'Amara',  color: '#ff8a80' },
    zuri:   { name: 'Zuri',   color: '#a5d6a7' },
    jabari: { name: 'Jabari', color: '#90caf9' },
    baba:   { name: 'Baba',   color: '#ffcc80' },
    mama:   { name: 'Mama',   color: '#f8bbd0' },
    warden: { name: 'The Warden', color: '#ef5350' },
    bandit: { name: 'Bandit', color: '#bcaaa4' },
  },

  prologue: [
    { title: 'Mvuli Village', text: 'In the green hills of Mvuli lived a girl named Amara, with her mother and her father.' },
    { title: 'The Gift', text: 'Amara was born with a power no one could explain. Plants turned toward her. Roots moved when she called them.' },
    { title: 'The Secret', text: 'Her parents taught her to hide the gift, and they taught her to fight. But secrets do not stay buried.' },
    { title: 'The Raiders', text: 'One night, the Shadow Raiders came to Mvuli. They were looking for her.' },
  ],

  ending: [
    { title: 'Ngome', text: 'The great gates of Ngome opened. Amara, Zuri and Jabari stepped into the city of the witch.' },
    { title: 'The Witch', text: 'Somewhere in its towers, the witch Nyokabi was waiting. And she already knew Amara\'s name.' },
    { title: 'End of Chapter 1', text: 'Thank you for playing. Chapter 2 is coming soon.' },
  ],

  levels: [
    // ------------------------------------------------------------------ 1
    {
      name: 'Night of Ashes', w: 1400, h: 2200, night: true, ground: 'village',
      intro: [{ title: 'Level 1: Night of Ashes', text: 'Amara was coming home from the river when she saw the flames over Mvuli.' }],
      start: { x: 700, y: 2100 },
      loadout: { weapons: ['knife'], ammo: 0, roots: false, allies: [] },
      roads: [{ x: 640, y: 0, w: 120, h: 2200, type: 'dirt' }],
      walls: [{ x: 0, y: 140, w: 630, h: 22, type: 'fence' }, { x: 770, y: 140, w: 630, h: 22, type: 'fence' }],
      huts: [
        { x: 60, y: 420, w: 540, h: 1600, n: 14 },
        { x: 800, y: 300, w: 540, h: 1720, n: 15 },
      ],
      home: { x: 520, y: 330, r: 58 },
      burning: 0.55,
      trees: [{ x: 0, y: 160, w: 70, h: 2040, n: 30 }, { x: 1330, y: 160, w: 70, h: 2040, n: 30 }, { x: 0, y: 0, w: 1400, h: 130, n: 40 }],
      pickups: 8,
      groups: [
        { id: 'g1', x: 700, y: 1700, r: 80, units: [['raider', 3]] },
        { id: 'g2', x: 430, y: 1250, r: 80, units: [['raider', 2], ['gunner', 1]] },
        { id: 'g3', x: 960, y: 880, r: 80, units: [['raider', 3]] },
        { id: 'amb', x: 720, y: 640, r: 110, wave: true, units: [['raider', 4], ['gunner', 1]] },
        { id: 'amb2', x: 260, y: 520, r: 60, wave: true, units: [['raider', 2]] },
      ],
      steps: [
        { say: [['amara', 'The village... it\'s burning! Mama! Baba!']], goal: 'Get home to your parents', reach: { x: 610, y: 400, r: 70 }, tip: 'Drag on the left side to move. Tap THROW to throw knives.' },
        {
          say: [
            ['baba', 'Amara... they came for you. For your gift.'],
            ['mama', 'Take this sword. Carry it to the witch Nyokabi in the city of Ngome. Only she can break its curse.'],
            ['baba', 'When you hold it, you will be stronger than any of them. Now go!'],
            ['amara', 'I won\'t leave you!'],
            ['mama', 'You must. Run, my child. RUN!'],
          ],
          give: 'sword', spawn: ['amb', 'amb2'], goal: 'Defeat the raiders', clear: true,
          tip: 'Cursed Sword: each swing sends out a blade of light that cuts through everything in front of you.',
        },
        { goal: 'Escape through the north gate', reach: { x: 700, y: 70, above: 120 } },
      ],
      outro: [{ title: 'Gone', text: 'Amara looked back only once. The fire had taken her home and her parents. All she had left was the sword.' }],
    },

    // ------------------------------------------------------------------ 2
    {
      name: 'The Whispering Forest', w: 1800, h: 3000, ground: 'forest',
      intro: [{ title: 'Level 2: The Whispering Forest', text: 'Amara ran all night. At dawn, deep in the forest, someone was waiting for her.' }],
      start: { x: 890, y: 2900 },
      loadout: { weapons: ['knife', 'sword'], ammo: 0, roots: false, allies: [] },
      roads: [
        { x: 830, y: 1540, w: 120, h: 1460, type: 'dirt' },
        { x: 300, y: 1540, w: 650, h: 120, type: 'dirt' },
        { x: 300, y: 0, w: 120, h: 1660, type: 'dirt' },
      ],
      clearings: [{ x: 360, y: 950, r: 210 }, { x: 1350, y: 900, r: 200 }, { x: 1300, y: 2300, r: 160 }],
      trees: [{ x: 0, y: 0, w: 1800, h: 3000, n: 1000 }],
      rocks: [{ x: 0, y: 0, w: 1800, h: 3000, n: 40 }],
      pickups: 14,
      groups: [
        { id: 'w1', x: 890, y: 2250, r: 90, units: [['wolf', 4]] },
        { id: 'w2', x: 620, y: 1600, r: 80, units: [['wolf', 3]] },
        { id: 'w3', x: 1350, y: 900, r: 90, units: [['wolf', 3], ['raider', 1]] },
        { id: 'sc', x: 360, y: 900, r: 130, wave: true, units: [['raider', 4], ['gunner', 2]] },
        { id: 'g4', x: 360, y: 420, r: 80, units: [['raider', 2], ['gunner', 1]] },
      ],
      steps: [
        {
          say: [
            ['zuri', 'Amara! I saw the fire from the hill. I\'m so sorry...'],
            ['amara', 'Zuri. They\'re gone. I have to get this sword to Ngome.'],
            ['zuri', 'Then I\'m coming with you. Don\'t argue. My arrows never miss.'],
          ],
          give: 'zuri', goal: 'Follow the forest path north', reach: { x: 360, y: 1300, r: 110 },
          tip: 'Zuri fights beside you with her bow.',
        },
        {
          say: [
            ['zuri', 'Raider scouts, up ahead. Lots of them.'],
            ['amara', 'Wait... the trees. I can feel them. They\'re listening to me.'],
          ],
          give: 'roots', spawn: ['sc'], goal: 'Defeat the raider scouts', clear: true,
          tip: 'New power: ROOTS. Vines grab every enemy near you and hold them still.',
        },
        { goal: 'Reach the edge of the forest', reach: { x: 360, y: 80, above: 140 } },
      ],
      outro: [{ title: 'The Gift Awakens', text: 'For the first time, Amara did not hide her power. The forest answered her.' }],
    },

    // ------------------------------------------------------------------ 3
    {
      name: 'The River Crossing', w: 1800, h: 3000, ground: 'grass',
      intro: [{ title: 'Level 3: The River Crossing', text: 'Past the forest flow two wide rivers. Bandits guard every bridge.' }],
      start: { x: 900, y: 2880 },
      loadout: { weapons: ['knife', 'sword'], ammo: 0, roots: true, allies: ['zuri'] },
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
      trees: [{ x: 0, y: 0, w: 1800, h: 3000, n: 320, town: true }],
      rocks: [{ x: 0, y: 1930, w: 1800, h: 300, n: 30 }, { x: 0, y: 930, w: 1800, h: 330, n: 30 }],
      pickups: 16,
      groups: [
        { id: 'b1', x: 440, y: 2300, r: 80, units: [['raider', 2], ['gunner', 1]] },
        { id: 'b2', x: 1360, y: 2300, r: 80, units: [['raider', 2], ['gunner', 1]] },
        { id: 'm1', x: 900, y: 1500, r: 100, units: [['wolf', 3]] },
        { id: 'b3', x: 910, y: 1300, r: 80, units: [['raider', 2], ['gunner', 2]] },
        { id: 'cap', x: 910, y: 600, r: 90, wave: true, units: [['brute', 1], ['raider', 3], ['gunner', 1]] },
      ],
      steps: [
        { say: [['zuri', 'Two bridges, and both are guarded.'], ['amara', 'Then we fight our way across one.']], goal: 'Cross the first river', reach: { x: 900, y: 1880, above: 1960 } },
        {
          say: [['zuri', 'Look, a gun. One of the bandits dropped it. Still loaded.'], ['amara', 'Give it here. The sword is for the ones who get close.']],
          give: 'gun', goal: 'Cross the second river', reach: { x: 910, y: 900, above: 960 },
          tip: 'Gun unlocked. Tap SWITCH to change weapons.',
        },
        { say: [['bandit', 'You! Hand over that sword, or the river takes you!']], spawn: ['cap'], goal: 'Defeat the bridge captain', clear: true },
        { goal: 'Head north to the road', reach: { x: 910, y: 80, above: 140 } },
      ],
      outro: [{ title: 'Across', text: 'The bridges were theirs. Ahead lay the long road to Ngome.' }],
    },

    // ------------------------------------------------------------------ 4
    {
      name: 'The Bandit Road', w: 2000, h: 4000, ground: 'savanna',
      intro: [{ title: 'Level 4: The Bandit Road', text: 'The road to Ngome is long, and the Shadow Raiders are hunting for the sword.' }],
      start: { x: 880, y: 3880 },
      loadout: { weapons: ['knife', 'sword', 'gun'], ammo: 60, roots: true, allies: ['zuri'] },
      roads: [
        { x: 940, y: 0, w: 120, h: 4000, type: 'asphalt' },
        { x: 0, y: 2200, w: 2000, h: 110, type: 'asphalt' },
      ],
      blocks: [{ x: 1150, y: 1950, w: 750, h: 600 }, { x: 120, y: 2380, w: 700, h: 500 }],
      walls: [{ x: 880, y: 1840, w: 70, h: 24, type: 'barricade' }, { x: 1050, y: 1840, w: 70, h: 24, type: 'barricade' }],
      trees: [{ x: 0, y: 0, w: 2000, h: 4000, n: 170, town: true }],
      rocks: [{ x: 0, y: 0, w: 2000, h: 4000, n: 60 }],
      vehicles: [['jeep', 1000, 3780, -Math.PI / 2, '#5d6b3a'], ['car', 1600, 2255, Math.PI, '#d63a3a'], ['car', 300, 2255, 0, '#2f6fd6']],
      pickups: 18,
      groups: [
        { id: 'r1', x: 1000, y: 3200, r: 90, units: [['raider', 4]] },
        { id: 'r2', x: 1120, y: 2700, r: 90, units: [['gunner', 3]] },
        { id: 'r3', x: 600, y: 2250, r: 90, units: [['raider', 3], ['gunner', 1]] },
        { id: 'blk', x: 1000, y: 1700, r: 140, wave: true, units: [['raider', 5], ['gunner', 2], ['brute', 1]] },
        { id: 'r4', x: 1000, y: 900, r: 100, units: [['raider', 3], ['gunner', 2]] },
      ],
      steps: [
        { say: [['zuri', 'Look! An old jeep. It\'s faster than walking.'], ['amara', 'Get in. I\'ll drive.']], goal: 'Get into the jeep', drive: true, tip: 'Walk to the jeep and tap ENTER.' },
        { goal: 'Drive north along the road', reach: { x: 1000, y: 2050, above: 2100 }, tip: 'Run raiders over! You can still shoot while driving.' },
        {
          say: [
            ['jabari', 'Get down!'],
            ['amara', 'Who are you?'],
            ['jabari', 'Jabari. A hunter. These raiders burned my village too, three moons ago.'],
            ['jabari', 'You fight well... for someone carrying a cursed blade.'],
            ['zuri', '(whispering) Amara, he can\'t stop looking at you.'],
            ['amara', '...Just help us break through.'],
          ],
          give: 'jabari', spawn: ['blk'], goal: 'Break the raider blockade', clear: true,
          tip: 'Jabari joins you. His spears hit hard.',
        },
        { goal: 'Reach the hills before Ngome', reach: { x: 1000, y: 80, above: 140 } },
      ],
      outro: [
        { title: 'By the Fire', text: 'That night, by the fire, Jabari told Amara about his family. She told him about her gift.' },
        { title: 'A Smile', text: 'For the first time since Mvuli burned, Amara smiled. Zuri pretended to be asleep.' },
      ],
    },

    // ------------------------------------------------------------------ 5
    {
      name: 'Gates of Ngome', w: 1800, h: 2600, ground: 'stone', dusk: true,
      intro: [{ title: 'Level 5: Gates of Ngome', text: 'The walls of Ngome rose above the hills. The man who led the attack on Mvuli was guarding the gate.' }],
      start: { x: 900, y: 2500 },
      loadout: { weapons: ['knife', 'sword', 'gun'], ammo: 80, roots: true, allies: ['zuri', 'jabari'] },
      roads: [{ x: 840, y: 0, w: 120, h: 2600, type: 'stone' }, { x: 300, y: 1700, w: 1200, h: 100, type: 'stone' }],
      walls: [
        { x: 0, y: 290, w: 840, h: 60, type: 'citywall' }, { x: 960, y: 290, w: 840, h: 60, type: 'citywall' },
        { x: 840, y: 300, w: 120, h: 40, type: 'gate', id: 'gate' },
      ],
      blocks: [{ x: 60, y: 900, w: 700, h: 760 }, { x: 1040, y: 900, w: 700, h: 760 }, { x: 60, y: 1850, w: 700, h: 600 }, { x: 1040, y: 1850, w: 700, h: 600 }, { x: 60, y: 20, w: 1680, h: 240 }],
      clearings: [{ x: 900, y: 620, r: 260 }],
      trees: [{ x: 0, y: 360, w: 1800, h: 2240, n: 60, town: true }],
      pickups: 16,
      groups: [
        { id: 'c1', x: 900, y: 2000, r: 100, units: [['raider', 3], ['gunner', 1]] },
        { id: 'c2', x: 600, y: 1750, r: 90, units: [['gunner', 3]] },
        { id: 'c3', x: 1200, y: 1750, r: 90, units: [['brute', 1], ['raider', 2]] },
        { id: 'c4', x: 900, y: 1150, r: 100, units: [['raider', 3], ['gunner', 2]] },
        { id: 'boss', x: 900, y: 560, r: 10, wave: true, units: [['boss', 1]] },
      ],
      steps: [
        { say: [['jabari', 'There. The Warden. He\'s the one who led the attack on Mvuli.'], ['amara', 'Then he\'s mine.']], goal: 'Fight your way to the gate', reach: { x: 900, y: 950, above: 1000 } },
        {
          say: [
            ['warden', 'So you\'re the girl with the cursed sword. Hand it over and I\'ll make this quick.'],
            ['amara', 'You took my family. You will NOT take this sword.'],
          ],
          spawn: ['boss'], goal: 'Defeat the Warden', clear: true, open: 'gate',
          tip: 'Use ROOTS to hold him still, then strike with the sword.',
        },
        { say: [['zuri', 'The gate is open!'], ['jabari', 'Ngome. We made it.']], goal: 'Enter the city of Ngome', reach: { x: 900, y: 200, above: 280 } },
      ],
      outro: [],
    },
  ],
};
