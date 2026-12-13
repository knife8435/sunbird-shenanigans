// @description Equicord ClientSideBlock for Phoenix: locally hides messages, replies, typing and reactions from users you choose
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/clientSideBlock (GPL-3.0-or-later). Nothing is sent to
// Discord: their content is just left out of what Phoenix shows you. Message menu → Client-Side
// Block adds a message's author. Equicord also hides them from member lists, which Phoenix doesn't
// let plugins do.

const settings = phoenix.settings.define({
  usersToBlock: {
    type: "text",
    title: "Blocked user IDs",
    description: "Comma separated",
    default: "",
  },
  hideReplies: { type: "switch", title: "Hide replies to them", default: true },
  hideTyping: { type: "switch", title: "Hide their typing", default: true },
  hideReactions: { type: "switch", title: "Hide their new reactions", default: true },
});

const extra = new Set(phoenix.storage.get("blocked") ?? []);
const blocked = () => {
  const ids = new Set(settings.usersToBlock.split(/[\s,]+/).filter(Boolean));
  for (const id of extra) ids.add(id);
  return ids;
};

function hidden(m, ids = blocked()) {
  if (!m) return false;
  if (ids.has(m.author?.id)) return true;
  return settings.hideReplies && ids.has(m.referenced_message?.author?.id);
}

const drop = (test) => ({ before: (p) => (test(p) ? false : undefined) });
phoenix.hook(phoenix.gateway.messageCreate, drop((m) => hidden(m)));
if (phoenix.gateway.messageUpdate) phoenix.hook(phoenix.gateway.messageUpdate, drop((m) => hidden(m)));
if (phoenix.gateway.typingStart) phoenix.hook(phoenix.gateway.typingStart, drop((t) => settings.hideTyping && blocked().has(t?.user_id)));
if (phoenix.gateway.messageReactionAdd)
  phoenix.hook(phoenix.gateway.messageReactionAdd, drop((r) => settings.hideReactions && blocked().has(r?.user_id)));

phoenix.discord.onResponse({ method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" }, (res) => {
  if (res.status !== 200 || !/\/messages(\?|$)/.test(res.path)) return;
  const list = res.json();
  if (!Array.isArray(list)) return;
  const ids = blocked();
  const kept = list.filter((m) => !hidden(m, ids));
  if (kept.length !== list.length) return { body: kept };
});

phoenix.ui.addMessageAction({
  label: "Client-Side Block",
  icon: "message.actions.delete",
  danger: true,
  visible: (ctx) => Boolean(ctx.message?.author?.id) && ctx.message.author.id !== ctx.currentUserId,
  onPress(ctx) {
    const id = ctx.message.author.id;
    extra.add(id);
    phoenix.storage.set("blocked", [...extra]);
    phoenix.enqueue(phoenix.gateway.messageDelete, { id: ctx.messageId, channel_id: ctx.channelId });
    phoenix.ui.toast(`Hiding ${ctx.message.author.global_name ?? ctx.message.author.username} from now on (/unblock-local to undo)`);
  },
});

phoenix.commands.register({
  name: "unblock-local",
  description: "Stop client-side blocking someone: /unblock-local <user id>, or 'all'",
  execute(args, ctx) {
    const id = args.trim();
    if (id === "all") extra.clear();
    else if (!extra.delete(id)) return void ctx.reply("Not blocked through the message menu (check the plugin settings)");
    phoenix.storage.set("blocked", [...extra]);
    ctx.reply("Unblocked. Restart Discord to see their earlier messages.");
  },
});
