// @description Equicord HideMessages for Phoenix: message menu → Hide Message removes it from your view until you restart or /unhide
// @version 1.0.0
// @author alex
// @permissions gateway

// Ported from Equicord src/equicordplugins/hideMessages (GPL-3.0-or-later). The message is deleted
// locally only (a delete event fed to Phoenix itself); nothing reaches Discord, and it's back after
// a restart, as in Equicord.

const hidden = new Map(); // id -> the message, to bring back with /unhide

phoenix.ui.addMessageAction({
  label: "Hide Message",
  icon: "res://ic_mana_image_spoiler",
  onPress(ctx) {
    if (!ctx.channelId) return;
    if (ctx.message) hidden.set(ctx.messageId, ctx.message);
    phoenix.enqueue(phoenix.gateway.messageDelete, { id: ctx.messageId, channel_id: ctx.channelId });
    phoenix.ui.toast("Message hidden until restart (/unhide brings it back)");
  },
});

phoenix.commands.register({
  name: "unhide",
  description: "Brings back the messages you hid this session",
  execute(_, ctx) {
    if (hidden.size === 0) return void ctx.reply("No hidden messages");
    for (const message of hidden.values()) phoenix.enqueue(phoenix.gateway.messageCreate, message);
    ctx.reply(`Restored ${hidden.size} message${hidden.size === 1 ? "" : "s"}`);
    hidden.clear();
  },
});
