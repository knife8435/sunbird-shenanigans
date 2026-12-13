// @description Equicord IgnoreCalls for Phoenix: calls from chosen users or group DMs don't ring
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/ignoreCalls (GPL-3.0-or-later): like Equicord, you are
// taken out of the call's "ringing" list, so Phoenix doesn't ring; the call is still there to join.
// /ignore-calls in a DM or group toggles it.

const settings = phoenix.settings.define({
  ignoredUsers: { type: "text", title: "Ignored user IDs", description: "Comma separated", default: "" },
});

const ignoredChannels = new Set(phoenix.storage.get("channels") ?? []);
const dmOf = {}; // channel id -> recipient ids
let me = null;

phoenix.discord.me().then((u) => (me = u?.id ?? null)).catch(() => {});
phoenix.discord
  .get("/users/@me/channels")
  .then((res) => {
    if (res.ok) for (const c of res.json()) dmOf[c.id] = (c.recipients ?? []).map((u) => u.id);
  })
  .catch(() => {});

function ignored(channelId) {
  if (ignoredChannels.has(channelId)) return true;
  const users = new Set(settings.ignoredUsers.split(/[\s,]+/).filter(Boolean));
  const recipients = dmOf[channelId] ?? [];
  // A 1:1 DM, or a group where every member is ignored.
  return recipients.length > 0 && recipients.every((id) => users.has(id));
}

function quiet(call) {
  if (!me || !call?.channel_id || !Array.isArray(call.ringing) || !call.ringing.includes(me)) return;
  if (ignored(call.channel_id)) call.ringing = call.ringing.filter((id) => id !== me);
}

if (phoenix.gateway.callCreate) phoenix.hook(phoenix.gateway.callCreate, { before: quiet });
if (phoenix.gateway.callUpdate) phoenix.hook(phoenix.gateway.callUpdate, { before: quiet });

phoenix.commands.register({
  name: "ignore-calls",
  description: "Toggle ignoring calls in this DM or group",
  execute(_, ctx) {
    const id = ctx.channelId;
    if (!id) return;
    if (ignoredChannels.has(id)) ignoredChannels.delete(id);
    else ignoredChannels.add(id);
    phoenix.storage.set("channels", [...ignoredChannels]);
    ctx.reply(ignoredChannels.has(id) ? "Calls here won't ring anymore." : "Calls here ring again.");
  },
});
