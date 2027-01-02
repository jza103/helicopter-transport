// The music: original songs, three for each map, written as notes and played by music.js. No browser needed here.
//
// A bar of melody is a string of notes: a degree of the song's scale, 1 to 7, with ' for an octave up or , for down,
// then after a colon how many steps it lasts (1 when left out). _ is a rest. Bars are parted by |. A step is an eighth.
// `chords` name one chord a bar by its degree. `form` says which sections are played in turn and how: who has the tune
// (`lead`, and `up` octaves), how the chords are played (`comp`), the bass and the drums. So a section that comes back
// sounds different.

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10],
};

// Drum patterns, one letter a step: k a soft kick, s a brush snare, h a shaker, w a wood block, l a low drum.
export const DRUMS = {
  none: {}, shaker: { 8: 'h.h.h.h.', 6: 'h..h..' }, soft: { 8: 'k.h.s.h.', 6: 'k.hs.h' }, beat: { 8: 'k.hkshhh', 6: 'khhshh' },
  train: { 8: 'khshkhsh', 6: 'khhshh' }, wood: { 8: 'l.hw.hw.', 6: 'l.ww.w' }, jungle: { 8: 'lhwhlwhh', 6: 'lhwlhw' }, deep: { 8: 'l.......', 6: 'l.....' },
};

const S = (id, map, name, rest) => ({ id, map, name, steps: 8, swing: 0, ...rest });
const A = (lead, comp, bass, drums, up = 0) => ({ lead, comp, bass, drums, up });

