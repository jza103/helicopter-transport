// What changed in each build, shown in the game under Release notes. Newest first. Every release adds an entry at the top
// and keeps the older ones. Each line starts with the mission numbers it is about, so it can be read while play-testing.
export const RELEASES = [
  {
    version: '0.67', date: '2026-12-30',
    notes: [
      '104, 207, 212: the light and infrared are two separate switches and work at the same time. I on a keyboard puts the infrared goggles on in any mission.',
      'Lights: past its reach a light now fades to a faint spot and no longer goes out.',
      'Compass: a strip above the wind gauge, with a gold mark for the target. 211, 212, 213: blue waves show where the swell comes from.',
      'Touching down: a sharper knock you can hear on small speakers, and in VR a SKIDS lamp on the panel.',
      'VR: the tablet is away while you fly and comes with the menu. The Tablet button on the panel brings it back, smaller.',
      'VR: the second screen is smaller, sits lower, and hides with the Screen button or Y on the collective.',
      'VR: messages, how far the mission is, fuel, load and rotor speed are now on the instrument panel. Warnings and “hold it” show on the strip above it.',
      'VR: trigger on the yellow lamp switches the light. Infrared has its own button and covers everything you see, like goggles.',
      'VR: the mirror knob moved to the right end of the panel, across from the lamp.',
      'VR: a control you hold no longer jumps when the headset loses sight of your hand and finds it again. This may be what made the collective shoot up from the rooftop.',
      'VR on foot: look at your left wrist for the tablet; otherwise it is gone.',
      '125, 404 in VR: touch a strap and press A or X for shorter, B or Y for longer. A card beside your hand shows the length.',
    ],
  },
  {
    version: '0.66', date: '2026-12-30',
    notes: ['Release notes: this list, on the main screen and in the pause menu.'],
  },
  {
    version: '0.65', date: '2026-12-30',
    notes: [
      'Flying: trim no longer takes away travel, so full control still reaches both ends.',
      'On foot: walking is faster (slider under Tune the feel) and reaches further from the helicopter.',
      'Skids stay on top of the ground and roofs, and touching down makes a sound.',
      'Wide screens: messages show at the top in the middle, and larger.',
      '102: tourists no longer walk behind the tail, and there are no belts. They put up with more. Photos work from either side, and you see them after landing.',
      '103: the stretcher or basket comes with the job. The hiker’s smoke is higher, and the landing places are bigger.',
      '104: the second search is up the river, short of the gorge. Infrared shows more warm things. The searchlight can be locked to the helicopter.',
      '105: get out and walk to the Mule. It no longer swaps by itself.',
      '106: the fuel drums are a tenth less fragile.',
      '126, 127: an arm gauge while carrying, and a hint to fly when the box is too far to walk.',
      '130: marked as a bonus find, and the radio no longer brings it up.',
      '201: the donor organ no longer minds rough flying, only hard landings.',
      '202: start at the heliport to have the camera fitted. Clearer wording, and the picture flickers less.',
      '203: the gauge says how long the suspect has been lit, and whether they are right now.',
      '206: land on the ship’s deck and let the pilot step out. No winch or rope.',
      '211: swimmers swim to your floats from further off. A rotor leaned down to them fails the job.',
      '212: you are told where the waves come from and to bring the floats right to the raft. Heads in the raft disappear as people board.',
      '302: you can switch helicopters at the village while the scientists wait.',
      '401: three scan lines instead of five, a wider sweep, and no rain.',
    ],
  },
];
