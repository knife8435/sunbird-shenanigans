// @description Equicord ReplyPingControl for Phoenix: choose whose replies to your messages ping you
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/replyPingControl (GPL-3.0-or-later). Works on incoming
// replies, in this client only: it adds or removes you from a reply's mentions before Phoenix
// decides whether to ping you.

const settings = phoenix.settings.define({
  alwaysPingOnReply: {
    type: "switch",
    title: "Always ping on replies",
    description: "Get pinged when anyone replies to you, even with their reply ping off",
    default: false,
  },
  whitelistedUsers: {
    type: "text",
    title: "Always ping from",
    description: "User IDs whose replies always ping you (comma separated)",
    default: "",
  },
  blacklistedUsers: {
    type: "text",
    title: "Never ping from",
    description: "User IDs whose replies never ping you (comma separated)",
    default: "",
  },
});

const ids = (text) => new Set(text.split(/[\s,]+/).filter(Boolean));
let me = null;
phoenix.discord.me().then((u) => (me = u)).catch(() => {});

function adjust(message) {
  if (!me || !message?.referenced_message || message.referenced_message.author?.id !== me.id) return;
  const author = message.author?.id;
  if (!author || author === me.id) return;
  const mentions = Array.isArray(message.mentions) ? message.mentions : (message.mentions = []);
  const pinged = mentions.some((u) => u.id === me.id);
  if (ids(settings.blacklistedUsers).has(author)) {
    if (pinged) message.mentions = mentions.filter((u) => u.id !== me.id);
  } else if (!pinged && (settings.alwaysPingOnReply || ids(settings.whitelistedUsers).has(author))) {
    mentions.push({ id: me.id, username: me.username, discriminator: me.discriminator ?? "0", global_name: me.global_name ?? null, avatar: me.avatar ?? null });
  }
}

phoenix.hook(phoenix.gateway.messageCreate, { before: adjust });
