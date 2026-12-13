// @description Equicord BypassStatus for Phoenix: still get notified by chosen users, channels or servers while on Do Not Disturb
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/bypassStatus (GPL-3.0-or-later). Phoenix silences its
// notifications on Do Not Disturb; this shows an in-app notification for the sources you choose.
// Message menu → Bypass Do Not Disturb adds a message's author.

const settings = phoenix.settings.define({
  users: { type: "text", title: "User IDs", description: "Comma separated", default: "" },
  channels: { type: "text", title: "Channel IDs", description: "Comma separated", default: "" },
  guilds: { type: "text", title: "Server IDs", description: "Comma separated", default: "" },
  onlyDnd: { type: "switch", title: "Only on Do Not Disturb", default: true },
});

let me = null;
phoenix.discord.me().then((u) => (me = u?.id ?? me)).catch(() => {});
let status = "online";
if (phoenix.gateway.ready) {
  phoenix.on(phoenix.gateway.ready, (r) => {
    me = r?.user?.id ?? me;
    const all = (r?.sessions ?? []).find((s) => s.session_id === "all") ?? r?.sessions?.[0];
    if (all?.status) status = all.status;
  });
}
if (phoenix.gateway.sessionsReplace) {
  phoenix.on(phoenix.gateway.sessionsReplace, (sessions) => {
    const all = (sessions ?? []).find((s) => s.session_id === "all") ?? sessions?.[0];
    if (all?.status) status = all.status;
  });
}

const extra = new Set(phoenix.storage.get("users") ?? []);
const list = (s) => new Set(s.split(/[\s,]+/).filter(Boolean));

function bypassed(m) {
  if (!m?.author || (me && m.author.id === me)) return false;
  if (settings.onlyDnd && status !== "dnd") return false;
  const users = list(settings.users);
  return users.has(m.author.id) || extra.has(m.author.id) || list(settings.channels).has(m.channel_id) || (m.guild_id && list(settings.guilds).has(m.guild_id));
}

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  if (!bypassed(m)) return;
  const who = m.member?.nick ?? m.author.global_name ?? m.author.username;
  phoenix.ui.notify({ title: who, body: (m.content || "[attachment]").slice(0, 220), accent: 0xffed4245 });
});

phoenix.ui.addMessageAction({
  label: "Bypass Do Not Disturb",
  icon: "res://ic_mana_puzzle_piece_plus",
  visible: (ctx) => Boolean(ctx.message?.author?.id) && ctx.message.author.id !== ctx.currentUserId,
  onPress(ctx) {
    const id = ctx.message.author.id;
    if (extra.has(id)) extra.delete(id);
    else extra.add(id);
    phoenix.storage.set("users", [...extra]);
    phoenix.ui.toast(extra.has(id) ? "They'll reach you on Do Not Disturb" : "Removed from Do Not Disturb bypass");
  },
});
