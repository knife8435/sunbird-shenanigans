// @description Equicord ToastNotifications for Phoenix: pop-up notifications for messages in DMs, groups, from friends, or in servers you pick
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/toastNotifications (GPL-3.0-or-later), shown as
// Phoenix's in-app notifications.

const settings = phoenix.settings.define({
  directMessages: { type: "switch", title: "Direct messages", default: true },
  groupMessages: { type: "switch", title: "Group messages", default: true },
  friendServerNotifications: { type: "switch", title: "Friends' messages in servers", default: false },
  guildIds: { type: "text", title: "Server IDs", description: "Notify for every message in these servers (comma separated)", default: "" },
  ignoreUsers: { type: "text", title: "Ignored user IDs", description: "Comma separated", default: "" },
  durationSeconds: { type: "number", title: "Show for (seconds)", default: 5 },
});

let me = null;
const friends = new Set();
phoenix.discord.me().then((u) => (me = u?.id ?? null)).catch(() => {});
phoenix.discord
  .get("/users/@me/relationships")
  .then((res) => {
    if (res.ok) for (const r of res.json()) if (r.type === 1) friends.add(r.id);
  })
  .catch(() => {});

const list = (s) => new Set(s.split(/[\s,]+/).filter(Boolean));

function wanted(m) {
  if (!m?.author || (me && m.author.id === me) || list(settings.ignoreUsers).has(m.author.id)) return false;
  if (m.channel_type === 1) return settings.directMessages;
  if (m.channel_type === 3) return settings.groupMessages;
  if (m.guild_id && list(settings.guildIds).has(m.guild_id)) return true;
  return settings.friendServerNotifications && friends.has(m.author.id);
}

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  if (!wanted(m)) return;
  const who = m.member?.nick ?? m.author.global_name ?? m.author.username;
  phoenix.ui.notify({
    title: who,
    body: (m.content || (m.attachments?.length ? "[attachment]" : "[sticker or embed]")).slice(0, 220),
    durationMs: Math.max(1, settings.durationSeconds) * 1000,
  });
});
