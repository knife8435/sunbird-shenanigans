// @description Equicord CopyEmojiMarkdown for Phoenix: copy custom emojis in a message as <:name:id> markdown
// @version 1.0.0
// @author alex

// Ported from Equicord src/plugins/copyEmojiMarkdown (GPL-3.0-or-later). Equicord adds the action
// to the emoji context menu; Phoenix has none, so the message menu lists the message's custom
// emojis and reactions instead.

const EMOJI = /<(a?):(\w+):(\d+)>/g;

function emojisOf(message) {
  const found = new Map();
  for (const [markdown, animated, name, id] of (message?.content ?? "").matchAll(EMOJI)) {
    found.set(id, { markdown, label: `${animated ? "Animated " : ""}:${name}:` });
  }
  for (const reaction of message?.reactions ?? []) {
    const emoji = reaction.emoji;
    if (!emoji?.id || found.has(emoji.id)) continue;
    const name = (emoji.name ?? "emoji").replace(/~\d+$/, "");
    found.set(emoji.id, {
      markdown: `<${emoji.animated ? "a" : ""}:${name}:${emoji.id}>`,
      label: `:${name}: (reaction)`,
    });
  }
  return [...found.values()];
}

function copy(markdown) {
  phoenix.ui.copy(markdown);
  phoenix.ui.toast(`Copied ${markdown}`);
}

phoenix.ui.addMessageAction({
  label: "Copy Emoji Markdown",
  icon: "res://ic_mana_emoji_smiling_face_with_smiling_eyes",
  visible: (ctx) => emojisOf(ctx.message).length > 0,
  onPress(ctx) {
    const emojis = emojisOf(ctx.message);
    if (emojis.length === 0) return phoenix.ui.toast("No custom emojis in this message");
    if (emojis.length === 1) return copy(emojis[0].markdown);
    phoenix.ui
      .choose({ title: "Copy emoji markdown", options: [...emojis.map((e) => e.label), "Copy all"] })
      .then((index) => {
        if (index < 0) return;
        if (index === emojis.length) copy(emojis.map((e) => e.markdown).join(" "));
        else copy(emojis[index].markdown);
      });
  },
});
