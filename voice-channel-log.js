// @description Equicord VoiceChannelLog for Phoenix: logs who joined, left or moved in voice channels; /vclog shows the log
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/voiceChannelLog (GPL-3.0-or-later). Equicord also logs
// mutes, cameras and soundboard and shows them in a modal; this logs joins, leaves and moves, and
// /vclog prints them for the voice channel you're in (or the one whose chat you're in).

const MAX_PER_CHANNEL = 100;
const voice = {}; // userId -> channelId
const names = {}; // userId -> display name
const log = phoenix.storage.get("log") ?? {}; // channelId -> [{ at, user, action }]
let me = null;

phoenix.discord.me().then((u) => (me = u?.id ?? null)).catch(() => {});

function readGuild(g) {
  for (const s of g?.voice_states ?? []) if (s.channel_id) voice[s.user_id] = s.channel_id;
}
if (phoenix.gateway.ready) phoenix.on(phoenix.gateway.ready, (r) => (r?.guilds ?? []).forEach(readGuild));
if (phoenix.gateway.guildCreate) phoenix.on(phoenix.gateway.guildCreate, readGuild);

function add(channelId, entry) {
  const list = (log[channelId] ??= []);
  list.push(entry);
  if (list.length > MAX_PER_CHANNEL) list.splice(0, list.length - MAX_PER_CHANNEL);
}

let dirty = false;
if (phoenix.gateway.voiceStateUpdate) {
  phoenix.on(phoenix.gateway.voiceStateUpdate, (s) => {
    if (!s?.user_id) return;
    const before = voice[s.user_id];
    const after = s.channel_id ?? null;
    if (after) voice[s.user_id] = after;
    else delete voice[s.user_id];
    if (s.member) names[s.user_id] = s.member.nick ?? s.member.user?.global_name ?? s.member.user?.username;
    if (before === after) return;
    const at = Date.now();
    if (before) add(before, { at, user: s.user_id, action: after ? "moved out" : "left" });
    if (after) add(after, { at, user: s.user_id, action: before ? "moved in" : "joined" });
    dirty = true;
  });
}
// Save at most once per message burst rather than on every voice event.
phoenix.on(phoenix.gateway.messageCreate, () => {
  if (dirty) phoenix.storage.set("log", log);
  dirty = false;
});
phoenix.onUnload(() => dirty && phoenix.storage.set("log", log));

const ICONS = { joined: "🟢", left: "🔴", "moved in": "🔵", "moved out": "🟠" };

phoenix.commands.register({
  name: "vclog",
  description: "Shows who joined and left this voice channel (or the one you're in): /vclog [channel id]",
  execute(args, ctx) {
    const id = args.trim() || (log[ctx.channelId] ? ctx.channelId : voice[me ?? ctx.currentUserId]);
    const list = id ? log[id] : null;
    if (!list?.length) return void ctx.reply("Nothing logged for that voice channel yet");
    ctx.reply(
      `Voice log for <#${id}>\n` +
        list
          .slice(-25)
          .map((e) => `${ICONS[e.action]} <t:${Math.round(e.at / 1000)}:T> **${names[e.user] ?? `<@${e.user}>`}** ${e.action}`)
          .join("\n"),
    );
  },
});
