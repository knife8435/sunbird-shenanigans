// @description Equicord BetterPlusReacts for Phoenix: send +:emoji: to react to the last message, ++:emoji: to the one before, and so on
// @version 1.0.0
// @author alex
// @permissions messages discord

// Ported from Equicord src/equicordplugins/betterPlusReacts (GPL-3.0-or-later). The number of `+`
// picks the message: one is the newest, two the one before it. Custom emoji (<:name:id>) and
// unicode emoji work; a `:shortcode:` Phoenix didn't turn into an emoji is left for Phoenix.

const PATTERN = /^(\++)\s*(<a?:(\w+):(\d+)>|\p{Extended_Pictographic}(?:[️‍\u{1F3FB}-\u{1F3FF}]|\p{Extended_Pictographic})*)\s*$/u;

// The `emoji` path segment Discord's reaction endpoints take.
function emojiPath(match) {
  const [, , whole, name, id] = match;
  return id ? `${name}:${id}` : encodeURIComponent(whole);
}

async function react(channelId, depth, emoji) {
  const res = await phoenix.discord.get(`/channels/${channelId}/messages?limit=${depth}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const target = res.json()[depth - 1];
  if (!target) return phoenix.ui.toast(`There's no message ${depth} back`);
  const put = await phoenix.discord.put(`/channels/${channelId}/messages/${target.id}/reactions/${emoji}/@me`);
  if (!put.ok) phoenix.ui.toast(`Couldn't react (HTTP ${put.status})`);
}

phoenix.messages.onSend((text, ctx) => {
  const match = text.trim().match(PATTERN);
  if (!match || !ctx.channelId) return;
  const depth = Math.min(match[1].length, 50);
  react(ctx.channelId, depth, emojiPath(match)).catch((err) => {
    phoenix.log.error("react failed:", String(err));
    phoenix.ui.toast("Couldn't add the reaction");
  });
  return false;
});
