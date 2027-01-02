import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, DRUMS, readBar, notesOf, lengthOf, songsOf } from '../src/songs.js';
import { Jukebox, REST } from '../src/music.js';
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
    const long = lengthOf(song);
    assert.ok(long > 60 && long < 240, `${song.id} lasts ${Math.round(long)} s`);
    for (const n of notesOf(song)) if (!'kshwl'.includes(n.voice)) assert.ok(n.midi >= 30 && n.midi <= 96, `${song.id}: note ${n.midi} for ${n.voice}`);
  }
});

const deck = () => {
  const heard = [];
  const box = new Jukebox(() => { const voice = { notes: 0, stopped: false }; heard.push(voice); return { note: () => voice.notes++, stop: () => (voice.stopped = true) }; }, () => 0);
  return { box, heard };
};
const run = (box, from, to, map = 'valley') => { for (let t = from; t < to; t += 0.2) box.tick(t, map); };

test('by itself the music goes through the songs of the map, with a quiet spell between', () => {
  const { box, heard } = deck();
  run(box, 0, 4);
  assert.equal(box.song.id, songsOf('valley')[0].id);
  assert.ok(heard[0].notes > 0);
  const end = box.from + box.length;
  run(box, 4, end + 2);
  assert.equal(box.song, null);
  run(box, end + 2, end + REST[1] + 3);
  assert.equal(box.song.id, songsOf('valley')[1].id);
  box.tick(end + REST[1] + 4, 'city'); // another map takes over
  assert.equal(box.song, null);
  assert.ok(heard[1].stopped);
  run(box, end + REST[1] + 4, end + REST[1] + 8, 'city');
  assert.equal(box.song.map, 'city');
});

test('a picked song plays on any map, can be repeated, and the music can be stopped', () => {
  const { box, heard } = deck();
  box.play('aurora', 0);
  run(box, 0, 5, 'valley'); run(box, 5, 8, 'city');
  assert.equal(box.song.id, 'aurora');
  box.repeat = true;
  run(box, 8, lengthOf(box.song) + 5, 'city');
  assert.equal(box.song.id, 'aurora');
  assert.equal(heard.length, 2);
  box.stop();
  run(box, 300, 400, 'city');
  assert.equal(box.song, null);
  assert.ok(heard[1].stopped);
  box.resume(400);
  assert.equal(box.song.map, 'city');
});

test('a sleeping page does not play what it missed all at once', () => {
  const { box, heard } = deck();
  box.play('morning', 0);
  box.tick(0, 'valley');
  const before = heard[0].notes;
  box.tick(60, 'valley');
  assert.ok(heard[0].notes - before < 40, `${heard[0].notes - before} notes at once`);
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
  const s = { ...defaults(), music: false, musicRepeat: true, musicLevel: 4, musicLinks: ['youtu.be/dQw4w9WgXcQ'] };
  assert.deepEqual(load(save(s)), load(save(load(save(s)))));
  const back = load(save(s));
  assert.deepEqual([back.music, back.musicRepeat, back.musicLevel, back.musicLinks], [false, true, 4, s.musicLinks]);
  const odd = load({ v: 1, musicLevel: 9, musicLinks: ['nonsense', 5, ...Array(20).fill('youtu.be/dQw4w9WgXcQ')] });
  assert.deepEqual([odd.musicLevel, odd.musicLinks.length], [2, KEPT]);
});
