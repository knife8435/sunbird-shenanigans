// @description Equicord NormalizeMessageLinks for Phoenix: strips canary./ptb. from Discord links you send and receive
// @version 1.1.0
// @author alex
// @permissions gateway messages discord

// Ported from Equicord src/equicordplugins/normalizeMessageLinks (GPL-3.0-or-later). Equicord fixes
// the "Copy Message Link" host; Phoenix already copies discord.com links, so this normalizes the
// links in messages instead.

const LINK = /\bhttps?:\/\/(?:canary\.|ptb\.)(discord(?:app)?\.com)\//gi;
const normalize = (text) => text.replace(LINK, "https://$1/");

const settings = phoenix.settings.define({
  incoming: {
    type: "switch",
    title: "Also normalize received messages",
    description: "Rewrite canary/ptb links in messages from others (only in this client)",
    default: true,
  },
});

phoenix.messages.onSend((text) => {
  const out = normalize(text);
  return out !== text ? out : undefined;
});

const rewrite = {
  before(message) {
    if (settings.incoming && message && typeof message.content === "string") {
      message.content = normalize(message.content);
    }
  },
};
if (phoenix.gateway.messageCreate) phoenix.hook(phoenix.gateway.messageCreate, rewrite);
if (phoenix.gateway.messageUpdate) phoenix.hook(phoenix.gateway.messageUpdate, rewrite);

// Chat history loads through Discord's REST API rather than the gateway; rewrite it the same way.
const rewriteHistory = (m) => { const before = m?.content; rewrite.before(m); return m?.content !== before; };
phoenix.discord.onResponse({ method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" }, (res) => {
  if (res.status !== 200 || !/\/messages(\?|$)/.test(res.path)) return;
  const list = res.json();
  if (!Array.isArray(list)) return;
  let changed = false;
  for (const m of list) changed = rewriteHistory(m) || changed;
  if (changed) return { body: list };
});
