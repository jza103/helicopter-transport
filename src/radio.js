// Sound from outside the game: internet radio, and YouTube through YouTube's own player. The songs are in songs.js.
//
// Only stations whose stream is offered for other players are listed. Left out on purpose: SomaFM and the BBC do not
// allow it, Radio France keeps FIP on its own pages, WFMU's published streams are not https. Radio Swiss moves its
// addresses on 5 January 2027. Any other station can be added by its stream address.
export const STATIONS = [
  { id: 'kexp', name: 'KEXP Seattle', about: 'Indie and everything else, with DJs', url: 'https://kexp.streamguys1.com/kexp160.aac' },
  { id: 'rp', name: 'Radio Paradise', about: 'A hand-picked mix', url: 'https://stream.radioparadise.com/mp3-128' },
  { id: 'rp-mellow', name: 'Paradise Mellow', about: 'Calm', url: 'https://stream.radioparadise.com/mellow-128' },
  { id: 'rp-rock', name: 'Paradise Rock', about: 'Rock', url: 'https://stream.radioparadise.com/rock-128' },
  { id: 'rp-global', name: 'Paradise Global', about: 'Music from everywhere', url: 'https://stream.radioparadise.com/global-128' },
];

export const KEPT = 6; // the player's own links

/** What a pasted address is: a YouTube video or playlist, a radio stream, or nothing that can be played. */
export function linkOf(text) {
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, ''), path = u.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const raw = host === 'youtu.be' ? path[0] : ['shorts', 'live', 'embed'].includes(path[0]) ? path[1] : u.searchParams.get('v');
    const video = /^[\w-]{11}$/.test(raw ?? '') ? raw : null, list = /^[\w-]{12,50}$/.test(u.searchParams.get('list') ?? '') ? u.searchParams.get('list') : null;
    return video || list ? { kind: 'youtube', video, list } : null;
  }
  // A page served over https may only play https.
  return u.protocol === 'https:' && u.hostname.includes('.') && path.length ? { kind: 'radio', url: u.href } : null;
}

export const embedURL = ({ video, list }) => `https://www.youtube.com/embed/${video ?? 'videoseries'}?${new URLSearchParams({ autoplay: '1', enablejsapi: '1', playsinline: '1', rel: '0', ...(list ? { list } : {}) })}`;

export const cleanLinks = list => (Array.isArray(list) ? list.filter(t => typeof t === 'string' && t.length < 300 && linkOf(t)).slice(0, KEPT) : []);
