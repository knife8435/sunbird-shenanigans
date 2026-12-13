// @description Equicord Streaks for Phoenix: a 🔥 streak next to people in your DM list when you both message each other on consecutive days
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/streaks (GPL-3.0-or-later). Equicord syncs streaks
// through its own Streaks API; this works them out on your device from your DMs (a day counts when
// you both sent at least one message), reading back through each DM's last 100 messages the first
// time it's shown.

const settings = phoenix.settings.define({
  minStreak: { type: "number", title: "Show from (days)", default: 3 },
});

const days = phoenix.storage.get("days") ?? {}; // userId -> { me: [day…], them: [day…] }
const dmOf = {}; // channelId -> userId
const dmWith = {}; // userId -> channelId
const seeded = new Set(phoenix.storage.get("seeded") ?? []);
const queue = [];
let me = null;
let busy = false;

const dayOf = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const shift = (day, n) => {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return dayOf(d.toISOString());
};

function record(userId, mine, iso) {
  const entry = (days[userId] ??= { me: [], them: [] });
  const list = mine ? entry.me : entry.them;
  const day = dayOf(iso);
  if (list.includes(day)) return false;
  list.push(day);
  list.sort();
  if (list.length > 400) list.splice(0, list.length - 400);
  return true;
}

function streak(userId) {
  const entry = days[userId];
  if (!entry) return 0;
  const both = new Set(entry.me.filter((d) => entry.them.includes(d)));
  let day = dayOf(new Date().toISOString());
  if (!both.has(day)) day = shift(day, -1); // today isn't over yet
  let n = 0;
  while (both.has(day)) {
    n++;
    day = shift(day, -1);
  }
  return n;
}

const decoration = phoenix.ui.addMemberDecoration?.({
  priority: 5,
  render: ({ userId }) => {
    if (dmWith[userId] && !seeded.has(userId)) seed(userId);
    const n = streak(userId);
    return n >= Math.max(1, settings.minStreak) ? { text: `🔥${n}`, color: n >= 100 ? 0xff9b39fe : n >= 60 ? 0xfff7409c : 0xffff8a00 } : null;
  },
});

// Reads a DM's recent history once, one DM at a time.
function seed(userId) {
  if (queue.includes(userId)) return;
  queue.push(userId);
  if (!busy) next();
}
function next() {
  const userId = queue.shift();
  if (!userId) return void (busy = false);
  busy = true;
  phoenix.discord
    .get(`/channels/${dmWith[userId]}/messages?limit=100`)
    .then((res) => {
      if (!res.ok) return;
      for (const m of res.json()) record(userId, m.author?.id === me, m.timestamp);
      seeded.add(userId);
      phoenix.storage.set("days", days);
      phoenix.storage.set("seeded", [...seeded]);
      decoration?.update?.(userId);
    })
    .catch(() => {})
    .then(next);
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
  const mine = m.author.id === me;
  const other = mine ? dmOf[m.channel_id] : m.author.id;
  if (!other) return;
  if (!mine) {
    dmOf[m.channel_id] = other;
    dmWith[other] = m.channel_id;
  }
  if (record(other, mine, m.timestamp)) {
    phoenix.storage.set("days", days);
    decoration?.update?.(other);
  }
});
