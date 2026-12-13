// @description Equicord BetterSessions for Phoenix: /sessions lists your logged-in devices with exact times, names them, and flags new ones
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/plugins/betterSessions (GPL-3.0-or-later). Equicord adds this to the
// Devices settings page; here it's /sessions and /session-name. Phoenix plugins have no timers, so
// new sessions are checked when Discord starts rather than every few minutes.

const settings = phoenix.settings.define({
  checkNewSessions: {
    type: "switch",
    title: "Notify about new sessions",
    description: "On start, notify about devices that logged in since last time",
    default: true,
  },
});

const names = phoenix.storage.get("names") ?? {};

async function sessions() {
  const res = await phoenix.discord.get("/auth/sessions");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json().user_sessions ?? [];
}

const short = (s) => s.id_hash.slice(0, 8);
function line(s) {
  const c = s.client_info ?? {};
  const where = [c.os, c.platform, c.location].filter(Boolean).join(" · ");
  const name = names[s.id_hash] ? `**${names[s.id_hash]}** · ` : "";
  return `\`${short(s)}\` ${name}${where || "Unknown device"} · last used ${new Date(s.approx_last_used_time).toLocaleString()}`;
}

phoenix.commands.register({
  name: "sessions",
  description: "Lists your logged-in devices with exact times",
  execute(_, ctx) {
    sessions()
      .then((list) => ctx.reply(list.length ? list.map(line).join("\n") : "No other sessions"))
      .catch((err) => ctx.reply(`Couldn't load sessions: ${err.message ?? err}`));
  },
});

phoenix.commands.register({
  name: "session-name",
  description: "Name a session: /session-name <first characters of its id> <name>",
  execute(args, ctx) {
    const m = args.trim().match(/^(\S+)\s*([\s\S]*)$/);
    if (!m) return void ctx.reply("Usage: /session-name <id> <name>");
    sessions()
      .then((list) => {
        const s = list.find((x) => x.id_hash.startsWith(m[1]));
        if (!s) return ctx.reply(`No session starting with ${m[1]}`);
        if (m[2]) names[s.id_hash] = m[2];
        else delete names[s.id_hash];
        phoenix.storage.set("names", names);
        ctx.reply(m[2] ? `Named ${short(s)} "${m[2]}"` : `Cleared the name of ${short(s)}`);
      })
      .catch((err) => ctx.reply(`Couldn't load sessions: ${err.message ?? err}`));
  },
});

if (settings.checkNewSessions) {
  sessions()
    .then((list) => {
      const known = new Set(phoenix.storage.get("known") ?? []);
      const fresh = known.size > 0 ? list.filter((s) => !known.has(s.id_hash)) : [];
      phoenix.storage.set("known", list.map((s) => s.id_hash));
      for (const s of fresh) phoenix.ui.notify({ title: "New login on your account", body: line(s).replace(/[`*]/g, ""), durationMs: 0 });
    })
    .catch((err) => phoenix.log.warn("session check failed:", String(err)));
}
