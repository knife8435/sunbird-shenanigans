// @description Equicord SplitLargeMessages for Phoenix: splits messages over Discord's length limit into several messages
// @version 1.0.0
// @author alex
// @permissions messages discord

// Ported from Equicord src/equicordplugins/splitLargeMessages (GPL-3.0-or-later).
// Differences: Phoenix plugins have no timers, so parts are sent one after another as each send
// finishes rather than on a fixed delay. Slowmode channels are refused (Phoenix exposes no
// permission check to know whether you bypass it), and when Discord rate-limits a part, the parts
// not yet sent are copied to the clipboard.

const settings = phoenix.settings.define({
  splitMode: {
    type: "select",
    title: "Split at",
    description: "Preferred boundary when splitting a message",
    options: [
      { value: "newlines", label: "Newlines" },
      { value: "spaces", label: "Spaces" },
      { value: "characters", label: "Strict character limit" },
    ],
    default: "newlines",
  },
  maxParts: {
    type: "number",
    title: "Most parts per message",
    description: "Refuse to split into more parts than this (Discord allows about 5 messages per 5 seconds)",
    default: 5,
  },
});

const MESSAGE_LIMIT = 2000;
const NITRO_MESSAGE_LIMIT = 4000;

function findSplitIndex(content, limit, mode) {
  if (mode === "characters") return limit;
  const boundary = mode === "newlines" ? "\n" : " ";
  const preferred = content.lastIndexOf(boundary, limit - 1);
  if (preferred > 0) return preferred + boundary.length;
  if (mode === "newlines") {
    const space = content.lastIndexOf(" ", limit - 1);
    if (space > 0) return space + 1;
  }
  return limit;
}

// Each chunk is at most `limit` UTF-16 code units, matching Discord's limit.
function splitMessage(content, limit, mode) {
  if (limit < 1) return [];
  const chunks = [];
  let remaining = content;
  while (remaining.length > limit) {
    const index = findSplitIndex(remaining, limit, mode);
    chunks.push(remaining.slice(0, index));
    remaining = remaining.slice(index);
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

let limit = MESSAGE_LIMIT;
phoenix.discord
  .me()
  .then((me) => {
    if (me && me.premium_type === 2) limit = NITRO_MESSAGE_LIMIT;
  })
  .catch(() => {});

const channelCache = {};
async function slowmode(channelId) {
  if (channelId in channelCache) return channelCache[channelId];
  const res = await phoenix.discord.get(`/channels/${channelId}`);
  const value = res.ok ? res.json().rate_limit_per_user || 0 : 0;
  channelCache[channelId] = value;
  return value;
}

async function sendChunks(channelId, chunks) {
  let sent = 0;
  for (const chunk of chunks) {
    const res = await phoenix.discord.post(`/channels/${channelId}/messages`, { content: chunk });
    if (!res.ok) {
      phoenix.log.warn(`part ${sent + 1}/${chunks.length} failed with HTTP ${res.status}`);
      break;
    }
    sent++;
  }
  return sent;
}

phoenix.messages.onSend((text, ctx) => {
  if (text.length <= limit || !ctx.channelId) return;
  const chunks = splitMessage(text, limit, settings.splitMode);
  const maxParts = Math.max(2, Math.round(settings.maxParts) || 5);
  if (chunks.length > maxParts) {
    phoenix.ui.toast(`Message would need ${chunks.length} parts (limit ${maxParts}); not sent`);
    phoenix.ui.copy(text);
    return false;
  }
  const channelId = ctx.channelId;
  slowmode(channelId)
    .then((seconds) => {
      if (seconds > 0) {
        phoenix.ui.toast("Cannot split this message because of the channel's slowmode. Copied it to the clipboard.");
        phoenix.ui.copy(text);
        return;
      }
      return sendChunks(channelId, chunks).then((sent) => {
        if (sent !== chunks.length) {
          phoenix.ui.copy(chunks.slice(sent).join(""));
          phoenix.ui.toast(`Only ${sent}/${chunks.length} parts were sent. Unsent parts copied to the clipboard.`);
        }
      });
    })
    .catch((err) => {
      phoenix.log.error("split send failed:", String(err));
      phoenix.ui.copy(text);
      phoenix.ui.toast("Sending the split message failed. Copied it to the clipboard.");
    });
  return false;
});
