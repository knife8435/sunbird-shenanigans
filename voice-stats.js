// @description Equicord VoiceStats for Phoenix: tracks how long you've spent in voice with each person; message menu → Voice Stats shows it
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/voiceStats (GPL-3.0-or-later). Time counts while you and
// they are in the same voice channel, from when the plugin is installed. Equicord shows it in the
// profile; Phoenix shows profile tabs as a message menu entry for the author.

const voice = {}; // userId -> channelId
const totals = phoenix.storage.get("totals") ?? {}; // userId -> seconds
const together = new Map(); // userId -> since (ms)
let me = null;

function sync(now = Date.now()) {
  const mine = me && voice[me];
  let changed = false;
  for (const [user, since] of together) {
    if (!mine || voice[user] !== mine) {
      totals[user] = (totals[user] ?? 0) + Math.round((now - since) / 1000);
      together.delete(user);
      changed = true;
    }
  }
  if (mine) for (const [user, ch] of Object.entries(voice)) if (ch === mine && user !== me && !together.has(user)) together.set(user, now);
  if (changed) phoenix.storage.set("totals", totals);
}

phoenix.discord.me().then((u) => {
  me = u?.id ?? null;
  sync();
}).catch(() => {});

function readGuild(g) {
  for (const s of g?.voice_states ?? []) if (s.channel_id) voice[s.user_id] = s.channel_id;
  sync();
}
if (phoenix.gateway.ready) phoenix.on(phoenix.gateway.ready, (r) => (r?.guilds ?? []).forEach(readGuild));
if (phoenix.gateway.guildCreate) phoenix.on(phoenix.gateway.guildCreate, readGuild);
if (phoenix.gateway.voiceStateUpdate) {
  phoenix.on(phoenix.gateway.voiceStateUpdate, (s) => {
    if (!s?.user_id) return;
    if (s.channel_id) voice[s.user_id] = s.channel_id;
    else delete voice[s.user_id];
    sync();
  });
}
phoenix.onUnload(() => {
  for (const user of together.keys()) voice[user] = null;
  sync();
});

function duration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m ${seconds % 60}s`;
}

const secondsWith = (user) => (totals[user] ?? 0) + (together.has(user) ? Math.round((Date.now() - together.get(user)) / 1000) : 0);

phoenix.ui.addProfileTab({
  title: "Voice Stats",
  render(ctx) {
    if (!ctx.userId || ctx.userId === me) return [{ type: "text", text: "That's you!" }];
    const s = secondsWith(ctx.userId);
    const now = together.has(ctx.userId) ? " You're in voice together right now." : "";
    const text = s ? `You've spent ${duration(s)} in voice together.${now}` : now ? now.trim() : "No time in voice together yet.";
    return [{ type: "text", text }];
  },
});

phoenix.commands.register({
  name: "voicestats",
  description: "Your top voice companions",
  execute(_, ctx) {
    const top = Object.keys({ ...totals, ...Object.fromEntries(together) })
      .map((u) => [u, secondsWith(u)])
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    ctx.reply(top.length ? top.map(([u, s], i) => `${i + 1}. <@${u}> · ${duration(s)}`).join("\n") : "No time in voice together with anyone yet");
  },
});
