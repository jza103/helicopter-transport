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
      slowly: 'You took your time with that landing.', proud: 'I landed it! Twice!',
    },
  },
  // The player, when they speak to someone.
  you: { name: 'You', tone: [330, 390], lines: { patience: 'Always. Patience makes a good pilot, not speed.' } },
};
export const STUDENT = PEOPLE.student.name;

/** What a person says: one of their `lines` by its name, or a sentence. With `n` it is the nth of several, without it any of them. */
export function lineOf(who, line, n) {
  const all = [PEOPLE[who].lines[line] ?? line].flat();
  return `${PEOPLE[who].name}: “${all[(n ?? Math.floor(Math.random() * all.length)) % all.length]}”`;
}
export const says = (g, who, line, n) => g.emit('said', lineOf(who, line, n), { who });
