// @description Equicord VoiceChatUtilities for Phoenix: disconnect, move, mute or deafen everyone in a voice channel at once (/vc-…)
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/voiceChatUtils (GPL-3.0-or-later). Equicord adds these to
// the voice channel's right-click menu; Phoenix doesn't let plugins add to it, so they're commands
// that act on the voice channel you're in (or one you name by ID). Needs the matching moderation
// permission in the server, and asks before acting.

const settings = phoenix.settings.define({
  includeSelf: { type: "switch", title: "Include yourself", default: false },
});

const voice = {}; // userId -> { channel, guild }
let me = null;
phoenix.discord.me().then((u) => (me = u?.id ?? null)).catch(() => {});

function readGuild(g) {
  for (const s of g?.voice_states ?? []) if (s.channel_id) voice[s.user_id] = { channel: s.channel_id, guild: g.id };
}
if (phoenix.gateway.ready) phoenix.on(phoenix.gateway.ready, (r) => (r?.guilds ?? []).forEach(readGuild));
if (phoenix.gateway.guildCreate) phoenix.on(phoenix.gateway.guildCreate, readGuild);
if (phoenix.gateway.voiceStateUpdate) {
  phoenix.on(phoenix.gateway.voiceStateUpdate, (s) => {
    if (!s?.user_id) return;
    if (s.channel_id && s.guild_id) voice[s.user_id] = { channel: s.channel_id, guild: s.guild_id };
    else delete voice[s.user_id];
  });
}

function members(channelId) {
  return Object.entries(voice)
    .filter(([id, v]) => v.channel === channelId && (settings.includeSelf || id !== me))
    .map(([id, v]) => ({ id, guild: v.guild }));
}

const ACTIONS = {
  "vc-disconnect-all": { verb: "Disconnect", body: () => ({ channel_id: null }) },
  "vc-mute-all": { verb: "Server mute", body: () => ({ mute: true }) },
  "vc-unmute-all": { verb: "Unmute", body: () => ({ mute: false }) },
  "vc-deafen-all": { verb: "Server deafen", body: () => ({ deaf: true }) },
  "vc-undeafen-all": { verb: "Undeafen", body: () => ({ deaf: false }) },
  "vc-move-all": { verb: "Move", body: (target) => ({ channel_id: target }), needsTarget: true },
};

async function run(name, args, ctx) {
  const action = ACTIONS[name];
  const words = args.trim().split(/\s+/).filter(Boolean);
  const target = action.needsTarget ? words.pop() : null;
  if (action.needsTarget && !/^\d{15,22}$/.test(target ?? "")) return ctx.reply(`Usage: /${name} [from channel id] <to channel id>`);
  const channelId = words[0] ?? voice[me ?? ctx.currentUserId]?.channel;
  if (!channelId) return ctx.reply("Join a voice channel first, or give its ID");
  const list = members(channelId);
  if (list.length === 0) return ctx.reply("Nobody to act on in that channel");
  const confirm = await phoenix.ui.choose({
    title: `${action.verb} ${list.length} ${list.length === 1 ? "person" : "people"}?`,
    message: `In <#${channelId}>${target ? `, to <#${target}>` : ""}.`,
    options: [action.verb, "Cancel"],
  });
  if (confirm !== 0) return;
  let done = 0;
  for (const m of list) {
    const res = await phoenix.discord.patch(`/guilds/${m.guild}/members/${m.id}`, action.body(target));
    if (res.status === 403) return ctx.reply(`Stopped: you don't have permission (${done}/${list.length} done)`);
    if (res.ok) done++;
  }
  ctx.reply(`${action.verb}: ${done}/${list.length} done`);
}

for (const [name, action] of Object.entries(ACTIONS)) {
  phoenix.commands.register({
    name,
    description: `${action.verb} everyone in your voice channel${action.needsTarget ? ": /vc-move-all <to channel id>" : ""}`,
    execute(args, ctx) {
      run(name, args, ctx).catch((err) => ctx.reply(`Failed: ${err.message ?? err}`));
    },
  });
}
