// @description Equicord Husk for Phoenix: message menu → Husk reacts with the husk emoji (or one you pick)
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/equicordplugins/husk (GPL-3.0-or-later). Equicord's default is the husk
// emoji from the Vencord server; reacting with an emoji from another server needs Nitro.

const settings = phoenix.settings.define({
  emojiName: { type: "text", title: "Emoji name", default: "husk" },
  emojiID: { type: "text", title: "Emoji ID", description: "Leave empty to react with a unicode emoji typed as the name", default: "1026532993923293184" },
});

phoenix.ui.addMessageAction({
  label: "Husk",
  icon: "res://ic_mana_emoji_smiling_face_with_smiling_eyes",
  onPress(ctx) {
    const id = settings.emojiID.trim();
    const emoji = id ? `${settings.emojiName.trim() || "husk"}:${id}` : encodeURIComponent(settings.emojiName.trim());
    phoenix.discord
      .put(`/channels/${ctx.channelId}/messages/${ctx.messageId}/reactions/${emoji}/@me`)
      .then((res) => {
        if (!res.ok) phoenix.ui.toast(res.status === 403 ? "Can't use that emoji here" : `Couldn't react (HTTP ${res.status})`);
      })
      .catch((err) => phoenix.ui.toast(`Couldn't react: ${err}`));
  },
});
