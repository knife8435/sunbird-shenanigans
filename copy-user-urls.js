// @description Equicord CopyUserURLs for Phoenix: copy a message author's profile URL from the message menu
// @version 1.0.0
// @author alex

// Ported from Equicord src/plugins/copyUserURLs (GPL-3.0-or-later). Phoenix has no user context
// menu hook, so the action sits in the message menu and copies the message author.

phoenix.ui.addMessageAction({
  label: "Copy User URL",
  icon: "res://ic_mana_id",
  visible: (ctx) => Boolean(ctx.message?.author?.id),
  onPress(ctx) {
    const id = ctx.message?.author?.id;
    if (!id) return phoenix.ui.toast("Author unknown for this message");
    phoenix.ui.copy(`<https://discord.com/users/${id}>`);
    phoenix.ui.toast("Copied user URL");
  },
});
