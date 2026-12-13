// @description Equicord SendTimestamps for Phoenix: `13:00` or `1:00 PM` in backticks becomes a Discord timestamp, plus /timestamp
// @version 1.0.0
// @author alex
// @permissions messages

// Ported from Equicord src/plugins/sendTimestamps (GPL-3.0-or-later). Equicord's date picker is a
// chat bar modal; Phoenix plugins have no modals, so /timestamp takes the date as text instead.

const settings = phoenix.settings.define({
  replaceMessageContents: {
    type: "switch",
    title: "Replace times in messages",
    description: "`13:00` or `1:00 PM` (in backticks) becomes a timestamp showing that time for everyone",
    default: true,
  },
});

const FORMATS = ["R", "t", "T", "d", "D", "f", "F", "s", "S"];

// A clock time today (or tomorrow when it has passed) as a <t:…:t> timestamp.
function parseTime(raw) {
  const m = raw.slice(1, -1).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!m) return raw;
  let hours = parseInt(m[1], 10);
  const minutes = parseInt(m[2], 10);
  if (m[3]) {
    if (hours < 1 || hours > 12) return raw;
    hours = (hours % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0);
  }
  if (hours > 23 || minutes > 59) return raw;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  if (date.getTime() < Date.now()) date.setDate(date.getDate() + 1);
  return `<t:${Math.round(date.getTime() / 1000)}:t>`;
}

phoenix.messages.onSend((text) => {
  if (!settings.replaceMessageContents) return;
  const out = text.replace(/`\d{1,2}:\d{2} ?(?:AM|PM)?`/gi, parseTime);
  return out !== text ? out : undefined;
});

phoenix.commands.register({
  name: "timestamp",
  description: "Make a timestamp: /timestamp 2026-12-24 18:00 [R|t|T|d|D|f|F]",
  execute(args, ctx) {
    const parts = args.trim().split(/\s+/);
    const format = FORMATS.includes(parts[parts.length - 1]) ? parts.pop() : "f";
    const when = parts.join(" ");
    const time = when ? new Date(when.replace(" ", "T")).getTime() : Date.now();
    if (Number.isNaN(time)) return void ctx.reply("Couldn't read that date. Try 2026-12-24 18:00");
    const markup = `<t:${Math.round(time / 1000)}:${format}>`;
    phoenix.ui.copy(markup);
    ctx.reply(`${markup} · \`${markup}\` (copied)`);
  },
});
