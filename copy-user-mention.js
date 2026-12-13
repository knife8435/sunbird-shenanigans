// @description Equicord CopyUserMention for Phoenix: copy a message author's mention (<@id>) from the message menu
// @version 1.0.0
// @author alex

// Ported from Equicord src/equicordplugins/copyUserMention (GPL-3.0-or-later). Phoenix has no user
// context menu hook, so the action sits in the message menu and copies the message author.

phoenix.ui.addMessageAction({
  label: "Copy User Mention",
  icon: "message.actions.copy_id",
  visible: (ctx) => Boolean(ctx.message?.author?.id),
  onPress(ctx) {
    const id = ctx.message?.author?.id;
    if (!id) return phoenix.ui.toast("Author unknown for this message");
    phoenix.ui.copy(`<@${id}>`);
    phoenix.ui.toast("Copied user mention");
  },
});
