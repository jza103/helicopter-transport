// The music: original songs, three for each map, written as notes and played by music.js. No browser needed here.
//
// A bar of melody is a string of notes: a degree of the song's scale, 1 to 7, with ' for an octave up or , for down,
// then after a colon how many steps it lasts (1 when left out). _ is a rest. Bars are parted by |. A step is an eighth.
// `chords` name one chord a bar by its degree. `form` says which sections are played in turn and how: who has the tune
// (`lead`, `up` octaves, `harm` for a second voice under it), how the chords are played (`comp`), the bass and the drums.
// So a section that comes back sounds different. Every section has tune, chords, bass and drums, and every song loops.

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10],
};

// Drum patterns, one letter a step: k a soft kick, s a brush snare, h a shaker, w a wood block, l a low drum.
export const DRUMS = {
  shaker: { 8: 'h.h.h.h.', 6: 'h..h..' }, soft: { 8: 'k.h.s.h.', 6: 'k.hs.h' }, beat: { 8: 'k.hkshhh', 6: 'khhshh' },
  train: { 8: 'khshkhsh', 6: 'khhshh' }, wood: { 8: 'l.hw.hw.', 6: 'l.ww.w' }, jungle: { 8: 'lhwhlwhh', 6: 'lhwlhw' }, deep: { 8: 'l.......', 6: 'l.....' },
};

const S = (id, map, name, rest) => ({ id, map, name, steps: 8, swing: 0, ...rest });
const A = (lead, comp, bass, drums, more = {}) => ({ lead, comp, bass, drums, up: 0, ...more });

