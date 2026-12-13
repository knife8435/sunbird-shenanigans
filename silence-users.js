// @description Equicord SilenceUsers for Phoenix: @mentions from chosen users don't ping you; their messages still show
// @version 1.0.0
// @author alex
// @permissions gateway

// Ported from Equicord src/equicordplugins/silenceUsers (GPL-3.0-or-later): like Equicord, it clears
// the mentions on their incoming messages, so Phoenix neither pings you nor counts a badge. DMs are
// untouched.

const settings = phoenix.settings.define({
  users: { type: "text", title: "Silenced user IDs", description: "Comma separated", default: "" },
});

const extra = new Set(phoenix.storage.get("silenced") ?? []);
const silenced = () => {
  const ids = new Set(settings.users.split(/[\s,]+/).filter(Boolean));
  for (const id of extra) ids.add(id);
  return ids;
};

function silence(m) {
  if (!m?.guild_id || !silenced().has(m.author?.id)) return;
  m.mention_everyone = false;
  m.mention_roles = [];
  m.mentions = [];
}

phoenix.hook(phoenix.gateway.messageCreate, { before: silence });
if (phoenix.gateway.messageUpdate) phoenix.hook(phoenix.gateway.messageUpdate, { before: silence });

phoenix.ui.addMessageAction({
  label: "Silence Pings From User",
  icon: "res://ic_mana_image_spoiler",
  visible: (ctx) => Boolean(ctx.message?.author?.id) && ctx.message.author.id !== ctx.currentUserId,
  onPress(ctx) {
    const id = ctx.message.author.id;
    if (extra.has(id)) extra.delete(id);
    else extra.add(id);
    phoenix.storage.set("silenced", [...extra]);
    phoenix.ui.toast(extra.has(id) ? "Their pings are silenced" : "Their pings are back");
  },
});
