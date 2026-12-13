// @description Equicord PreviewMessage for Phoenix: /preview shows how a message will look, only to you, before you send it
// @version 1.0.0
// @author alex
// @permissions messages

// Ported from Equicord src/plugins/previewMessage (GPL-3.0-or-later). Equicord adds a chat bar
// button that previews the text in the box; Phoenix plugins can't read the box until you send, so
// the text goes after /preview instead.

phoenix.commands.register({
  name: "preview",
  description: "Shows a message only to you, rendered as Discord would: /preview **hello**",
  execute(args, ctx) {
    if (!args.trim()) return void ctx.reply("Usage: /preview <message>");
    if (!ctx.channelId) return;
    phoenix.messages.addLocal(ctx.channelId, args, { author: "Preview" });
  },
});
