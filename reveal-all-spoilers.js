// @description Equicord RevealAllSpoilers for Phoenix: shows spoilered text and media without clicking
// @version 1.1.0
// @author alex
// @permissions gateway discord

// Inspired by Equicord src/plugins/revealAllSpoilers (GPL-3.0-or-later). Equicord reveals every
// spoiler on Ctrl+click; Phoenix has no spoiler click hook, so this unwraps spoilers as messages
// arrive (only in this client; what others see is unchanged). Turn it off to see spoilers again
// in newly loaded messages.

const settings = phoenix.settings.define({
  text: { type: "switch", title: "Reveal text spoilers", description: "Remove ||spoiler|| markers", default: true },
  media: {
    type: "switch",
    title: "Reveal media spoilers",
    description: "Unblur attachments and embeds marked as spoilers",
    default: false,
  },
});

const ATTACHMENT_SPOILER_FLAG = 1 << 3; // IS_SPOILER
const unspoilerText = (content) => content.replace(/\|\|([\s\S]+?)\|\|/g, "$1");

function reveal(message) {
  if (!message) return;
  if (settings.text && typeof message.content === "string" && message.content.includes("||")) {
    message.content = unspoilerText(message.content);
  }
  if (settings.media && Array.isArray(message.attachments)) {
    for (const attachment of message.attachments) {
      if (typeof attachment.filename === "string" && attachment.filename.startsWith("SPOILER_")) {
        attachment.filename = attachment.filename.slice("SPOILER_".length);
      }
      if (typeof attachment.flags === "number") attachment.flags &= ~ATTACHMENT_SPOILER_FLAG;
    }
  }
  if (message.referenced_message) reveal(message.referenced_message);
}

const hooks = { before: reveal };
if (phoenix.gateway.messageCreate) phoenix.hook(phoenix.gateway.messageCreate, hooks);
if (phoenix.gateway.messageUpdate) phoenix.hook(phoenix.gateway.messageUpdate, hooks);

// Chat history loads through Discord's REST API rather than the gateway; rewrite it the same way.
const rewriteHistory = (m) => { const before = JSON.stringify(m); reveal(m); return JSON.stringify(m) !== before; };
phoenix.discord.onResponse({ method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" }, (res) => {
  if (res.status !== 200 || !/\/messages(\?|$)/.test(res.path)) return;
  const list = res.json();
  if (!Array.isArray(list)) return;
  let changed = false;
  for (const m of list) changed = rewriteHistory(m) || changed;
  if (changed) return { body: list };
});
