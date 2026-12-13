// @description Equicord SongLink for Phoenix: message menu → Open Song In… opens a shared song on Spotify, Apple Music, YouTube Music and more
// @version 1.0.0
// @author alex
// @permissions http

// Ported from Equicord src/equicordplugins/songLink (GPL-3.0-or-later), using the same song.link
// API. Equicord draws service buttons under the message; on Phoenix they're in a picker.

const SONG_URL =
  /https?:\/\/(?:open\.spotify\.com\/(?:intl-\w+\/)?(?:track|album)|music\.apple\.com|music\.youtube\.com|(?:www\.)?deezer\.com|(?:listen\.)?tidal\.com|soundcloud\.com|(?:www\.)?pandora\.com|music\.amazon\.)[^\s>)]*/i;

const NAMES = {
  spotify: "Spotify", appleMusic: "Apple Music", youtubeMusic: "YouTube Music", youtube: "YouTube",
  deezer: "Deezer", tidal: "TIDAL", soundcloud: "SoundCloud", amazonMusic: "Amazon Music", pandora: "Pandora",
  napster: "Napster", yandex: "Yandex Music", anghami: "Anghami", boomplay: "Boomplay", audius: "Audius",
};

async function open(link) {
  const res = await phoenix.fetch(`https://api.song.link/v1-alpha.1/links?url=${encodeURIComponent(link)}`);
  if (!res.ok) throw new Error(`song.link: HTTP ${res.status}`);
  const links = Object.entries(res.json().linksByPlatform ?? {}).filter(([, v]) => v?.url);
  if (links.length === 0) return phoenix.ui.toast("No other services found");
  const index = await phoenix.ui.choose({ title: "Open in", options: links.map(([k]) => NAMES[k] ?? k) });
  if (index >= 0) phoenix.ui.openUrl?.(links[index][1].url);
}

phoenix.ui.addMessageAction({
  label: "Open Song In…",
  icon: "res://ic_mana_magnifying_glass",
  visible: (ctx) => SONG_URL.test(ctx.message?.content ?? ""),
  onPress(ctx) {
    const link = (ctx.message?.content ?? "").match(SONG_URL)?.[0];
    if (!link) return phoenix.ui.toast("No song link in this message");
    open(link).catch((err) => phoenix.ui.toast(`Couldn't look up the song: ${err.message ?? err}`));
  },
});
