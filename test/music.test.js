import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, DRUMS, readBar, notesOf, loopOf, songsOf } from '../src/songs.js';
import { Jukebox } from '../src/music.js';
import { STATIONS, KEPT, linkOf, embedURL } from '../src/radio.js';
import { MAP_IDS } from '../src/maps.js';
import { defaults, load, save } from '../src/controls.js';

test('every map has three songs of its own', () => {
  for (const map of MAP_IDS) assert.equal(songsOf(map).length, 3, map);
  assert.equal(new Set(SONGS.map(s => s.id)).size, SONGS.length);
});

test('every song adds up: each bar is full, and it lasts one to four minutes', () => {
  for (const song of SONGS) {
    for (const [name, part] of Object.entries(song.parts)) {
      const bars = part.mel.split('|');
      assert.equal(bars.length, part.chords.length, `${song.id} ${name}: a chord for each bar`);
      bars.forEach((bar, i) => assert.equal(readBar(bar).steps, song.steps, `${song.id} ${name} bar ${i + 1}`));
    }
    for (const [name, how] of song.form) {
      assert.ok(song.parts[name], `${song.id} has no part ${name}`);
      assert.ok(DRUMS[how.drums], how.drums);
    }
    const long = loopOf(song);
    assert.ok(long > 90 && long < 240, `${song.id} lasts ${Math.round(long)} s`);
    for (const n of notesOf(song)) if (!'kshwl'.includes(n.voice)) assert.ok(n.midi >= 30 && n.midi <= 96, `${song.id}: note ${n.midi} for ${n.voice}`);
  }
});

test('no song has a silence in it: tune, chords, bass and drums all the way round', () => {
  for (const song of SONGS) {
    const notes = notesOf(song), long = loopOf(song), bar = song.steps * 30 / song.bpm;
    const starts = [...new Set(notes.map(n => n.at))];
    starts.forEach((at, i) => assert.ok((starts[i + 1] ?? long + starts[0]) - at <= 60 / song.bpm, `${song.id}: a gap at ${at.toFixed(1)} s`));
    // Every bar has its share of tune.
    const tune = notes.filter(n => !['pad', 'strings', 'bass', 'k', 's', 'h', 'w', 'l'].includes(n.voice));
    for (let b = 0; b < Math.round(long / bar); b++) assert.ok(new Set(tune.filter(n => n.at >= b * bar - 0.01 && n.at < (b + 1) * bar - 0.01).map(n => n.at)).size >= 3, `${song.id}: bar ${b + 1} has hardly any tune`);
    assert.ok(notes.every(n => n.at < long), `${song.id}: a note past the end`);
  }
});

const deck = () => {
  const heard = [];
  const box = new Jukebox(() => { const voice = { times: [], stopped: false }; heard.push(voice); return { note: (n, when) => voice.times.push(when), stop: () => (voice.stopped = true) }; }, () => 0);
  return { box, heard };
};
const run = (box, from, to, map = 'valley') => { for (let t = from; t < to; t += 0.2) box.tick(t, map); };

test('by itself the map\'s songs run straight into each other', () => {
  const { box, heard } = deck();
  run(box, 0, 4);
  assert.equal(box.song.id, songsOf('valley')[0].id);
  const end = box.from + box.length;
  run(box, 4, end + 1);
  assert.equal(box.song.id, songsOf('valley')[1].id);
  assert.equal(box.from, end);
  assert.equal(heard.length, 1); // the same instruments, so the last notes ring on
  box.tick(end + 2, 'city'); // another map takes over
  assert.ok(heard[0].stopped);
  run(box, end + 2, end + 6, 'city');
  assert.equal(box.song.map, 'city');
});

test('a picked song goes round without a gap on any map, and the music can be stopped', () => {
  const { box, heard } = deck();
  box.play('aurora', 0);
  run(box, 0, 5, 'valley'); run(box, 5, 8, 'city');
  assert.equal(box.song.id, 'aurora');
  const end = box.from + box.length;
  run(box, 8, end + 5, 'city');
  assert.equal(box.song.id, 'aurora');
  assert.equal(box.from, end);
  const times = heard[0].times;
  assert.ok(times.some(t => Math.abs(t - end) < 1e-9), 'starts again on the beat');
  assert.equal(heard.length, 1);
  box.stop();
  run(box, 400, 500, 'city');
  assert.equal(box.song, null);
  assert.ok(heard[0].stopped);
  box.resume(500);
  assert.equal(box.song.map, 'city');
});

test('a sleeping page does not play what it missed all at once', () => {
  const { box, heard } = deck();
  box.play('morning', 0);
  box.tick(0, 'valley');
  const before = heard[0].times.length;
  box.tick(60, 'valley');
  assert.ok(heard[0].times.length - before < 60, `${heard[0].times.length - before} notes at once`);
});

test('links: YouTube in its forms, https streams, and nothing else', () => {
  const id = 'dQw4w9WgXcQ';
  for (const text of [`https://www.youtube.com/watch?v=${id}`, `youtu.be/${id}?t=3`, `https://m.youtube.com/shorts/${id}`, `https://music.youtube.com/watch?v=${id}&si=x`]) assert.equal(linkOf(text).video, id, text);
  assert.match(embedURL(linkOf('https://www.youtube.com/playlist?list=PL1234567890abc')), /videoseries\?.*list=PL1234567890abc/);
  assert.equal(linkOf('https://example.com/stream.mp3').kind, 'radio');
  for (const text of ['', 'hello', 'http://example.com/stream', 'javascript:alert(1)', 'https://youtube.com/watch?v=short']) assert.equal(linkOf(text), null, text);
  for (const s of STATIONS) assert.equal(linkOf(s.url).kind, 'radio', s.id);
});

test('the music settings are kept', () => {
  const s = { ...defaults(), music: false, musicLevel: 4, musicLinks: ['youtu.be/dQw4w9WgXcQ'] };
  assert.deepEqual(load(save(s)), load(save(load(save(s)))));
  const back = load(save(s));
  assert.deepEqual([back.music, back.musicLevel, back.musicLinks], [false, 4, s.musicLinks]);
  const odd = load({ v: 1, musicLevel: 9, musicLinks: ['nonsense', 5, ...Array(20).fill('youtu.be/dQw4w9WgXcQ')] });
  assert.deepEqual([odd.musicLevel, odd.musicLinks.length], [2, KEPT]);
});