export const SONGS = [
  // Autumn valley: folk tunes on plucked strings and a flute.
  S('morning', 'valley', 'Morning over the river', {
    bpm: 82, root: 55, scale: 'major',
    parts: {
      a: { chords: [1, 5, 6, 4, 1, 5, 4, 1], mel: '3:3 5 5:4 | 2:3 5 7:4 | 1\':3 7 6:2 3:2 | 4:2 6 5 4:4 | 3:3 5 1\':4 | 7:2 5 2 5:4 | 6 5 4:2 2:2 4:2 | 1:6 _:2' },
      b: { chords: [4, 1, 2, 5, 4, 1, 5, 5], mel: '6:2 1\':2 6:2 4:2 | 5:3 3 1:4 | 4:2 6:2 2\':2 1\':2 | 7:4 5:4 | 6:2 4 6 1\':4 | 5:2 3 5 1\':4 | 7:3 2\' 7:2 5:2 | 2:6 _:2' },
      c: { chords: [6, 3, 4, 1, 6, 3, 4, 5], mel: '3\':4 1\':4 | 7:4 5:4 | 6:2 1\' 6 4:4 | 5:6 3:2 | 1\':4 6:4 | 5:4 7:4 | 1\':2 6 4 6:4 | 5:8' },
    },
    form: [['a', A(null, 'arp', null, 'none')], ['a', A('flute', 'arp', 'root', 'none')], ['b', A('flute', 'arp', 'fifth', 'shaker')], ['a', A('pluck', 'strum', 'fifth', 'soft', 1)], ['c', A('flute', 'pad', 'root', 'none')], ['a', A('flute', 'arp', 'fifth', 'shaker')], ['b', A('pluck', 'arp', 'fifth', 'soft')], ['a', A('flute', 'arp', 'root', 'none')]],
  }),
  S('sawmill', 'valley', 'Sawmill road', {
    bpm: 106, root: 50, scale: 'mixolydian',
    parts: {
      a: { chords: [1, 1, 7, 4, 1, 1, 7, 1], mel: '5 5 6 5 3:2 1:2 | 2 3 5:2 6:2 5:2 | 7:2 7 6 4:2 2:2 | 4 5 6:2 1\':4 | 5 5 6 5 3:2 5:2 | 1\':3 6 5:2 3:2 | 4:2 2 4 7,:2 2:2 | 1:4 _:4' },
      b: { chords: [4, 4, 1, 1, 4, 4, 5, 5], mel: '1\':2 1\' 6 4:2 6:2 | 1\':4 2\':2 1\':2 | 5:2 5 3 1:2 3:2 | 5:6 _:2 | 6:2 6 4 1\':2 6:2 | 2\':3 1\' 6:4 | 5:2 7:2 2\':2 7:2 | 5:4 _:2 3 4' },
    },
    form: [['a', A(null, 'strum', 'fifth', 'train')], ['a', A('pluck', 'strum', 'fifth', 'train', 1)], ['b', A('pluck', 'strum', 'walk', 'train', 1)], ['a', A('reed', 'arp', 'fifth', 'soft')], ['b', A('reed', 'strum', 'walk', 'beat')], ['a', A(null, 'arp', 'walk', 'shaker')], ['a', A('pluck', 'strum', 'fifth', 'train', 1)], ['b', A('flute', 'arp', 'fifth', 'soft')], ['a', A('pluck', 'strum', 'fifth', 'train', 1)]],
  }),
  S('lodge', 'valley', 'Lodge by the lake', {
    bpm: 96, root: 60, scale: 'major', steps: 6,
    parts: {
      a: { chords: [1, 6, 4, 5, 1, 3, 4, 1], mel: '5:4 3:2 | 6:4 1\':2 | 6:2 4:2 6:2 | 5:6 | 3:2 5:2 1\':2 | 7:4 5:2 | 6:2 4:2 2:2 | 1:6' },
      b: { chords: [2, 5, 3, 6, 2, 5, 1, 5], mel: '4:2 6:2 2\':2 | 2\':3 1\' 7:2 | 5:2 7:2 3\':2 | 1\':6 | 6:2 4:2 6:2 | 7:3 6 5:2 | 3:6 | 2:4 _:2' },
    },
    form: [['a', A(null, 'arp', 'root', 'none')], ['a', A('keys', 'arp', 'root', 'none')], ['b', A('flute', 'arp', 'root', 'none')], ['a', A('flute', 'strum', 'fifth', 'shaker')], ['b', A('keys', 'arp', 'root', 'none', 1)], ['a', A('keys', 'pad', 'root', 'none')], ['a', A('flute', 'arp', 'fifth', 'shaker')], ['b', A('keys', 'arp', 'root', 'none')], ['a', A('keys', 'arp', 'root', 'none')]],
  }),
  // Harbor city: electric piano and vibraphone over a light beat.
  S('harbor', 'city', 'Harbor lights', {
    bpm: 90, root: 57, scale: 'dorian', swing: 0.12,
    parts: {
      a: { chords: [1, 4, 1, 4, 3, 4, 1, 1], mel: '_ 5 7 1\' 2\':4 | 1\':3 6 4:4 | _ 5 7 1\' 3\':3 2\' | 1\':2 6:6 | _ 3 5 7 2\':3 7 | 6:2 1\' 6 4:4 | _ 3 4 5 3:2 2:2 | 1:6 _:2' },
      b: { chords: [6, 7, 1, 1, 6, 7, 5, 5], mel: '1\':2 3\':2 1\':2 6:2 | 2\':3 7 4:4 | 3\':2 2\' 1\' 5:4 | _:4 3 5 1\':2 | 6:2 1\':2 3\':4 | 4\':2 2\' 7 4:4 | 5:3 7 2\':4 | 7:6 _:2' },
    },
    form: [['a', A(null, 'pad', 'root', 'shaker')], ['a', A('keys', 'strum', 'walk', 'soft')], ['b', A('vibes', 'strum', 'walk', 'soft')], ['a', A('vibes', 'arp', 'root', 'beat')], ['b', A('reed', 'strum', 'walk', 'beat')], ['a', A(null, 'arp', 'walk', 'soft')], ['a', A('keys', 'strum', 'walk', 'beat', 1)], ['b', A('vibes', 'pad', 'root', 'shaker')], ['a', A('keys', 'pad', 'root', 'shaker')]],
  }),
  S('rooftops', 'city', 'Rooftops', {
    bpm: 112, root: 53, scale: 'major', swing: 0.3,
    parts: {
      a: { chords: [2, 5, 1, 6, 2, 5, 3, 6], mel: '4 6 1\' 3\' 2\':2 1\':2 | 7:3 2\' 5:4 | 3 5 7 2\' 1\':2 5:2 | 6:2 1\' 6 3:4 | 4 6 1\' 3\' 4\':2 3\':2 | 2\':2 7:2 5:2 4:2 | 3:2 5 7 2\':4 | 1\':2 6:2 _:4' },
      b: { chords: [4, 4, 3, 6, 2, 2, 5, 5], mel: '_:2 6:2 1\':2 3\':2 | 4\':3 3\' 1\':4 | _:2 5:2 7:2 2\':2 | 3\':3 1\' 6:4 | 2:2 4:2 6:2 1\':2 | 4\':2 3\':2 2\':2 1\':2 | 2\':3 7 5:2 4:2 | 5:4 _:4' },
    },
    form: [['a', A(null, 'strum', 'walk', 'soft')], ['a', A('vibes', 'strum', 'walk', 'beat')], ['a', A('vibes', 'strum', 'walk', 'beat', 1)], ['b', A('reed', 'arp', 'walk', 'beat')], ['a', A('keys', 'pad', 'walk', 'soft')], ['b', A('vibes', 'strum', 'walk', 'train')], ['a', A(null, 'strum', 'walk', 'beat')], ['a', A('reed', 'strum', 'walk', 'beat')], ['b', A('keys', 'arp', 'fifth', 'soft')], ['a', A('vibes', 'strum', 'walk', 'soft')]],
  }),
  S('tide', 'city', 'Night tide', {
    bpm: 72, root: 50, scale: 'minor',
    parts: {
      a: { chords: [1, 6, 3, 7, 1, 6, 4, 5], mel: '5:6 3:2 | 1\':4 6:4 | 5:3 3 7:4 | 4:8 | 5:3 1\' 3\':4 | 1\':2 6:2 3:4 | 4:2 6:2 1\':4 | 2\':6 _:2' },
      b: { chords: [4, 1, 6, 5, 4, 1, 7, 7], mel: '_:4 6:2 1\':2 | 3\':4 5:4 | _:4 1\':2 3\':2 | 2\':4 7:4 | 1\':2 4:2 6:4 | 5:2 3:2 1:4 | 4:4 2:4 | 7,:6 _:2' },
    },
    form: [['a', A(null, 'arp', 'root', 'none')], ['a', A('keys', 'arp', 'root', 'none', 1)], ['b', A('reed', 'pad', 'root', 'shaker')], ['a', A('vibes', 'arp', 'fifth', 'soft')], ['b', A('keys', 'arp', 'fifth', 'soft')], ['a', A('reed', 'pad', 'root', 'none')], ['a', A('keys', 'arp', 'root', 'none', 1)]],
  }),
  // Frozen north: bells and long chords, with a lot of air between the notes.
  S('snow', 'arctic', 'Blue snow', {
    bpm: 66, root: 52, scale: 'lydian',
    parts: {
      a: { chords: [1, 2, 1, 2, 6, 2, 5, 1], mel: '5\':4 3\':4 | 4\':6 2\':2 | 1\':2 3\':2 5\':4 | 6\':4 4\':4 | 3\':6 1\':2 | 2\':4 4\':4 | 7:2 2\':2 5\':4 | 3\':8' },
      b: { chords: [3, 6, 2, 5, 3, 6, 2, 2], mel: '_:2 7:2 2\':2 3\':2 | 1\':6 _:2 | _:2 6:2 2\':2 4\':2 | 2\':6 _:2 | 7:2 3\':2 5\':4 | 6\':2 5\':2 3\':4 | 4\':4 2\':4 | 6:8' },
    },
    form: [['a', A(null, 'pad', 'root', 'none')], ['a', A('bell', 'pad', 'root', 'none')], ['b', A('flute', 'arp', 'root', 'none', 1)], ['a', A('bell', 'arp', 'root', 'shaker')], ['b', A('bell', 'pad', 'root', 'none')], ['a', A('flute', 'arp', 'fifth', 'none', 1)], ['a', A('bell', 'pad', 'root', 'none')]],
  }),
  S('ski', 'arctic', 'Ski village', {
    bpm: 104, root: 58, scale: 'major',
    parts: {
      a: { chords: [1, 4, 5, 1, 6, 4, 5, 1], mel: '3 5 1\':2 5:2 3:2 | 4 6 1\':2 6:2 4:2 | 5 7 2\':2 7:2 5:2 | 1\':3 3\' 5\':4 | 6:2 1\' 3\' 1\':2 6:2 | 4:2 6 1\' 4\':4 | 2\':2 7 5 2:2 4:2 | 1:2 3:2 1:2 _:2' },
      b: { chords: [4, 1, 5, 6, 4, 1, 2, 5], mel: '6:3 4 1\':4 | 5:3 3 1\':4 | 7:3 5 2\':4 | 1\':3 6 3\':4 | 4\':2 3\':2 1\':2 6:2 | 3\':2 1\':2 5:2 3:2 | 4:2 6:2 2\':2 1\':2 | 7:2 5:2 2:2 _:2' },
    },
    form: [['a', A(null, 'strum', 'fifth', 'shaker')], ['a', A('bell', 'strum', 'fifth', 'soft')], ['a', A('pluck', 'arp', 'fifth', 'soft', 1)], ['b', A('flute', 'strum', 'walk', 'soft')], ['a', A('bell', 'strum', 'fifth', 'train')], ['b', A('bell', 'arp', 'root', 'shaker')], ['a', A(null, 'arp', 'walk', 'soft')], ['a', A('flute', 'strum', 'fifth', 'beat', 1)], ['b', A('pluck', 'strum', 'walk', 'soft', 1)], ['a', A('bell', 'strum', 'fifth', 'shaker')]],
  }),
  S('aurora', 'arctic', 'Northern lights', {
    bpm: 58, root: 49, scale: 'minor',
    parts: {
      a: { chords: [1, 3, 6, 7, 1, 3, 4, 1], mel: '_:4 5\':4 | 3\':2 7:6 | _:4 3\':2 1\':2 | 2\':8 | _:2 5:2 1\':2 3\':2 | 7:4 5\':4 | 6\':4 4\':4 | 5\':8' },
      b: { chords: [6, 7, 3, 3, 4, 6, 5, 5], mel: '1\':4 3\':4 | 4\':4 2\':4 | 5\':6 3\':2 | 7:8 | 6:4 1\':4 | 3\':4 6\':4 | 5\':4 2\':4 | 2\':6 _:2' },
    },
    form: [['a', A(null, 'pad', 'root', 'none')], ['a', A('flute', 'pad', 'root', 'none')], ['b', A('bell', 'arp', 'root', 'none')], ['a', A('bell', 'arp', 'root', 'deep')], ['b', A('flute', 'pad', 'fifth', 'deep')], ['a', A('flute', 'arp', 'root', 'none')], ['a', A(null, 'pad', 'root', 'none')]],
  }),
  // Deep jungle: wooden bars, thumb piano and hand drums.
  S('canopy', 'jungle', 'Above the canopy', {
    bpm: 100, root: 57, scale: 'minor', swing: 0.1,
    parts: {
      a: { chords: [1, 1, 7, 7, 1, 1, 4, 1], mel: '1\' _ 5 7 1\':2 5:2 | 3\' _ 1\' 5 _ 7 1\':2 | 2\' _ 7 4 7:2 2\':2 | 4\' _ 2\' 7 _ 4 5:2 | 1\' _ 5 7 1\':2 3\':2 | 5\':2 3\' 1\' 5:4 | 4\' _ 1\' 4 1\':2 4\':2 | 3\' 1\' 5:2 1\':2 _:2' },
      b: { chords: [6, 7, 1, 1, 6, 7, 3, 7], mel: '3:3 5 1\':4 | 4:3 7 2\':4 | 5:2 1\':2 3\':2 5\':2 | 3\':6 _:2 | 1\':3 3\' 6:4 | 2\':3 4\' 7:4 | 5\':2 3\':2 7:2 5:2 | 4:4 2:4' },
    },
    form: [['a', A(null, 'arp', null, 'wood')], ['a', A('marimba', 'strum', 'root', 'jungle')], ['b', A('flute', 'arp', 'fifth', 'wood')], ['a', A('marimba', 'arp', 'fifth', 'jungle')], ['b', A('kalimba', 'strum', 'root', 'wood', 1)], ['a', A(null, 'strum', 'fifth', 'jungle')], ['a', A('flute', 'pad', 'root', 'shaker')], ['b', A('marimba', 'arp', 'fifth', 'jungle')], ['a', A('marimba', 'arp', 'root', 'wood')]],
  }),
  S('villages', 'jungle', 'River villages', {
    bpm: 94, root: 53, scale: 'major',
    parts: {
      a: { chords: [1, 4, 5, 4, 1, 4, 5, 1], mel: '5:3 6:3 5:2 | 4:3 6:3 1\':2 | 7:3 5:3 2:2 | 6:3 4:3 1:2 | 3:3 5:3 1\':2 | 4:3 1\':3 6:2 | 5 7 2\':2 7:2 5:2 | 1\':3 5:3 _:2' },
      b: { chords: [6, 2, 5, 1, 6, 2, 4, 5], mel: '_ 3\' 1\' 6 3\':2 1\':2 | _ 2\' 6 4 2\':2 6:2 | _ 7 5 2 7:2 2\':2 | 1\':3 3\':3 5:2 | _ 1\' 6 3 6:2 1\':2 | _ 4\' 2\' 6 2\':2 4\':2 | 6:3 4:3 1\':2 | 2\':3 7:3 _:2' },
    },
    form: [['a', A(null, 'arp', 'root', 'shaker')], ['a', A('kalimba', 'arp', 'fifth', 'wood')], ['b', A('marimba', 'strum', 'fifth', 'wood')], ['a', A('flute', 'strum', 'fifth', 'jungle')], ['b', A('kalimba', 'arp', 'walk', 'jungle')], ['a', A('marimba', 'pad', 'root', 'shaker')], ['a', A('kalimba', 'arp', 'fifth', 'jungle', 1)], ['b', A('flute', 'arp', 'fifth', 'wood')], ['a', A('kalimba', 'arp', 'root', 'shaker')]],
  }),
  S('temple', 'jungle', 'Temple in the rain', {
    bpm: 72, root: 52, scale: 'phrygian',
    parts: {
      a: { chords: [1, 2, 1, 7, 1, 2, 4, 1], mel: '1\':6 2\':2 | 4\':3 2\' 6:4 | 5:4 3\':4 | 2\':2 4\':2 7:4 | _:2 5:2 1\':2 3\':2 | 4\':4 6:4 | 4:2 6:2 1\':2 4\':2 | 1\':8' },
      b: { chords: [6, 7, 1, 1, 6, 7, 2, 2], mel: '3:2 6:2 1\':4 | 4:2 7:2 2\':4 | 3\':6 2\' 1\' | 5:8 | 1\':2 3\':2 6\':4 | 4\':2 2\':2 7:4 | 6:4 4:4 | 2:6 _:2' },
    },
    form: [['a', A(null, 'pad', 'root', 'deep')], ['a', A('flute', 'pad', 'root', 'deep')], ['b', A('kalimba', 'arp', 'root', 'deep')], ['a', A('marimba', 'arp', 'fifth', 'wood', 1)], ['b', A('flute', 'arp', 'fifth', 'wood')], ['a', A('flute', 'pad', 'root', 'deep')], ['a', A('kalimba', 'arp', 'root', 'deep')]],
  }),
];

