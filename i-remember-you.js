// @description Equicord IRememberYou for Phoenix: keeps a local list of everyone you've talked with, so you can find them after a name change; /remembered searches it
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/iRememberYou (GPL-3.0-or-later). Remembered: everyone in
// your DMs and groups, people who mention or reply to you, and people you reply to. Kept on this
// device only, up to 3000 people.

const MAX = 3000;
const people = phoenix.storage.get("people") ?? {}; // id -> { names[], first, last, count, where[] }
let me = null;
let dirty = false;
let pending = 0;

phoenix.discord.me().then((u) => (me = u?.id ?? null)).catch(() => {});

function remember(user, where) {
  if (!user?.id || user.id === me || user.bot) return;
  const p = (people[user.id] ??= { names: [], first: Date.now(), count: 0, where: [] });
  const name = user.global_name ? `${user.global_name} (@${user.username})` : `@${user.username}`;
  if (!p.names.includes(name)) p.names.push(name);
  if (p.names.length > 5) p.names.shift();
  if (where && !p.where.includes(where)) p.where.push(where);
  p.last = Date.now();
  p.count++;
  dirty = true;
}

function prune() {
  const ids = Object.keys(people);
  if (ids.length <= MAX) return;
  ids.sort((a, b) => people[a].last - people[b].last);
  for (const id of ids.slice(0, ids.length - MAX)) delete people[id];
}

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  if (!m?.author) return;
  const where = m.guild_id ? `server ${m.guild_id}` : m.channel_type === 3 ? "group DM" : "DM";
  if (m.author.id === me) {
    if (m.referenced_message?.author) remember(m.referenced_message.author, where);
    if (!m.guild_id) for (const u of m.mentions ?? []) remember(u, where);
  } else if (!m.guild_id || (me && ((m.mentions ?? []).some((u) => u.id === me) || m.referenced_message?.author?.id === me))) {
    remember(m.author, where);
  }
  // Storage writes to disk on every set, so save every 10 changes rather than every message.
  if (dirty && ++pending >= 10) {
    prune();
    phoenix.storage.set("people", people);
    dirty = false;
    pending = 0;
  }
});
phoenix.onUnload(() => dirty && phoenix.storage.set("people", people));

phoenix.commands.register({
  name: "remembered",
  description: "Search the people you've talked with: /remembered [name or id]",
  execute(args, ctx) {
    const q = args.trim().toLowerCase();
    const hits = Object.entries(people)
      .filter(([id, p]) => !q || id === q || p.names.some((n) => n.toLowerCase().includes(q)))
      .sort((a, b) => b[1].last - a[1].last)
      .slice(0, 20);
    if (hits.length === 0) return void ctx.reply(q ? "Nobody matches that" : "Nobody remembered yet");
    ctx.reply(
      hits
        .map(([id, p]) => `<@${id}> \`${id}\` · ${p.names.join(" → ")} · ${p.count} msgs · last <t:${Math.round(p.last / 1000)}:R> · ${p.where.slice(-2).join(", ")}`)
        .join("\n"),
    );
  },
});
