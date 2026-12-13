// @description Equicord UnsuppressEmbeds for Phoenix: message menu → Unsuppress Embeds brings back a message's removed link previews
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/equicordplugins/unsuppressEmbeds (GPL-3.0-or-later). Works on your own
// messages, or anyone's where you can manage messages.

const SUPPRESS_EMBEDS = 1 << 2;

phoenix.ui.addMessageAction({
  label: "Unsuppress Embeds",
  icon: "res://ic_mana_image_spoiler",
  visible: (ctx) => Boolean((ctx.message?.flags ?? 0) & SUPPRESS_EMBEDS),
  onPress(ctx) {
    const flags = (ctx.message?.flags ?? 0) & ~SUPPRESS_EMBEDS;
    phoenix.discord
      .patch(`/channels/${ctx.channelId}/messages/${ctx.messageId}`, { flags })
      .then((res) => {
        if (!res.ok) phoenix.ui.toast(res.status === 403 ? "You can't edit this message's embeds" : `HTTP ${res.status}`);
      })
      .catch((err) => phoenix.ui.toast(`Couldn't unsuppress: ${err}`));
  },
});
