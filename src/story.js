// The people of the story: what they are called, how they sound and what they say again and again.
// Nothing of the story is settled yet, so a name is written down only here, and every line a job lets them say goes through `says`.
// A later job gives a person more to say by adding lines here, or by passing a sentence of its own.
export const PEOPLE = {
  // The student grows up beside the player: a beginner now, later on the radio. Eager, honest about being scared, dry about it.
  student: {
    name: 'Robin', tone: [440, 520], // Hz, the short sound before they speak
    lines: {
      thanksLever: ['Small movements. Got it.', 'It answers so late! I pull, and then I wait.'],
      thanksCyclic: ['I see. Lean, and then lean back.', 'I was looking at my hands, not at the trees.'],
      thanksYaw: ['My feet fell asleep. Thank you.', 'Every time I pull, the nose wanders. I will watch it.'],
      scared: ['That was close! The steady hold caught us.', 'My heart! Please be quicker next time.'],
      fine: ['I had it! Let me try.', 'Was I doing something wrong?'],
      frozen: 'I, um, what? You take it!',
      ouch: 'Ouch. That was my back.',
      control: 'I have control!', again: 'Once more. I have control.',
      patience: ['Patience makes a good pilot, not speed. Somebody told me that once.', 'Nobody is waiting with a stopwatch. You told me that yourself.'],
      quiet: 'The radio is quiet. Go and enjoy the valley.',
      slowly: 'You took your time with that landing.', proud: 'I landed it! Twice!',
    },
  },
  // The people of the valley who ring up, or who are found by flying around.
  sawyer: { name: 'Greta', tone: [220, 262], lines: { help: 'We are all at the saw, so help yourself. The box is on the ground beside the pad.' } },
  guide: { name: 'Ines', tone: [587, 659], lines: { tail: 'Not behind the helicopter! Nobody can see that tail rotor turn. Lead them around the nose.', calm: 'They look happy already. You have a hand for this.' } },
  ranger: { name: 'Sam', tone: [294, 330], lines: {} },
  driver: { name: 'Walt', tone: [196, 220], lines: { yes: 'You stopped! Eleven cars drove past. The fuel pump is dead, and I have the whole lodge’s groceries in the back. The sawmill has a spare pump. Could you?', thanks: 'Listen to that! She runs! You will never pay for a pancake at the lodge again.' } },
  watchman: { name: 'Otis', tone: [247, 262], lines: { yes: 'You saw the sheet! The radio battery is dead, and if a fire starts now, nobody will hear me. There is a charged one at your base, by the hangar. Mind you, it is heavy.', thanks: 'Tower to everybody, can you hear me? Ha! They can. Come by again. I see you more often than you think.' } },
  grower: { name: 'Nora', tone: [349, 392], lines: {} },
  modeler: { name: 'Milo', tone: [277, 311], lines: { yes: 'You saw it! My best model helicopter, right in the top of that tree. Lift me up there and I will lean out and grab it. I have brought my own harness.' } },
  rancher: { name: 'Hank', tone: [185, 208], lines: { yes: 'The gate blew open in the night, and now my goats are all over the meadow. My dog has retired. Get behind Duchess, the one with the bell, and fly low: they run from the wind of a rotor. Wherever she goes, the others follow. But not too close, please. When they are frightened, they fall over.', thanks: 'There you are, you little mountaineer! Best sheepdog I ever had, and it has a rotor. Come by for cheese.' } },
  // The player, when they speak to someone.
  you: { name: 'You', tone: [330, 390], lines: { patience: 'Always. Patience makes a good pilot, not speed.' } },
};
/** The goat with the bell. */
export const BELL = 'Duchess';
export const STUDENT = PEOPLE.student.name;

/** What a person says: one of their `lines` by its name, or a sentence. With `n` it is the nth of several, without it any of them. */
export function lineOf(who, line, n) {
  const all = [PEOPLE[who].lines[line] ?? line].flat();
  return `${PEOPLE[who].name}: “${all[(n ?? Math.floor(Math.random() * all.length)) % all.length]}”`;
}
export const says = (g, who, line, n) => g.emit('said', lineOf(who, line, n), { who });
