// @description Equicord StickerBlocker for Phoenix: message menu → Block Sticker stops a sticker from showing
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/stickerBlocker (GPL-3.0-or-later). Blocked stickers are
// left out of new messages and loaded history, in this client only. /unblock-stickers clears the list.

const blocked = new Set(phoenix.storage.get("blocked") ?? []);
const save = () => phoenix.storage.set("blocked", [...blocked]);

function strip(m) {
  if (!Array.isArray(m?.sticker_items) || blocked.size === 0) return false;
  const kept = m.sticker_items.filter((s) => !blocked.has(s.id));
  if (kept.length === m.sticker_items.length) return false;
  m.sticker_items = kept;
  if (Array.isArray(m.stickers)) m.stickers = m.stickers.filter((s) => !blocked.has(s.id));
  return true;
}

phoenix.hook(phoenix.gateway.messageCreate, { before: (m) => void strip(m) });
if (phoenix.gateway.messageUpdate) phoenix.hook(phoenix.gateway.messageUpdate, { before: (m) => void strip(m) });

phoenix.discord.onResponse({ method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" }, (res) => {
  if (res.status !== 200 || !/\/messages(\?|$)/.test(res.path) || blocked.size === 0) return;
  const list = res.json();
  if (!Array.isArray(list)) return;
  let changed = false;
  for (const m of list) changed = strip(m) || changed;
  if (changed) return { body: list };
});

phoenix.ui.addMessageAction({
  label: "Block Sticker",
  icon: "res://ic_mana_image_spoiler",
  visible: (ctx) => (ctx.message?.sticker_items ?? []).length > 0,
  onPress(ctx) {
    const stickers = ctx.message.sticker_items;
    for (const s of stickers) blocked.add(s.id);
    save();
    phoenix.enqueue(phoenix.gateway.messageUpdate, { ...ctx.message, sticker_items: [], stickers: [] });
    phoenix.ui.toast(`Blocked ${stickers.map((s) => s.name).join(", ")}`);
  },
});

phoenix.commands.register({
  name: "unblock-stickers",
  description: "Unblocks every sticker you blocked",
  execute(_, ctx) {
    const n = blocked.size;
    blocked.clear();
    save();
    ctx.reply(`Unblocked ${n} sticker${n === 1 ? "" : "s"}. Restart Discord to see them in older messages.`);
  },
});
