// @description Equicord SpotifyShareCommands for Phoenix: /track, /album and /artist share what you're playing on Spotify
// @version 1.0.0
// @author alex
// @permissions gateway

// Ported from Equicord src/plugins/spotifyShareCommands (GPL-3.0-or-later). Equicord asks the
// Spotify player; Phoenix plugins see your Spotify activity in your own presence instead, which
// needs Spotify connected to Discord and "Display Spotify as your status" on.

let spotify = null; // { track, album, artists[], title, artist }

function read(activities) {
  const a = (activities ?? []).find((x) => x?.type === 2 && (x.name === "Spotify" || /^spotify:/.test(x.party?.id ?? "")));
  if (!a) return void (spotify = null);
  spotify = {
    track: a.sync_id ?? null,
    album: a.metadata?.album_id ?? null,
    artists: a.metadata?.artist_ids ?? [],
    title: a.details ?? "",
    artist: a.state ?? "",
  };
}
const fromSessions = (sessions) => read((sessions ?? []).find((s) => s.session_id === "all")?.activities ?? (sessions ?? []).flatMap((s) => s.activities ?? []));

if (phoenix.gateway.ready) phoenix.on(phoenix.gateway.ready, (r) => fromSessions(r?.sessions));
if (phoenix.gateway.sessionsReplace) phoenix.on(phoenix.gateway.sessionsReplace, fromSessions);

const nothing = "You're not playing anything on Spotify (or Spotify isn't shown as your Discord status)";

phoenix.commands.register({
  name: "track",
  description: "Send the Spotify track you're listening to",
  execute(_, ctx) {
    if (!spotify?.track) return void ctx.reply(nothing);
    return `https://open.spotify.com/track/${spotify.track}`;
  },
});
phoenix.commands.register({
  name: "album",
  description: "Send the Spotify album you're listening to",
  execute(_, ctx) {
    if (!spotify) return void ctx.reply(nothing);
    if (!spotify.album) return void ctx.reply("Discord didn't include the album for this song");
    return `https://open.spotify.com/album/${spotify.album}`;
  },
});
phoenix.commands.register({
  name: "artist",
  description: "Send the Spotify artist you're listening to",
  execute(_, ctx) {
    if (!spotify) return void ctx.reply(nothing);
    if (!spotify.artists[0]) return void ctx.reply("Discord didn't include the artist for this song");
    return `https://open.spotify.com/artist/${spotify.artists[0]}`;
  },
});
