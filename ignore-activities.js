// @description Equicord IgnoreActivities for Phoenix: keeps chosen games and activities off your status
// @version 1.0.0
// @author alex
// @permissions hooks

// Ported from Equicord src/plugins/ignoreActivities (GPL-3.0-or-later). Activities are removed from
// the presence Phoenix sends to Discord, so others don't see them; you still see them yourself.
// Equicord toggles games from the Registered Games page; here they're listed by name. Needs the
// `hooks` permission to change outgoing presence.

const TYPES = { 0: "playing", 1: "streaming", 2: "listening", 3: "watching", 5: "competing" };

const settings = phoenix.settings.define({
  ignoredNames: {
    type: "text",
    multiline: true,
    title: "Ignored activities",
    description: "Game or app names, one per line (case doesn't matter)",
    default: "",
  },
  ignorePlaying: { type: "switch", title: "Hide all games", default: false },
  ignoreStreaming: { type: "switch", title: "Hide streaming", default: false },
  ignoreListening: { type: "switch", title: "Hide listening (Spotify etc.)", default: false },
  ignoreWatching: { type: "switch", title: "Hide watching", default: false },
  ignoreCompeting: { type: "switch", title: "Hide competing", default: false },
});

function ignored(a) {
  if (!a || a.type === 4) return false; // custom status stays
  const kind = TYPES[a.type];
  if (kind && settings[`ignore${kind[0].toUpperCase()}${kind.slice(1)}`]) return true;
  const names = settings.ignoredNames.split("\n").map((n) => n.trim().toLowerCase()).filter(Boolean);
  return names.includes((a.name ?? "").toLowerCase());
}

phoenix.gateway.onSend?.(3, (presence) => {
  if (!Array.isArray(presence?.activities)) return;
  const kept = presence.activities.filter((a) => !ignored(a));
  if (kept.length !== presence.activities.length) presence.activities = kept;
});
