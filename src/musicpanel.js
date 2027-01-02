// The Music screen and what plays from it: the game's own songs, internet radio, a pasted YouTube link.
import { songsOf } from './songs.js';
import { LOUDNESS } from './music.js';
import { MAPS } from './maps.js';
import { STATIONS, KEPT, linkOf, embedURL } from './radio.js';

const $ = id => document.getElementById(id);
const make = (tag, props) => Object.assign(document.createElement(tag), props);
const short = url => url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40);

export class MusicPanel {
  constructor(sound, settings, save, inVR) {
    this.sound = sound; this.settings = settings; this.save = save; this.inVR = inVR;
    this.station = null; this.video = null; this.failed = false; this.shown = '';
    const s = settings();
    sound.music.on = s.music; sound.music.repeat = s.musicRepeat; sound.level = s.musicLevel;
    this.air = new Audio(); this.air.preload = 'none';
    this.air.onerror = () => { if (this.station) { this.failed = true; this.show(); } };
    this.air.onplaying = () => { this.failed = false; this.show(); };
    this.build();
  }

  get now() { return this.sound.ctx?.currentTime ?? 0; }
  /** A few words for a button: what plays. */
  name() { return this.video ? 'YouTube' : this.station ? this.station.name : !this.sound.music.on ? 'Off' : this.sound.music.song?.name ?? 'A quiet spell'; }

  keep() {
    const s = this.settings(), m = this.sound.music;
    // The radio and videos are not started again by themselves, so they leave the choice about the songs as it was.
    if (!this.station && !this.video) s.music = m.on;
    s.musicRepeat = m.repeat; s.musicLevel = this.sound.level; this.save();
  }

  silenceOutside() {
    if (this.station) { this.station = null; this.air.removeAttribute('src'); this.air.load(); }
    this.closeVideo();
  }
  closeVideo() { this.video = null; $('video').hidden = true; $('videoFrame').replaceChildren(); }

  song(id) { this.silenceOutside(); this.sound.start(); this.sound.music.play(id, this.now); this.keep(); this.show(); }
  next() { this.silenceOutside(); this.sound.start(); this.sound.music.skip(this.now); this.keep(); this.show(); }
  songs() { this.silenceOutside(); this.sound.start(); this.sound.music.resume(this.now); this.keep(); this.show(); }
  stop() { this.silenceOutside(); this.sound.music.stop(); this.keep(); this.show(); }
  toggle() { if (this.station || this.video || this.sound.music.on) this.stop(); else this.songs(); }

  tune(station) {
    this.silenceOutside(); this.sound.start(); this.sound.music.stop();
    this.station = station; this.failed = false; this.volume();
    this.air.src = station.url; this.air.play()?.catch(() => { if (this.station === station) { this.failed = true; this.show(); } });
    this.show();
  }
  /** Round the stations and off again, for a single button in the headset. */
  nextStation() { const next = STATIONS[STATIONS.indexOf(this.station) + 1]; if (next) this.tune(next); else this.stop(); }

