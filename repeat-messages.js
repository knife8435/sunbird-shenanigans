// @description Equicord RepeatMessages for Phoenix: message menu → Repeat sends the same message again (or as a reply)
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/equicordplugins/repeatMessages (GPL-3.0-or-later). Equicord replies when
// Shift is held; Phoenix menus have no modifier keys, so "Repeat as reply" is its own entry.

async function repeat(ctx, asReply) {
  const content = ctx.message?.content;
  if (!content || !ctx.channelId) return phoenix.ui.toast("Only text messages can be repeated");
  const body = { content };
  if (asReply) body.message_reference = { message_id: ctx.messageId, channel_id: ctx.channelId };
  const res = await phoenix.discord.post(`/channels/${ctx.channelId}/messages`, body);
  if (!res.ok) phoenix.ui.toast(`Couldn't repeat the message (HTTP ${res.status})`);
}

const run = (asReply) => (ctx) => repeat(ctx, asReply).catch((err) => phoenix.ui.toast(`Couldn't repeat: ${err}`));

phoenix.ui.addMessageAction({
  label: "Repeat",
  icon: "message.actions.reply",
  visible: (ctx) => Boolean(ctx.message?.content),
  children: [
    { label: "Repeat", onPress: run(false) },
    { label: "Repeat as reply", onPress: run(true) },
  ],
  onPress: run(false),
});
