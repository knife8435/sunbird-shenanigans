// @description Equicord UserVoiceShow for Phoenix: a 🔊 next to people in a voice channel, in the member and DM lists
// @version 1.0.0
// @author alex
// @permissions gateway

// Ported from Equicord src/equicordplugins/userVoiceShow (GPL-3.0-or-later). Equicord's indicator
// opens the channel on click; Phoenix decorations are text only.

const settings = phoenix.settings.define({
  showMuted: { type: "switch", title: "Show 🔇 when they're muted or deafened", default: true },
});

const voice = {}; // userId -> { channel, muted }
const muted = (s) => Boolean(s.self_mute || s.self_deaf || s.mute || s.deaf);

const decoration = phoenix.ui.addMemberDecoration?.({
  priority: 10,
  render: ({ userId }) => {
    const v = voice[userId];
    if (!v) return null;
    return settings.showMuted && v.muted ? "🔇" : "🔊";
  },
});

function set(userId, state) {
  const before = JSON.stringify(voice[userId] ?? null);
  if (state?.channel_id) voice[userId] = { channel: state.channel_id, muted: muted(state) };
  else delete voice[userId];
  if (JSON.stringify(voice[userId] ?? null) !== before) decoration?.update?.(userId);
}

function readGuild(g) {
  for (const s of g?.voice_states ?? []) set(s.user_id, s);
}
if (phoenix.gateway.ready) phoenix.on(phoenix.gateway.ready, (r) => (r?.guilds ?? []).forEach(readGuild));
if (phoenix.gateway.guildCreate) phoenix.on(phoenix.gateway.guildCreate, readGuild);
if (phoenix.gateway.voiceStateUpdate) phoenix.on(phoenix.gateway.voiceStateUpdate, (s) => s?.user_id && set(s.user_id, s));