  link(text) {
    const to = linkOf(text);
    if (!to) { $('musicLinkNote').textContent = 'That is no YouTube link or https stream address.'; return; }
    if (to.kind === 'youtube' && this.inVR()) { $('musicLinkNote').textContent = 'YouTube only plays on the flat screen, not in VR.'; return; }
    const s = this.settings();
    s.musicLinks = [text.trim(), ...s.musicLinks.filter(t => t !== text.trim())].slice(0, KEPT); this.save();
    $('musicLink').value = ''; $('musicLinkNote').textContent = '';
    if (to.kind === 'radio') { this.tune({ id: to.url, name: short(to.url), url: to.url }); return this.links(); }
    this.silenceOutside(); this.sound.music.stop(); this.video = to;
    // YouTube's rules: its player is on screen whole while it plays, with nothing over it.
    $('videoFrame').replaceChildren(make('iframe', { src: embedURL(to), allow: 'autoplay; encrypted-media', referrerPolicy: 'strict-origin-when-cross-origin', title: 'YouTube player' }));
    $('video').hidden = false; this.links(); this.show();
  }
  say(func) { $('videoFrame').querySelector('iframe')?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), 'https://www.youtube.com'); }

  /** A station is mastered much louder than our songs, so its steps are its own. */
  volume() { this.air.volume = (this.sound.level + 1) / 6; this.air.muted = this.sound.muted; }
  mute() { this.volume(); if (this.video) this.say(this.sound.muted ? 'mute' : 'unMute'); }
  /** The page went out of sight or came back. Nothing plays from a page that is not looked at. */
  hidden(away) {
    if (away) { this.air.pause(); if (this.video) this.say('pauseVideo'); }
    else if (this.station) { this.air.src = this.station.url; this.air.play()?.catch(() => {}); } // live again, not from where it stopped
  }
  /** A headset shows no page, and a video may not play unseen. */
  enterVR() { if (this.video) { this.closeVideo(); this.sound.music.on = this.settings().music; } }

  links() {
    $('musicLinks').replaceChildren(...this.settings().musicLinks.map(text => make('button', { textContent: short(text), onclick: () => this.link(text) })));
  }

  build() {
    const button = (text, onclick, data) => { const b = make('button', { textContent: text, onclick }); Object.assign(b.dataset, data); return b; };
    const group = (title, buttons) => [make('h3', { textContent: title }), Object.assign(make('div', { className: 'menu' }), {})].map((e, i) => { if (i) e.append(...buttons); return e; });
    $('musicList').replaceChildren(
      ...group('Internet radio', STATIONS.map(s => button(s.name, () => this.tune(s), { play: s.id }))),
      ...Object.values(MAPS).flatMap(map => group(`Songs: ${map.name}`, songsOf(map.id).map(s => button(s.name, () => this.song(s.id), { play: s.id })))),
    );
    $('musicStop').onclick = () => this.toggle();
    $('musicNext').onclick = () => this.next();
    $('musicRepeat').onclick = () => { this.sound.music.repeat = !this.sound.music.repeat; this.keep(); this.show(); };
    $('musicMap').onclick = () => this.songs();
    $('musicDown').onclick = () => this.loud(-1);
    $('musicUp').onclick = () => this.loud(1);
    $('musicPlay').onclick = () => this.link($('musicLink').value);
    $('musicLink').onkeydown = e => { if (e.code === 'Enter') this.link(e.target.value); };
    $('videoClose').onclick = () => this.stop();
    this.links();
  }
  loud(by) { this.sound.loudness(this.sound.level + by); this.volume(); this.keep(); this.show(); }

  /** Writes what plays and marks it. */
  show() {
    const m = this.sound.music, playing = this.station?.id ?? (this.video ? '' : m.on ? m.song?.id ?? '' : '');
    this.shown = `${playing} ${m.on}`;
    const about = this.station?.about ? `. ${this.station.about}.` : '';
    $('musicNow').textContent = this.video ? 'Playing from YouTube.' : this.station ? (this.failed ? `${this.station.name} could not be reached.` : `Radio: ${this.station.name}${about}`)
      : !m.on ? 'The music is off.' : m.song ? `Playing: ${m.song.name}` : 'A quiet spell between two songs.';
    $('musicStop').textContent = this.station || this.video || m.on ? 'Stop the music' : 'Music on';
    $('musicRepeat').textContent = `Repeat song: ${m.repeat ? 'on' : 'off'}`;
    $('musicUp').textContent = `Louder (${this.sound.level + 1} of ${LOUDNESS.length})`;
    $('musicOwn').hidden = this.inVR();
    for (const b of $('musicList').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.play === playing);
  }
  /** While the screen is open: a song that ends by itself is shown too. */
  refresh() { const m = this.sound.music; if (this.shown !== `${this.station?.id ?? (this.video ? '' : m.on ? m.song?.id ?? '' : '')} ${m.on}`) this.show(); }
}