export const SONGS = [
  // Autumn valley: folk tunes on plucked strings and a flute.
  S('morning', 'valley', 'Morning over the river', {
    bpm: 84, root: 55, scale: 'major',
    parts: {
      a: { chords: [1, 5, 6, 4, 1, 5, 4, 5], mel: '3:2 4 5:2 3 5:2 | 2:2 3 5:2 7 5:2 | 1\':2 7 6:2 5 3:2 | 4:2 5 6:2 5 4:2 | 3:2 5 1\':2 7 1\':2 | 2\':2 1\' 7:2 5 2:2 | 4 5 6 1\':2 6 5 4 | 5:2 4 3 2:2 5, 2' },
      b: { chords: [4, 1, 2, 5, 4, 1, 2, 5], mel: '6:2 1\' 4\':2 3\' 1\':2 | 5:2 1\' 3\':2 2\' 1\':2 | 4 6 2\':2 1\' 6 4:2 | 5 7 2\':2 4\' 2\' 7:2 | 1\':2 6 4:2 6 1\':2 | 3\':2 2\' 1\':2 5 3:2 | 2:2 4 6:2 2\' 1\':2 | 7:2 6 5:2 4 3 2' },
      c: { chords: [6, 3, 4, 1, 6, 3, 4, 5], mel: '3\':3 2\' 1\':2 6:2 | 7:3 6 5:2 3:2 | 4 5 6 1\' 4\':2 3\' 1\' | 5:2 3 1:2 3 5:2 | 6 7 1\' 3\' 2\':2 1\':2 | 7 5 3 5 7:2 2\':2 | 1\':2 6 4 6:2 1\':2 | 2\' 1\' 7 6 5:2 4 2' },
    },
    form: [['a', A('flute', 'arp', 'fifth', 'shaker')], ['a', A('flute', 'full', 'fifth', 'soft', { harm: true })], ['b', A('pluck', 'arp', 'walk', 'soft')], ['a', A('pluck', 'strum', 'fifth', 'train')], ['c', A('flute', 'full', 'walk', 'soft')], ['a', A('flute', 'full', 'fifth', 'beat', { harm: true })], ['b', A('flute', 'strum', 'walk', 'train', { harm: true })], ['a', A('pluck', 'arp', 'fifth', 'soft')]],
  }),
  S('sawmill', 'valley', 'Sawmill road', {
    bpm: 108, root: 50, scale: 'mixolydian',
    parts: {
      a: { chords: [1, 1, 7, 4, 1, 1, 7, 1], mel: '5 5 6 5 3 5 1\':2 | 3 5 6 5 3 2 1:2 | 7, 2 4 2 7:2 4 2 | 4 6 1\' 6 4:2 5 6 | 5 5 6 5 3 5 1\':2 | 2\' 3\' 2\' 1\' 6 5 3:2 | 4 4 2 4 7,:2 2 4 | 3 2 1 2 1:2 3 4' },
      b: { chords: [4, 4, 1, 1, 4, 4, 5, 5], mel: '1\':2 1\' 6 4 6 1\':2 | 2\' 1\' 6 1\' 4\':2 2\' 1\' | 5:2 5 3 1 3 5:2 | 3\' 2\' 1\' 5 3 5 1\':2 | 6 6 4 6 1\':2 6 4 | 4\' 3\' 1\' 6 4 6 1\':2 | 7 5 7 2\' 5\':2 4\' 2\' | 7 2\' 7 5 2 3 4 2' },
      c: { chords: [6, 4, 1, 5, 6, 4, 7, 5], mel: '6 1\' 3\' 1\' 6:2 3 6 | 4 6 1\' 4\' 3\' 1\' 6:2 | 5 3 5 1\' 3\':2 1\' 5 | 2\':2 7 5 2 5 7:2 | 3\' 3\' 1\' 6 3\':2 2\' 1\' | 6 1\' 4\' 1\' 6 4 6:2 | 7 2\' 4\' 2\' 7:2 4 7 | 2\' 1\' 7 5 6 5 4 2' },
    },
    form: [['a', A('pluck', 'strum', 'fifth', 'train')], ['a', A('reed', 'strum', 'walk', 'train', { harm: true })], ['b', A('pluck', 'arp', 'walk', 'beat')], ['a', A('flute', 'full', 'fifth', 'soft')], ['c', A('reed', 'strum', 'walk', 'train')], ['a', A('pluck', 'strum', 'fifth', 'beat', { harm: true })], ['b', A('flute', 'strum', 'walk', 'train', { harm: true })], ['a', A('pluck', 'full', 'fifth', 'train')]],
  }),
  S('lodge', 'valley', 'Lodge by the lake', {
    bpm: 112, root: 60, scale: 'major', steps: 6,
    parts: {
      a: { chords: [1, 6, 4, 5, 1, 3, 4, 5], mel: '5:2 3 4 5:2 | 6:2 5 6 1\':2 | 6:2 5 4 6:2 | 5:3 4 3 2 | 3:2 5 1\' 7 1\' | 7:2 5 3 5:2 | 4 5 6:2 1\':2 | 7 6 5 4 3 2' },
      b: { chords: [2, 5, 3, 6, 2, 5, 1, 5], mel: '4 6 2\':2 1\' 6 | 5 7 2\':2 4\' 2\' | 3\' 2\' 7 5 7:2 | 1\' 3\' 6\':2 3\' 1\' | 2\' 1\' 6:2 4 6 | 7 1\' 2\' 7 5:2 | 3 5 1\' 3\' 2\' 1\' | 7:2 5 4 3 2' },
      c: { chords: [4, 1, 4, 1, 6, 3, 4, 5], mel: '1\':2 6 1\' 4\':2 | 3\':2 1\' 5 1\':2 | 4 6 1\' 4\' 3\' 1\' | 5:2 3 5 1\':2 | 6 1\' 3\' 1\' 6:2 | 7 5 3 5 7:2 | 6 4 6 1\' 6 4 | 5 6 7 2\' 5:2' },
    },
    form: [['a', A('keys', 'arp', 'root', 'shaker')], ['a', A('flute', 'full', 'root', 'soft')], ['b', A('keys', 'arp', 'fifth', 'soft')], ['a', A('flute', 'full', 'fifth', 'soft', { harm: true })], ['c', A('keys', 'strum', 'walk', 'soft')], ['a', A('keys', 'full', 'root', 'shaker', { harm: true })], ['b', A('flute', 'full', 'fifth', 'beat')], ['a', A('flute', 'arp', 'root', 'soft')]],
  }),
  // Harbor city: electric piano and vibraphone over a light beat.
  S('harbor', 'city', 'Harbor lights', {
    bpm: 92, root: 57, scale: 'dorian', swing: 0.12,
    parts: {
      a: { chords: [1, 4, 1, 4, 3, 4, 1, 5], mel: '5 7 1\' 2\':2 1\' 7 5 | 6 1\' 4\':2 3\' 1\' 6:2 | 5 7 1\' 3\':2 2\' 1\' 7 | 1\':2 6 4 6 1\' 2\':2 | 3\' 2\' 7 5 7:2 2\' 3\' | 4\' 3\' 1\' 6 4:2 6 1\' | 5\':2 3\' 2\' 1\' 7 5 3 | 5:2 7 2\' 4\' 2\' 7 5' },
      b: { chords: [6, 7, 1, 1, 6, 7, 5, 5], mel: '1\' 3\' 6\':2 3\' 1\' 3\':2 | 2\' 4\' 7\':2 4\' 2\' 4\':2 | 3\' 5\' 3\' 2\' 1\':2 5 7 | 1\' 2\' 3\' 5 7 1\' 2\':2 | 3\' 1\' 6 1\' 3\':2 6\' 5\' | 4\' 2\' 7 2\' 4\':2 2\' 7 | 2\' 5 7 2\' 4\':2 3\' 2\' | 7 5 2 5 7 2\' 4\' 2\'' },
      c: { chords: [4, 1, 4, 1, 6, 5, 4, 5], mel: '6:2 1\' 6 4:2 1\':2 | 5:2 1\' 5 3:2 5:2 | 4 6 1\' 2\' 4\':2 2\' 1\' | 3\':3 1\' 5:2 3 5 | 6 1\' 3\' 1\' 6:2 1\':2 | 7 2\' 4\' 2\' 7:2 5:2 | 4:2 6 1\' 2\':2 1\' 6 | 2\' 3\' 4\' 2\' 7 5 4 2' },
    },
    form: [['a', A('keys', 'strum', 'walk', 'soft')], ['a', A('vibes', 'full', 'walk', 'beat')], ['b', A('reed', 'strum', 'walk', 'beat')], ['a', A('keys', 'full', 'walk', 'beat', { harm: true })], ['c', A('vibes', 'arp', 'fifth', 'soft')], ['a', A('reed', 'full', 'walk', 'beat')], ['b', A('vibes', 'strum', 'walk', 'train', { harm: true })], ['a', A('keys', 'strum', 'walk', 'soft')]],
  }),
  S('rooftops', 'city', 'Rooftops', {
    bpm: 116, root: 53, scale: 'major', swing: 0.3,
    parts: {
      a: { chords: [2, 5, 1, 6, 2, 5, 3, 6], mel: '4 6 1\' 3\' 2\' 1\' 6 4 | 5 7 2\' 4\' 3\' 2\' 7 5 | 3 5 7 2\' 1\' 7 5 3 | 6 1\' 3\' 5\' 3\' 1\' 6:2 | 4 6 1\' 3\' 4\':2 3\' 1\' | 2\' 4\' 2\' 7 5:2 4 2 | 3 5 7 2\' 3\':2 2\' 7 | 1\' 6 3 6 1\':2 2 3' },
      b: { chords: [4, 4, 3, 6, 2, 2, 5, 5], mel: '6:2 1\' 3\' 4\' 3\' 1\' 6 | 4\':2 3\' 1\' 6 4 6 1\' | 5:2 7 2\' 3\' 2\' 7 5 | 3\':2 1\' 6 3 6 1\' 3\' | 2 4 6 1\' 2\':2 1\' 6 | 4\' 3\' 2\' 1\' 6 1\' 2\':2 | 5 7 2\' 4\' 5\':2 4\' 2\' | 7 2\' 7 5 4 5 6 7' },
      c: { chords: [1, 6, 2, 5, 1, 4, 2, 5], mel: '3\':2 1\' 5 3 5 1\':2 | 6:2 1\' 3\' 5\' 3\' 1\':2 | 2\':2 6 4 2 4 6:2 | 5 7 2\' 5\' 4\' 2\' 7:2 | 5 1\' 3\' 5\' 3\' 1\' 5:2 | 6 1\' 4\' 6\' 4\' 1\' 6:2 | 4\' 2\' 6 4 6 2\' 4\':2 | 2\' 1\' 7 6 5 4 3 2' },
    },
    form: [['a', A('vibes', 'strum', 'walk', 'soft')], ['a', A('vibes', 'strum', 'walk', 'beat', { harm: true })], ['b', A('reed', 'full', 'walk', 'beat')], ['a', A('keys', 'strum', 'walk', 'train')], ['c', A('vibes', 'arp', 'walk', 'beat')], ['a', A('reed', 'strum', 'walk', 'beat')], ['b', A('keys', 'full', 'walk', 'train', { harm: true })], ['a', A('vibes', 'strum', 'walk', 'beat')]],
  }),
  S('tide', 'city', 'Night tide', {
    bpm: 78, root: 50, scale: 'minor',
    parts: {
      a: { chords: [1, 6, 3, 7, 1, 6, 4, 5], mel: '5:2 3 5 1\':2 7 5 | 6:2 1\' 3\' 1\':2 6 4 | 5:2 7 5 3:2 5 7 | 4:2 7 2\' 4\':2 2\' 7 | 5 1\' 3\' 5\' 3\':2 1\' 5 | 6 1\' 3\' 6\' 3\':2 1\' 6 | 4:2 6 1\' 4\' 3\' 1\' 6 | 5:2 7 2\' 7 5 4 2' },
      b: { chords: [4, 1, 6, 5, 4, 1, 7, 7], mel: '4 6 1\' 4\':2 3\' 1\':2 | 3\':2 5\' 3\' 1\' 5 3:2 | 6 1\' 3\':2 5\' 3\' 1\':2 | 2\' 7 5 7 2\':2 4\':2 | 1\':2 4 6 1\' 2\' 4\':2 | 5\':2 3\' 1\' 5 3 5:2 | 7 2\' 4\':2 2\' 7 4:2 | 7, 2 4 7 2\' 7 4 2' },
    },
    form: [['a', A('keys', 'arp', 'root', 'soft')], ['a', A('vibes', 'full', 'fifth', 'soft')], ['b', A('reed', 'full', 'fifth', 'soft')], ['a', A('reed', 'arp', 'walk', 'soft', { harm: true })], ['b', A('keys', 'full', 'walk', 'beat', { harm: true })], ['a', A('vibes', 'full', 'fifth', 'soft', { harm: true })], ['a', A('keys', 'arp', 'root', 'shaker')]],
  }),
  // Frozen north: bells and long chords under a running line.
  S('snow', 'arctic', 'Blue snow', {
    bpm: 80, root: 52, scale: 'lydian',
    parts: {
      a: { chords: [1, 2, 1, 2, 6, 2, 5, 1], mel: '5:2 1\' 3\' 5\':2 3\' 1\' | 4\':2 2\' 6 4\':2 6\':2 | 5\' 3\' 1\' 3\' 5\':2 7\':2 | 6\':2 4\' 2\' 4\':2 2\' 1\' | 3\':2 1\' 6 3 6 1\':2 | 2\' 4\' 6\' 4\' 2\':2 4:2 | 5 7 2\' 5\' 4\' 2\' 7:2 | 1\' 3\' 5\' 3\' 1\':2 3:2' },
      b: { chords: [3, 6, 2, 5, 3, 6, 2, 2], mel: '3 5 7 2\' 3\':2 2\' 7 | 1\':2 3\' 6\' 5\' 3\' 1\':2 | 2 4 6 2\' 4\':2 2\' 6 | 7:2 2\' 5\' 4\' 2\' 7:2 | 3\' 7 5 7 3\':2 5\':2 | 6\' 3\' 1\' 3\' 6:2 1\':2 | 4\':2 6 2\' 4\' 2\' 6:2 | 4 6 2\' 6 4 3 2:2' },
    },
    form: [['a', A('bell', 'full', 'root', 'shaker')], ['a', A('bell', 'full', 'fifth', 'shaker', { harm: true })], ['b', A('flute', 'arp', 'root', 'shaker')], ['a', A('flute', 'full', 'fifth', 'soft')], ['b', A('bell', 'full', 'fifth', 'soft', { harm: true })], ['a', A('flute', 'arp', 'fifth', 'soft', { harm: true })], ['a', A('bell', 'full', 'root', 'shaker')]],
  }),
  S('ski', 'arctic', 'Ski village', {
    bpm: 108, root: 58, scale: 'major',
    parts: {
      a: { chords: [1, 4, 5, 1, 6, 4, 5, 5], mel: '3 5 1\' 5 3\':2 1\' 5 | 4 6 1\' 6 4\':2 1\' 6 | 5 7 2\' 7 5\':2 4\' 2\' | 3\' 1\' 5 3 5 1\' 3\':2 | 6 1\' 3\' 1\' 6\':2 3\' 1\' | 4 6 1\' 4\' 6\' 4\' 1\':2 | 5\' 4\' 2\' 7 5 7 2\':2 | 2\' 1\' 7 5 6 7 1\' 2\'' },
      b: { chords: [4, 1, 5, 6, 4, 1, 2, 5], mel: '6:2 4 6 1\':2 4\':2 | 5:2 3 5 1\':2 3\':2 | 7:2 5 7 2\':2 5\':2 | 6\' 5\' 3\' 1\' 6:2 1\':2 | 4\' 3\' 1\' 6 4 6 1\' 4\' | 3\' 2\' 1\' 5 3 5 1\' 3\' | 2 4 6 2\' 4\':2 2\' 1\' | 7 2\' 5\' 2\' 7 5 4 2' },
      c: { chords: [6, 3, 4, 1, 2, 6, 4, 5], mel: '3\':2 6 1\' 3\':2 2\' 1\' | 7:2 3 5 7:2 6 5 | 4:2 6 1\' 4\':2 3\' 1\' | 5:2 1\' 3\' 5\':2 3\' 1\' | 2\' 4\' 2\' 6 4 6 2\':2 | 1\' 3\' 1\' 6 3 6 1\':2 | 4 6 1\' 4\' 3\' 1\' 6:2 | 5 6 7 1\' 2\' 3\' 4\' 2\'' },
    },
    form: [['a', A('bell', 'strum', 'fifth', 'soft')], ['a', A('bell', 'full', 'fifth', 'train', { harm: true })], ['b', A('flute', 'strum', 'walk', 'soft')], ['a', A('pluck', 'arp', 'fifth', 'beat')], ['c', A('bell', 'full', 'walk', 'soft')], ['a', A('flute', 'strum', 'fifth', 'train')], ['b', A('pluck', 'strum', 'walk', 'beat', { harm: true })], ['a', A('bell', 'strum', 'fifth', 'soft')]],
  }),
  S('aurora', 'arctic', 'Northern lights', {
    bpm: 72, root: 49, scale: 'minor',
    parts: {
      a: { chords: [1, 3, 6, 7, 1, 3, 4, 5], mel: '5:2 1\' 3\' 5\':2 3\':2 | 3\':2 5 7 3\':2 2\' 7 | 6:2 1\' 3\' 6\':2 3\':2 | 7 2\' 4\' 7\' 4\':2 2\':2 | 5 1\' 3\' 5\' 7\':2 5\' 3\' | 3\' 5\' 7\' 5\' 3\':2 7:2 | 6\':2 4\' 1\' 6 1\' 4\':2 | 5 7 2\' 5\' 4\' 2\' 7:2' },
      b: { chords: [6, 7, 3, 3, 4, 6, 5, 5], mel: '1\':2 3\' 6\' 5\' 3\' 1\':2 | 2\':2 4\' 7\' 6\' 4\' 2\':2 | 3\' 2\' 7 5 7 2\' 3\' 5\' | 7:2 3\' 5\' 3\':2 2\' 7 | 6 1\' 4\' 1\' 6:2 4:2 | 3 6 1\' 3\' 6\':2 3\':2 | 5\':2 4\' 2\' 7 5 7:2 | 2\' 5\' 4\' 2\' 7 5 4 2' },
    },
    form: [['a', A('bell', 'full', 'root', 'shaker')], ['a', A('flute', 'arp', 'root', 'shaker')], ['b', A('bell', 'full', 'fifth', 'deep')], ['a', A('bell', 'arp', 'fifth', 'soft', { harm: true })], ['b', A('flute', 'full', 'fifth', 'soft', { harm: true })], ['a', A('flute', 'full', 'root', 'shaker')]],
  }),
  // Deep jungle: wooden bars, thumb piano and hand drums.
  S('canopy', 'jungle', 'Above the canopy', {
    bpm: 104, root: 57, scale: 'minor', swing: 0.1,
    parts: {
      a: { chords: [1, 1, 7, 7, 1, 1, 4, 1], mel: '1\' 3 5 7 1\' 7 5 3 | 3\' 1\' 5 1\' 3\' 5\' 3\' 1\' | 2\' 4 7 2\' 4\' 2\' 7 4 | 4\' 2\' 7 4 7 2\' 4\':2 | 1\' 3 5 7 1\' 2\' 3\' 5\' | 5\' 3\' 1\' 5 3\' 1\' 5 3 | 4 6 1\' 4\' 6\' 4\' 1\' 6 | 5 3 1 3 5 7 1\' 2\'' },
      b: { chords: [6, 7, 1, 1, 6, 7, 3, 7], mel: '3:2 6 1\' 3\':2 1\' 6 | 4:2 7 2\' 4\':2 2\' 7 | 5 1\' 3\' 5\' 3\' 1\' 5:2 | 1\' 3\' 5\' 7\' 5\' 3\' 1\':2 | 6 3 6 1\' 3\' 1\' 6:2 | 7 4 7 2\' 4\' 2\' 7:2 | 5 7 3\' 5\' 7\' 5\' 3\' 7 | 4\' 2\' 7 4 2 4 5 7' },
      c: { chords: [4, 4, 1, 1, 6, 7, 4, 7], mel: '4 _ 6 1\' _ 4\' 3\' 1\' | 6 _ 1\' 4\' _ 6\' 4\' 1\' | 5 _ 1\' 3\' _ 5\' 3\' 1\' | 3 _ 5 1\' _ 3\' 1\' 5 | 6 1\' _ 3\' 6 1\' 3\':2 | 7 2\' _ 4\' 7 2\' 4\':2 | 1\' 4\' 6\' 4\' 1\' 6 4 6 | 7 6 5 4 2 4 5 7' },
    },
    form: [['a', A('marimba', 'strum', 'fifth', 'jungle')], ['a', A('marimba', 'full', 'fifth', 'jungle', { harm: true })], ['b', A('flute', 'arp', 'walk', 'wood')], ['a', A('kalimba', 'strum', 'fifth', 'jungle')], ['c', A('marimba', 'full', 'walk', 'jungle')], ['a', A('flute', 'strum', 'fifth', 'jungle')], ['b', A('marimba', 'strum', 'walk', 'jungle', { harm: true })], ['a', A('marimba', 'arp', 'fifth', 'wood')]],
  }),
  S('villages', 'jungle', 'River villages', {
    bpm: 98, root: 53, scale: 'major',
    parts: {
      a: { chords: [1, 4, 5, 4, 1, 4, 5, 5], mel: '5 3 5 6 _ 5 3 5 | 4 1 4 6 _ 1\' 6 4 | 7 5 7 2\' _ 7 5 2 | 6 4 6 1\' _ 6 4 1 | 3 5 1\' 3\' _ 2\' 1\' 5 | 4 6 1\' 4\' _ 3\' 1\' 6 | 5 7 2\' 5\' 4\' 2\' 7 5 | 2\' _ 7 5 4 2 3 4' },
      b: { chords: [6, 2, 5, 1, 6, 2, 4, 5], mel: '3\' 1\' 6 3 6 1\' 3\':2 | 2\' 6 4 2 4 6 2\':2 | 7 5 2 5 7 2\' 4\':2 | 3\' 1\' 5 3 5 1\' 3\':2 | 6 1\' 3\' 1\' 6\' 5\' 3\' 1\' | 2\' 4\' 6\' 4\' 2\' 1\' 6:2 | 1\':2 6 4 6 1\' 4\' 3\' | 2\' 7 5 2 5 6 7 2\'' },
      c: { chords: [1, 3, 4, 5, 1, 6, 2, 5], mel: '1\':3 3\' 5\':2 3\' 1\' | 7:3 2\' 3\':2 2\' 7 | 6:3 1\' 4\':2 3\' 1\' | 2\':3 4\' 5\':2 4\' 2\' | 3\' 5\' 3\' 1\' 5 1\' 3\':2 | 3\' 1\' 6 3 6 1\' 3\':2 | 4 6 2\' 4\' 2\' 6 4:2 | 5 7 2\' 4\' 2\' 7 5 2' },
    },
    form: [['a', A('kalimba', 'arp', 'fifth', 'wood')], ['a', A('kalimba', 'full', 'fifth', 'jungle', { harm: true })], ['b', A('marimba', 'strum', 'walk', 'jungle')], ['a', A('flute', 'strum', 'walk', 'wood')], ['c', A('kalimba', 'full', 'fifth', 'jungle')], ['a', A('marimba', 'strum', 'fifth', 'jungle')], ['b', A('flute', 'full', 'walk', 'jungle', { harm: true })], ['a', A('kalimba', 'arp', 'fifth', 'wood')]],
  }),
  S('temple', 'jungle', 'Temple in the rain', {
    bpm: 80, root: 52, scale: 'phrygian',
    parts: {
      a: { chords: [1, 2, 1, 7, 1, 2, 4, 1], mel: '1\':2 5 1\' 3\':2 2\' 1\' | 4\':2 2\' 6 4:2 6 2\' | 5:2 1\' 3\' 5\':2 3\' 1\' | 2\' 4\' 2\' 7 4 7 2\':2 | 5 1\' 2\' 3\' 5\':2 3\' 2\' | 4\' 6\' 4\' 2\' 6:2 4:2 | 4:2 6 1\' 4\' 1\' 6 4 | 5 3 1 3 5:2 1\' 2\'' },
      b: { chords: [6, 7, 1, 1, 6, 7, 2, 2], mel: '3 6 1\' 3\' 6\':2 3\' 1\' | 4 7 2\' 4\' 7\':2 4\' 2\' | 3\':2 2\' 1\' 5:2 1\' 3\' | 5\' 3\' 2\' 1\' 5 3 5:2 | 1\' 3\' 6\' 3\' 1\':2 6:2 | 2\' 4\' 7\' 4\' 2\':2 7:2 | 6 4 2 4 6 2\' 4\':2 | 2\' 4\' 2\' 6 4 2 4 6' },
    },
    form: [['a', A('flute', 'full', 'root', 'deep')], ['a', A('flute', 'full', 'fifth', 'wood', { harm: true })], ['b', A('kalimba', 'arp', 'fifth', 'wood')], ['a', A('marimba', 'arp', 'fifth', 'jungle')], ['b', A('flute', 'full', 'walk', 'wood')], ['a', A('kalimba', 'full', 'fifth', 'wood', { harm: true })], ['a', A('flute', 'arp', 'root', 'deep')]],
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

// How the chords and the bass go through one bar: [step, which note of the chord, steps long, loudness, instrument].
const PAD = n => [0, 1, 2].map(i => [0, i, n, 0.5, 'pad']);
const ARP = (n, vel = 1) => Array.from({ length: n }, (_, k) => [k, [0, 1, 2, 3, 2, 1, 2, 1][k % 8], 2, (k ? 0.55 : 0.75) * vel, 'strings']);
const COMP = {
  pad: PAD,
  arp: n => [...PAD(n).map(([s, i, len, vel, voice]) => [s, i, len, vel * 0.5, voice]), ...ARP(n)],
  strum: n => [...ARP(n, 0.55), ...(n === 6 ? [2, 4] : [2, 6]).flatMap(at => [0, 1, 2].map(i => [at + i * 0.08, i, 1.5, 0.55, 'strings']))],
  full: n => [...PAD(n), ...ARP(n, 0.85)],
};
const BASS = {
  root: n => [[0, 0, n / 2, 1], [n / 2, 0, n / 2, 0.7]],
  fifth: n => (n === 6 ? [[0, 0, 2, 1], [2, 2, 2, 0.7], [4, 2, 2, 0.8]] : [[0, 0, 3, 1], [3, 0, 1, 0.6], [4, 2, 3, 0.85], [7, 2, 1, 0.6]]),
  walk: n => (n === 6 ? [[0, 0, 2, 1], [2, 1, 2, 0.7], [4, 2, 2, 0.8]] : [[0, 0, 2, 1], [2, 1, 2, 0.7], [4, 2, 2, 0.85], [6, 1, 2, 0.7]]),
};

/** How long one time through is: the next begins exactly here. */
export const loopOf = song => song.form.reduce((bars, [name]) => bars + song.parts[name].chords.length, 0) * song.steps * (30 / song.bpm);

/**
 * One time through a song as notes in order of time: { at and len in seconds, voice, midi, vel }. There is no ending:
 * the last bar leads back to the first, and what still rings at the end sounds over the new beginning.
 */
export function notesOf(song) {
  const beat = 60 / song.bpm, step = beat / 2, out = [];
  const time = s => step * (s + (Math.floor(s) % 2 ? song.swing : 0));
  let from = 0; // the step at which the bar in hand begins
  const add = (s, len, voice, pitch, vel) => out.push({ at: time(from + s), len: len * step, voice, midi: pitch, vel });
  for (const [name, how] of song.form) {
    const part = song.parts[name], bars = part.mel.split('|');
    part.chords.forEach((degree, b) => {
      const n = song.steps, chord = degree - 1;
      // Chord notes are the root, third and fifth of the degree, and the root an octave up.
      const note = i => midi(song, chord + [0, 2, 4, 7][i]);
      for (const [s, i, len, vel, voice] of COMP[how.comp](n)) add(s, len, voice, note(i), vel);
      for (const [s, i, len, vel] of BASS[how.bass](n)) add(s, len, 'bass', note(i) - 12, vel);
      [...DRUMS[how.drums][n]].forEach((d, s) => { if (d !== '.') add(s, 1, d, 0, s ? 0.7 : 1); });
      for (const [s, deg, len] of readBar(bars[b]).notes) {
        const vel = s % 4 ? 0.85 : 1;
        add(s, len, how.lead, midi(song, deg) + 12 * how.up, vel);
        if (how.harm) add(s, len, how.lead, midi(song, deg - 2) + 12 * how.up, vel * 0.45); // a third below
      }
      from += n;
    });
  }
  return out.sort((a, b) => a.at - b.at);
}
