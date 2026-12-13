// @description Equicord MessageLinkEmbeds for Phoenix: shows a preview of linked Discord messages under the message that links them
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/plugins/messageLinkEmbeds (GPL-3.0-or-later). Equicord draws the
// preview as a message accessory, which Phoenix's current build doesn't allow, so the preview is
// added to the message as an embed, in this client only. New messages get it automatically; for
// older ones use message menu → Preview Linked Message.

const LINK = /https?:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/channels\/(\d+|@me)\/(\d+)\/(\d+)/g;
const MAX_PER_MINUTE = 20;

const settings = phoenix.settings.define({
  automatic: { type: "switch", title: "Preview new messages automatically", default: true },
  maxPreviews: { type: "number", title: "Most previews per message", default: 2 },
});

const cache = new Map(); // messageId -> linked message or null
let recent = [];

function links(content) {
  return [...(content ?? "").matchAll(LINK)].map((m) => ({ guild: m[1], channel: m[2], id: m[3] }));
}

async function fetchMessage(link) {
  if (cache.has(link.id)) return cache.get(link.id);
  const now = Date.now();
  recent = recent.filter((t) => now - t < 60_000);
  if (recent.length >= MAX_PER_MINUTE) throw new Error("too many previews this minute");
  recent.push(now);
  const res = await phoenix.discord.get(`/channels/${link.channel}/messages?around=${link.id}&limit=1`);
  const found = res.ok ? res.json().find((m) => m.id === link.id) ?? null : null;
  cache.set(link.id, found);
  return found;
}

function embedFor(linked, link) {
  const author = linked.author ?? {};
  const avatar = author.avatar ? `https://cdn.discordapp.com/avatars/${author.id}/${author.avatar}.png?size=64` : undefined;
  const image = (linked.attachments ?? []).find((a) => (a.content_type ?? "").startsWith("image/"));
  const text = linked.content || (linked.embeds?.[0]?.description ?? "") || (linked.attachments?.length ? `[${linked.attachments.length} attachment(s)]` : "");
  return {
    type: "rich",
    author: { name: author.global_name ?? author.username ?? "Unknown", icon_url: avatar },
    description: text.length > 1000 ? text.slice(0, 999) + "…" : text,
    timestamp: linked.timestamp,
    color: 0x5865f2,
    footer: { text: link.guild === "@me" ? "Linked message · DM" : "Linked message" },
    ...(image ? { image: { url: image.url, width: image.width, height: image.height } } : {}),
  };
}

async function preview(message) {
  const found = links(message.content).slice(0, Math.max(1, settings.maxPreviews));
  const embeds = [];
  for (const link of found) {
    const linked = await fetchMessage(link);
    if (linked) embeds.push(embedFor(linked, link));
  }
  if (embeds.length === 0) return false;
  phoenix.enqueue(phoenix.gateway.messageUpdate, { ...message, embeds: [...(message.embeds ?? []), ...embeds] });
  return true;
}

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  if (!settings.automatic || !m?.content || links(m.content).length === 0) return;
  preview(m).catch((err) => phoenix.log.warn("link preview:", String(err)));
});

phoenix.ui.addMessageAction({
  label: "Preview Linked Message",
  icon: "res://ic_mana_chat_eye",
  visible: (ctx) => links(ctx.message?.content).length > 0,
  onPress(ctx) {
    preview({ ...ctx.message, id: ctx.messageId, channel_id: ctx.channelId })
      .then((ok) => ok || phoenix.ui.toast("Couldn't load the linked message (no access, or it was deleted)"))
      .catch((err) => phoenix.ui.toast(`Couldn't preview: ${err.message ?? err}`));
  },
});
