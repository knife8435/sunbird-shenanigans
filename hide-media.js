// @description Equicord HideMedia for Phoenix: message menu → Hide Media hides a message's attachments and embeds, Show Media brings them back
// @version 1.0.0
// @author alex
// @permissions gateway

// Ported from Equicord src/equicordplugins/hideMedia (GPL-3.0-or-later). Equicord uses a hover
// button; on Phoenix it's in the message menu. Only this client changes, until restart.

const stored = new Map(); // id -> { attachments, embeds }
const hasMedia = (m) => (m?.attachments?.length ?? 0) + (m?.embeds?.length ?? 0) > 0;

function update(ctx, fields) {
  phoenix.enqueue(phoenix.gateway.messageUpdate, { ...ctx.message, id: ctx.messageId, channel_id: ctx.channelId, ...fields });
}

phoenix.ui.addMessageAction({
  label: "Hide Media",
  icon: "res://ic_mana_image_spoiler",
  visible: (ctx) => hasMedia(ctx.message) && !stored.has(ctx.messageId),
  onPress(ctx) {
    stored.set(ctx.messageId, { attachments: ctx.message?.attachments ?? [], embeds: ctx.message?.embeds ?? [] });
    update(ctx, { attachments: [], embeds: [] });
  },
});

phoenix.ui.addMessageAction({
  label: "Show Media",
  icon: "res://ic_mana_image_spoiler",
  visible: (ctx) => stored.has(ctx.messageId),
  onPress(ctx) {
    const media = stored.get(ctx.messageId);
    stored.delete(ctx.messageId);
    update(ctx, media);
  },
});
