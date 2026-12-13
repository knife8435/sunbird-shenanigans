// @description Equicord AtSomeone for Phoenix: @someone in your message mentions a random person from the chat
// @version 1.0.0
// @author alex
// @permissions messages discord gateway

// Ported from Equicord src/equicordplugins/atSomeone (GPL-3.0-or-later). Equicord picks from the
// server's member list, which user accounts can't fetch; this picks from people who wrote in the
// channel recently (DMs and groups use their members).

const recent = {}; // channelId -> author ids, newest last
const MAX = 200;

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  if (!m?.channel_id || !m.author || m.author.bot) return;
  const list = (recent[m.channel_id] ??= []);
  const at = list.indexOf(m.author.id);
  if (at >= 0) list.splice(at, 1);
  list.push(m.author.id);
  if (list.length > MAX) list.shift();
});

async function candidates(channelId, me) {
  const channel = await phoenix.discord.get(`/channels/${channelId}`);
  if (channel.ok) {
    const recipients = channel.json().recipients;
    if (Array.isArray(recipients) && recipients.length) return recipients.map((u) => u.id).concat(me ?? []);
  }
  const ids = new Set(recent[channelId] ?? []);
  if (ids.size < 2) {
    const res = await phoenix.discord.get(`/channels/${channelId}/messages?limit=100`);
    if (res.ok) for (const m of res.json()) if (m.author && !m.author.bot) ids.add(m.author.id);
  }
  return [...ids];
}

phoenix.messages.onSend((text, ctx) => {
  if (!/@someone\b/.test(text) || !ctx.channelId) return;
  const channelId = ctx.channelId;
  candidates(channelId, ctx.currentUserId)
    .then((ids) => {
      if (ids.length === 0) throw new Error("nobody to pick from");
      const content = text.replace(/@someone\b/g, () => `<@${ids[Math.floor(Math.random() * ids.length)]}>`);
      return phoenix.discord.post(`/channels/${channelId}/messages`, { content });
    })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    })
    .catch((err) => {
      phoenix.ui.copy(text);
      phoenix.ui.toast(`@someone failed (${err.message ?? err}). Your message is on the clipboard.`);
    });
  return false;
});