export const songById = id => SONGS.find(s => s.id === id);
export const songsOf = map => SONGS.filter(s => s.map === map);

/** One bar of melody as [step, degrees above the root, steps long]. */
export function readBar(bar) {
  const out = []; let at = 0;
  for (const token of bar.trim().split(/\s+/)) {
    const m = /^(?:([1-7])('*)(,*)|_)(?::(\d+))?$/.exec(token);
    if (!m) throw new Error(`Not a note: ${token}`);
    const len = Number(m[4] ?? 1);
    if (m[1]) out.push([at, Number(m[1]) - 1 + 7 * (m[2].length - m[3].length), len]);
    at += len;
  }
  return { notes: out, steps: at };
}

const midi = (song, degree) => song.root + SCALES[song.scale][((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);

// How the chords and the bass go through one bar: [step, which note of the chord, steps long, loudness].
const COMP = {
  pad: n => [0, 1, 2].map(i => [0, i, n, 0.5]),
  arp: n => Array.from({ length: n }, (_, k) => [k, [0, 1, 2, 3, 2, 1, 2, 1][k % 8], 2, k ? 0.55 : 0.75]),
  strum: n => (n === 6 ? [2, 4] : [2, 6]).flatMap(at => [0, 1, 2].map(i => [at + i * 0.08, i, 1.5, 0.5])),
};
const BASS = {
  root: n => [[0, 0, n, 1]],
  fifth: n => [[0, 0, n / 2, 1], [n / 2, 2, n / 2, 0.8]],
  walk: n => (n === 6 ? [[0, 0, 2, 1], [2, 1, 2, 0.7], [4, 2, 2, 0.8]] : [[0, 0, 2, 1], [2, 1, 2, 0.7], [4, 2, 2, 0.85], [6, 1, 2, 0.7]]),
};

/** A whole song as notes in order of time: { at and len in seconds, voice, midi, vel }. */
export function notesOf(song) {
  const beat = 60 / song.bpm, step = beat / 2, out = [];
  const time = s => step * (s + (Math.floor(s) % 2 ? song.swing : 0));
  let from = 0;
  const add = (s, len, voice, pitch, vel) => out.push({ at: time(from + s), len: len * step, voice, midi: pitch, vel });
  for (const [name, how] of song.form) {
    const part = song.parts[name], bars = part.mel.split('|');
    part.chords.forEach((degree, b) => {
      const n = song.steps, chord = degree - 1;
      // Chord notes are the root, third and fifth of the degree, and the root an octave up.
      const note = i => midi(song, chord + [0, 2, 4, 7][i]);
      for (const [s, i, len, vel] of COMP[how.comp](n)) add(s, len, how.comp === 'pad' ? 'pad' : 'strings', note(i), vel);
      if (how.bass) for (const [s, i, len, vel] of BASS[how.bass](n)) add(s, len, 'bass', note(i) - 12, vel);
      [...(DRUMS[how.drums][n] ?? '')].forEach((d, s) => { if (d !== '.') add(s, 1, d, 0, s ? 0.7 : 1); });
      if (how.lead) for (const [s, deg, len] of readBar(bars[b]).notes) add(s, len, how.lead, midi(song, deg) + 12 * how.up, s % 4 ? 0.85 : 1);
    });
    from += part.chords.length * song.steps;
  }
  // The last chord rings out.
  for (const i of [0, 2, 4]) add(0, song.steps, 'pad', midi(song, i), 0.6);
  add(0, song.steps, 'bass', midi(song, 0) - 12, 0.8);
  return out.sort((a, b) => a.at - b.at);
}

export const lengthOf = song => notesOf(song).reduce((end, n) => Math.max(end, n.at + n.len), 0);
