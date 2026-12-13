// @description Equicord ScheduledMessages for Phoenix: /schedule sends a message later (/scheduled lists them, /unschedule cancels)
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/scheduledMessages (GPL-3.0-or-later). Equicord uses a
// chat bar picker and a timer; Phoenix plugins have neither, so scheduling is a command and a
// message goes out with the first Discord event after its time (usually within seconds, since
// events arrive all the time while Discord is open). Messages due while Discord was closed go out
// when it's next open, unless you turn that off.
//
// /schedule in 10m Remember the thing   ·   /schedule 18:30 dinner?   ·   /schedule 2026-12-24 09:00 merry xmas

const settings = phoenix.settings.define({
  sendLate: { type: "switch", title: "Send messages that came due while Discord was closed", default: true },
});

const queue = phoenix.storage.get("queue") ?? []; // { id, channelId, content, at }
const save = () => phoenix.storage.set("queue", queue);
let sending = false;

function parseWhen(text) {
  let m = text.match(/^(?:in\s+)?((?:\d+\s*[dhms]\s*)+)\s+([\s\S]+)$/i);
  if (m && /[dhms]/i.test(m[1])) {
    let ms = 0;
    for (const [, n, unit] of m[1].matchAll(/(\d+)\s*([dhms])/gi)) ms += parseInt(n, 10) * { d: 86400000, h: 3600000, m: 60000, s: 1000 }[unit.toLowerCase()];
    return { at: Date.now() + ms, content: m[2] };
  }
  m = text.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}:\d{2})\s+([\s\S]+)$/);
  if (m) {
    const at = Date.parse(`${m[1]}T${m[2].padStart(5, "0")}:00`);
    return Number.isNaN(at) ? null : { at, content: m[3] };
  }
  m = text.match(/^(\d{1,2}):(\d{2})\s+([\s\S]+)$/);
  if (m) {
    const d = new Date();
    d.setHours(parseInt(m[1], 10), parseInt(m[2], 10), 0, 0);
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    return { at: d.getTime(), content: m[3] };
  }
  return null;
}

async function flushDue() {
  if (sending) return;
  const now = Date.now();
  const due = queue.filter((q) => q.at <= now);
  if (due.length === 0) return;
  sending = true;
  try {
    for (const q of due) {
      queue.splice(queue.indexOf(q), 1);
      save();
      const res = await phoenix.discord.post(`/channels/${q.channelId}/messages`, { content: q.content });
      if (!res.ok) phoenix.ui.notify({ title: "Scheduled message failed", body: `HTTP ${res.status}: ${q.content.slice(0, 120)}` });
    }
  } finally {
    sending = false;
  }
}

// On start, drop or keep what came due while Discord was closed.
if (!settings.sendLate) {
  const late = queue.filter((q) => q.at <= Date.now());
  for (const q of late) queue.splice(queue.indexOf(q), 1);
  if (late.length) save();
}

for (const event of ["messageCreate", "presenceUpdate", "typingStart", "messageUpdate", "ready", "readySupplemental"]) {
  if (phoenix.gateway[event]) phoenix.on(phoenix.gateway[event], () => void flushDue().catch(() => {}));
}

phoenix.commands.register({
  name: "schedule",
  description: "Send a message later: /schedule in 10m text, /schedule 18:30 text, /schedule 2026-12-24 09:00 text",
  execute(args, ctx) {
    const parsed = parseWhen(args.trim());
    if (!parsed || !ctx.channelId) return void ctx.reply("Usage: /schedule in 10m <message> (or 18:30, or 2026-12-24 09:00)");
    const id = Math.random().toString(36).slice(2, 7);
    queue.push({ id, channelId: ctx.channelId, content: parsed.content, at: parsed.at });
    save();
    ctx.reply(`Scheduled \`${id}\` for <t:${Math.round(parsed.at / 1000)}:F> (<t:${Math.round(parsed.at / 1000)}:R>)`);
  },
});

phoenix.commands.register({
  name: "scheduled",
  description: "Lists your scheduled messages",
  execute(_, ctx) {
    if (queue.length === 0) return void ctx.reply("No scheduled messages");
    ctx.reply(
      [...queue]
        .sort((a, b) => a.at - b.at)
        .map((q) => `\`${q.id}\` <t:${Math.round(q.at / 1000)}:R> in <#${q.channelId}>: ${q.content.slice(0, 80)}`)
        .join("\n"),
    );
  },
});

phoenix.commands.register({
  name: "unschedule",
  description: "Cancel a scheduled message: /unschedule <id>",
  execute(args, ctx) {
    const i = queue.findIndex((q) => q.id === args.trim());
    if (i < 0) return void ctx.reply("No scheduled message with that id (see /scheduled)");
    queue.splice(i, 1);
    save();
    ctx.reply("Cancelled");
  },
});
