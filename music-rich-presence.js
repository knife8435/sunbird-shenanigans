// @description Equicord MusicRichPresence for Phoenix: shows what you're scrobbling on Last.fm or ListenBrainz as "Listening to…"
// @version 1.0.0
// @author alex
// @permissions hooks

// Ported from Equicord src/plugins/musicRichPresence (GPL-3.0-or-later), same services, shared
// Last.fm key and Discord application. Equicord updates the activity on a timer through Discord's
// local RPC; Phoenix plugins have no timers and can only add to presence updates Phoenix sends.
// So the now-playing track is fetched as Discord's events arrive (at most every 30 seconds) and
// shows up the next time your presence updates (status changes, going idle and back, games
// starting). Needs the `hooks` permission.

const DISCORD_APP_ID = "1108588077900898414";
const LASTFM_API_KEY = "790c37d90400163a5a5fe00d6ca32ef0";
const POLL_MS = 30_000;

const settings = phoenix.settings.define({
  scrobblerBackend: {
    type: "select",
    title: "Service",
    options: [
      { value: "lastfm", label: "Last.fm" },
      { value: "listenbrainz", label: "ListenBrainz" },
    ],
    default: "lastfm",
  },
  username: { type: "text", title: "Username", default: "" },
  apiKey: { type: "secret", title: "Last.fm API key", description: "Optional; Equicord's shared key is used otherwise" },
  statusName: { type: "text", title: "Activity name", description: "Variables: {artist} {album} {title}", default: "some music" },
  hideWithActivity: { type: "switch", title: "Hide if you have another activity", default: false },
});

let track = null; // { title, artist, album, image, url }
let lastPoll = 0;

async function poll() {
  if (!settings.username.trim()) return (track = null);
  if (settings.scrobblerBackend === "listenbrainz") {
    const res = await phoenix.fetch(`https://api.listenbrainz.org/1/user/${encodeURIComponent(settings.username.trim())}/playing-now`);
    const listen = res.ok ? res.json().payload?.listens?.[0]?.track_metadata : null;
    track = listen ? { title: listen.track_name, artist: listen.artist_name, album: listen.release_name ?? "", image: null, url: null } : null;
    return;
  }
  const params = `method=user.getrecenttracks&user=${encodeURIComponent(settings.username.trim())}&api_key=${settings.apiKey || LASTFM_API_KEY}&format=json&limit=1`;
  const res = await phoenix.fetch(`https://ws.audioscrobbler.com/2.0/?${params}`);
  const t = res.ok ? res.json().recenttracks?.track?.[0] : null;
  if (!t || t["@attr"]?.nowplaying !== "true") return (track = null);
  const image = (t.image ?? []).find((i) => i.size === "extralarge")?.["#text"] || null;
  track = { title: t.name, artist: t.artist?.["#text"] ?? "", album: t.album?.["#text"] ?? "", image, url: t.url ?? null };
}

function tick() {
  const now = Date.now();
  if (now - lastPoll < POLL_MS) return;
  lastPoll = now;
  poll().catch((err) => phoenix.log.warn("now playing:", String(err)));
}
for (const event of ["messageCreate", "presenceUpdate", "typingStart", "sessionsReplace", "ready"]) {
  if (phoenix.gateway[event]) phoenix.on(phoenix.gateway[event], tick);
}

const fill = (text) => text.replace("{artist}", track.artist).replace("{album}", track.album).replace("{title}", track.title);

phoenix.gateway.onSend?.(3, (presence) => {
  if (!track || !presence) return;
  const others = (presence.activities ?? []).filter((a) => a.application_id !== DISCORD_APP_ID);
  if (settings.hideWithActivity && others.some((a) => a.type !== 4)) return;
  const activity = {
    name: fill(settings.statusName || "some music"),
    type: 2,
    application_id: DISCORD_APP_ID,
    details: track.title,
    state: track.artist,
  };
  if (track.album) activity.assets = { large_text: track.album };
  presence.activities = [...others, activity];
});
