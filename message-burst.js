// @description Equicord MessageBurst for Phoenix: merges messages you send within a few seconds into your previous message
// @version 1.0.0
// @author alex
// @permissions messages discord gateway

// Ported from Equicord src/equicordplugins/messageBurst (GPL-3.0-or-later). When your last message
// in a channel is yours, recent, and nobody wrote after it, a new message is appended to it by an
// edit instead of being sent. Phoenix doesn't tell plugins whether you are replying, so a reply
// sent within the time window is merged too; Equicord skips those.

const settings = phoenix.settings.define({
  timePeriod: { type: "number", title: "Burst window (seconds)", default: 3 },
  shouldMergeWithAttachment: {
    type: "switch",
    title: "Merge into messages with attachments",
    default: false,
  },
  useSpace: {
    type: "switch",
    title: "Join with a space",
    description: "Off joins with a new line",
    default: false,
  },
});

// The newest message seen in each channel.
const latest = {};
let me = null;
phoenix.discord.me().then((u) => (me = u?.id ?? null)).catch(() => {});

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  if (m?.channel_id) latest[m.channel_id] = m;
});
if (phoenix.gateway.messageDelete) {
  phoenix.on(phoenix.gateway.messageDelete, (d) => {
    if (latest[d?.channel_id]?.id === d?.id) delete latest[d.channel_id];
  });
}

function mergeTarget(channelId, userId) {
  const last = latest[channelId];
  if (!last || !userId || last.author?.id !== userId) return null;
  if (last.type !== 0 && last.type !== 19) return null;
  if ((last.attachments ?? []).length > 0 && !settings.shouldMergeWithAttachment) return null;
  const age = Date.now() - new Date(last.edited_timestamp ?? last.timestamp).getTime();
  return age <= Math.max(0, settings.timePeriod) * 1000 ? last : null;
}

phoenix.messages.onSend((text, ctx) => {
  if (!ctx.channelId || !text.trim() || text.startsWith("/")) return;
  const target = mergeTarget(ctx.channelId, ctx.currentUserId ?? me);
  if (!target) return;
  const content = target.content + (settings.useSpace ? " " : "\n") + text;
  if (content.length > 2000) return;
  // Count the edit as activity so a quick third message merges too.
  latest[ctx.channelId] = { ...target, content, edited_timestamp: new Date().toISOString() };
  phoenix.discord
    .patch(`/channels/${ctx.channelId}/messages/${target.id}`, { content })
    .then((res) => {
      if (res.ok) return;
      phoenix.ui.copy(text);
      phoenix.ui.toast(`Couldn't merge the message (HTTP ${res.status}). It's on the clipboard.`);
    })
    .catch(() => {
      phoenix.ui.copy(text);
      phoenix.ui.toast("Couldn't merge the message. It's on the clipboard.");
    });
  return false;
});
