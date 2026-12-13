// @description Equicord PingNotifications for Phoenix: in-app notifications for pings and DMs with readable mentions
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/pingNotifications (GPL-3.0-or-later). Raw <@id>, <#id>
// and <@&id> become names, and custom emoji become :name:. Shown as Phoenix's in-app notifications.

const settings = phoenix.settings.define({
  dms: { type: "switch", title: "Direct messages", default: true },
  groups: { type: "switch", title: "Group DMs", default: true },
  mentions: { type: "switch", title: "Mentions of you", default: true },
  everyone: { type: "switch", title: "@everyone and @here", default: false },
});

let me = null;
phoenix.discord.me().then((u) => (me = u?.id ?? me)).catch(() => {});
if (phoenix.gateway.ready) phoenix.on(phoenix.gateway.ready, (r) => (me = r?.user?.id ?? me));

function readable(m) {
  const names = {};
  for (const u of m.mentions ?? []) names[u.id] = u.member?.nick ?? u.global_name ?? u.username;
  return (m.content ?? "")
    .replace(/<@!?(\d+)>/g, (_, id) => `@${names[id] ?? "user"}`)
    .replace(/<#(\d+)>/g, "#channel")
    .replace(/<@&(\d+)>/g, "@role")
    .replace(/<a?:(\w+):\d+>/g, ":$1:")
    .replace(/<t:(\d+)(?::\w)?>/g, (_, t) => new Date(t * 1000).toLocaleString());
}

function reason(m) {
  if (!m?.author || (me && m.author.id === me)) return null;
  if (m.channel_type === 1) return settings.dms ? "DM" : null;
  if (m.channel_type === 3) return settings.groups ? "Group" : null;
  if (settings.mentions && me && (m.mentions ?? []).some((u) => u.id === me)) return "Mention";
  if (settings.everyone && m.mention_everyone) return "@everyone";
  return null;
}

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  const why = reason(m);
  if (!why) return;
  const who = m.member?.nick ?? m.author.global_name ?? m.author.username;
  phoenix.ui.notify({
    title: `${who} · ${why}`,
    body: (readable(m) || (m.attachments?.length ? "[attachment]" : "")).slice(0, 220),
    accent: why === "DM" || why === "Group" ? 0xff5865f2 : 0xfffaa61a,
  });
});
