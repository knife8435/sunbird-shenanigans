// @description Equicord MessageNotifier for Phoenix: notifies you when chosen users send a message anywhere you can see
// @version 1.0.0
// @author alex
// @permissions gateway

// Ported from Equicord src/equicordplugins/messageNotifier (GPL-3.0-or-later). Message menu →
// Notify On Their Messages adds or removes the author.

const settings = phoenix.settings.define({
  users: { type: "text", title: "User IDs", description: "Comma separated", default: "" },
});

const extra = new Set(phoenix.storage.get("users") ?? []);
const watched = () => {
  const ids = new Set(settings.users.split(/[\s,]+/).filter(Boolean));
  for (const id of extra) ids.add(id);
  return ids;
};

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  if (!m?.author || !watched().has(m.author.id)) return;
  const who = m.member?.nick ?? m.author.global_name ?? m.author.username;
  const body = m.content || (m.attachments?.length ? `[${m.attachments.length} attachment(s)]` : "[no text]");
  phoenix.ui.notify({ title: `${who} sent a message`, body: body.slice(0, 200) });
});

phoenix.ui.addMessageAction({
  label: "Notify On Their Messages",
  icon: "res://ic_mana_puzzle_piece_plus",
  visible: (ctx) => Boolean(ctx.message?.author?.id) && ctx.message.author.id !== ctx.currentUserId,
  onPress(ctx) {
    const id = ctx.message.author.id;
    if (extra.has(id)) extra.delete(id);
    else extra.add(id);
    phoenix.storage.set("users", [...extra]);
    phoenix.ui.toast(extra.has(id) ? "You'll be notified of their messages" : "No more notifications for them");
  },
});
