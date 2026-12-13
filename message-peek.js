// @description Equicord MessagePeek for Phoenix: shows when your last DM with someone was (or a preview of it) next to them in the DM list
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/messagePeek (GPL-3.0-or-later). Equicord shows the last
// message under each DM; Phoenix decorates the name, which also shows in server member lists, so
// the default shows only the time. The text preview is opt-in.

const settings = phoenix.settings.define({
  mode: {
    type: "select",
    title: "Show",
    options: [
      { value: "time", label: "Time of the last message" },
      { value: "text", label: "Preview of the last message" },
    ],
    default: "time",
  },
  length: { type: "number", title: "Preview length", default: 24 },
});

const last = {}; // userId -> { at, text, mine }
const dmOf = {}; // channelId -> userId
const dmWith = {}; // userId -> channelId
const asked = new Set();
let me = null;

function when(at) {
  const d = new Date(at);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

const decoration = phoenix.ui.addMemberDecoration?.({
  priority: 1,
  render: ({ userId }) => {
    const l = last[userId];
    if (!l) {
      if (dmWith[userId] && !asked.has(userId)) fetchLast(userId);
      return null;
    }
    if (settings.mode === "text") {
      const n = Math.max(4, settings.length);
      const text = (l.mine ? "You: " : "") + (l.text || "[attachment]").replace(/\s+/g, " ");
      return { text: `· ${text.length > n ? text.slice(0, n - 1) + "…" : text}`, color: 0xff949ba4 };
    }
    return { text: `· ${when(l.at)}`, color: 0xff949ba4 };
  },
});

function remember(userId, m) {
  last[userId] = { at: m.timestamp, text: m.content ?? "", mine: m.author?.id === me };
  decoration?.update?.(userId);
}

function fetchLast(userId) {
  asked.add(userId);
  phoenix.discord
    .get(`/channels/${dmWith[userId]}/messages?limit=1`)
    .then((res) => {
      const m = res.ok ? res.json()[0] : null;
      if (m && !last[userId]) remember(userId, m);
    })
    .catch(() => {});
}

phoenix.discord.me().then((u) => (me = u?.id ?? null)).catch(() => {});
phoenix.discord
  .get("/users/@me/channels")
  .then((res) => {
    if (!res.ok) return;
    for (const c of res.json()) {
      const other = c.type === 1 ? c.recipients?.[0]?.id : null;
      if (other) {
        dmOf[c.id] = other;
        dmWith[other] = c.id;
      }
    }
  })
  .catch(() => {});

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  if (m?.channel_type !== 1 || !m.author) return;
  const other = m.author.id === me ? dmOf[m.channel_id] : m.author.id;
  if (other) remember(other, m);
});
