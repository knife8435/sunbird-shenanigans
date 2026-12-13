// @description Equicord Timezones for Phoenix: shows people's local time next to their name; set theirs with /timezone-set
// @version 1.0.0
// @author alex
// @permissions gateway http

// Ported from Equicord src/equicordplugins/timezones (GPL-3.0-or-later). Timezones are set by you
// (Equicord can also read them from a shared database). Names like Europe/Berlin are looked up on
// worldtimeapi.org for their current offset, refreshed each start; UTC+2 or -05:30 work offline.
// The clock refreshes as Phoenix receives events, at most once a minute.

const zones = phoenix.storage.get("zones") ?? {}; // userId -> { tz, offset (minutes), at }
const settings = phoenix.settings.define({
  clock24: { type: "switch", title: "24-hour clock", default: true },
});

function localTime(offset) {
  const d = new Date(Date.now() + offset * 60000);
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, "0");
  if (settings.clock24) return `${String(h).padStart(2, "0")}:${m}`;
  return `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

const decoration = phoenix.ui.addMemberDecoration?.({
  priority: 2,
  render: ({ userId }) => {
    const z = zones[userId];
    return z ? { text: `🕐 ${localTime(z.offset)}`, color: 0xff949ba4 } : null;
  },
});

function parseOffset(text) {
  const m = text.match(/^(?:UTC|GMT)?\s*([+-])(\d{1,2})(?::?(\d{2}))?$/i);
  if (!m) return null;
  const minutes = parseInt(m[2], 10) * 60 + parseInt(m[3] ?? "0", 10);
  return minutes > 14 * 60 ? null : (m[1] === "-" ? -1 : 1) * minutes;
}

async function resolve(tz) {
  const offset = parseOffset(tz);
  if (offset !== null) return offset;
  if (!/^[A-Za-z_]+(\/[A-Za-z_+-]+)+$/.test(tz)) throw new Error("use a name like Europe/Berlin or an offset like UTC+2");
  const res = await phoenix.fetch(`https://worldtimeapi.org/api/timezone/${tz}`);
  if (!res.ok) throw new Error(`unknown timezone (HTTP ${res.status})`);
  const parsed = parseOffset(res.json().utc_offset ?? "");
  if (parsed === null) throw new Error("no offset in the reply");
  return parsed;
}

const save = () => phoenix.storage.set("zones", zones);

// Refresh named zones (daylight saving) once per start.
for (const [userId, z] of Object.entries(zones)) {
  if (parseOffset(z.tz) !== null) continue;
  resolve(z.tz)
    .then((offset) => {
      if (offset !== z.offset) {
        z.offset = offset;
        save();
        decoration?.update?.(userId);
      }
    })
    .catch(() => {});
}

let minute = -1;
function tick() {
  const now = Math.floor(Date.now() / 60000);
  if (now === minute) return;
  minute = now;
  for (const userId of Object.keys(zones)) decoration?.update?.(userId);
}
phoenix.on(phoenix.gateway.messageCreate, tick);
if (phoenix.gateway.presenceUpdate) phoenix.on(phoenix.gateway.presenceUpdate, tick);
if (phoenix.gateway.typingStart) phoenix.on(phoenix.gateway.typingStart, tick);

const userOf = (text, ctx) => (text === "me" ? ctx.currentUserId : text.match(/^<@!?(\d+)>$/)?.[1] ?? (/^\d{15,22}$/.test(text) ? text : null));

phoenix.commands.register({
  name: "timezone-set",
  description: "Set someone's timezone: /timezone-set @user Europe/Berlin (or me, or UTC+2)",
  execute(args, ctx) {
    const [who, ...rest] = args.trim().split(/\s+/);
    const userId = who && userOf(who, ctx);
    const tz = rest.join(" ");
    if (!userId || !tz) return void ctx.reply("Usage: /timezone-set <@user|id|me> <Area/City or UTC±H>");
    resolve(tz)
      .then((offset) => {
        zones[userId] = { tz, offset, at: Date.now() };
        save();
        decoration?.update?.(userId);
        ctx.reply(`Saved: <@${userId}> is on ${tz} (local time ${localTime(offset)})`);
      })
      .catch((err) => ctx.reply(`Couldn't set that timezone: ${err.message ?? err}`));
  },
});

phoenix.commands.register({
  name: "timezone-del",
  description: "Forget someone's timezone: /timezone-del @user",
  execute(args, ctx) {
    const userId = userOf(args.trim(), ctx);
    if (!userId || !zones[userId]) return void ctx.reply("No timezone saved for them");
    delete zones[userId];
    save();
    decoration?.update?.(userId);
    ctx.reply("Forgot their timezone");
  },
});

phoenix.ui.addMessageAction({
  label: "Their Local Time",
  icon: "res://ic_mana_id",
  visible: (ctx) => Boolean(zones[ctx.message?.author?.id]),
  onPress(ctx) {
    const z = zones[ctx.message.author.id];
    phoenix.ui.toast(`It's ${localTime(z.offset)} for them (${z.tz})`);
  },
});
