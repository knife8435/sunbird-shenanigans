// @description Equicord VoiceJoinMessages for Phoenix: a message only you see, in your DM with a friend, when they join or leave voice
// @version 1.0.0
// @author alex
// @permissions gateway discord messages

// Ported from Equicord src/equicordplugins/voiceJoinMessages (GPL-3.0-or-later). The note lands in
// your DM with them (shown only to you); people you have no DM with get an in-app notification.

const settings = phoenix.settings.define({
  friendsOnly: { type: "switch", title: "Friends only", default: true },
  allowedIds: { type: "text", title: "Also these user IDs", description: "Comma separated", default: "" },
  showLeave: { type: "switch", title: "Also when they leave", default: false },
});

const voice = {}; // userId -> channelId
const names = {}; // channelId -> name
const dmWith = {}; // userId -> DM channel id
const friends = new Set();
let me = null;

phoenix.discord.me().then((u) => (me = u?.id ?? null)).catch(() => {});
phoenix.discord
  .get("/users/@me/relationships")
  .then((r) => r.ok && r.json().forEach((x) => x.type === 1 && friends.add(x.id)))
  .catch(() => {});
phoenix.discord
  .get("/users/@me/channels")
  .then((r) => r.ok && r.json().forEach((c) => c.type === 1 && c.recipients?.[0] && (dmWith[c.recipients[0].id] = c.id)))
  .catch(() => {});

function readGuild(g) {
  for (const c of g?.channels ?? []) names[c.id] = c.name;
  for (const s of g?.voice_states ?? []) if (s.channel_id) voice[s.user_id] = s.channel_id;
}
if (phoenix.gateway.ready) phoenix.on(phoenix.gateway.ready, (r) => (r?.guilds ?? []).forEach(readGuild));
if (phoenix.gateway.guildCreate) phoenix.on(phoenix.gateway.guildCreate, readGuild);

const allowed = (id) =>
  id !== me && (!settings.friendsOnly || friends.has(id) || settings.allowedIds.split(/[\s,]+/).includes(id));

function announce(userId, member, text) {
  const who = member?.nick ?? member?.user?.global_name ?? member?.user?.username ?? "Someone";
  const dm = dmWith[userId];
  if (dm) phoenix.messages.addLocal(dm, text, { author: who });
  else phoenix.ui.notify({ title: who, body: text.replace(/<#(\d+)>/g, (_, id) => `#${names[id] ?? "voice"}`) });
}

if (phoenix.gateway.voiceStateUpdate) {
  phoenix.on(phoenix.gateway.voiceStateUpdate, (s) => {
    if (!s?.user_id) return;
    const before = voice[s.user_id];
    const after = s.channel_id ?? null;
    if (after) voice[s.user_id] = after;
    else delete voice[s.user_id];
    if (before === after || !allowed(s.user_id)) return;
    if (after && !before) announce(s.user_id, s.member, `🔊 Joined <#${after}>`);
    else if (after && before) announce(s.user_id, s.member, `🔊 Moved to <#${after}>`);
    else if (settings.showLeave) announce(s.user_id, s.member, `🔇 Left <#${before}>`);
  });
}
