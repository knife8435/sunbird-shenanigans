// @description Equicord KeywordNotify for Phoenix: notifies you when a message matches your keywords or regexes; /keyword-log lists recent hits
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/keywordNotify (GPL-3.0-or-later). Equicord keeps an
// inbox tab; here /keyword-log shows the last 50 matches.

const settings = phoenix.settings.define({
  keywords: { type: "text", multiline: true, title: "Keywords", description: "One per line; /pattern/flags for a regex", default: "" },
  ignoreBots: { type: "switch", title: "Ignore bots", default: true },
  ignoreCase: { type: "switch", title: "Ignore case", default: true },
});

let me = null;
phoenix.discord.me().then((u) => (me = u?.id ?? me)).catch(() => {});
if (phoenix.gateway.ready) phoenix.on(phoenix.gateway.ready, (r) => (me = r?.user?.id ?? me));
const log = phoenix.storage.get("log") ?? [];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function matchers() {
  return settings.keywords
    .split("\n")
    .map((k) => k.trim())
    .filter(Boolean)
    .map((k) => {
      const re = k.match(/^\/(.+)\/([a-z]*)$/);
      try {
        return re ? new RegExp(re[1], re[2]) : new RegExp(escape(k), settings.ignoreCase ? "i" : "");
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

const name = (m) => m.member?.nick ?? m.author?.global_name ?? m.author?.username ?? "Someone";

phoenix.on(phoenix.gateway.messageCreate, (m) => {
  if (!m?.content || (me && m.author?.id === me) || (settings.ignoreBots && m.author?.bot)) return;
  const hit = matchers().find((r) => r.test(m.content));
  if (!hit) return;
  phoenix.ui.notify({ title: `${name(m)} mentioned a keyword`, body: m.content.slice(0, 200), accent: 0xfffaa61a });
  log.unshift({ at: m.timestamp, who: name(m), channel: m.channel_id, guild: m.guild_id ?? "@me", id: m.id, text: m.content.slice(0, 300) });
  log.length = Math.min(log.length, 50);
  phoenix.storage.set("log", log);
});

phoenix.commands.register({
  name: "keyword-log",
  description: "Lists the last messages that matched your keywords",
  execute(_, ctx) {
    if (log.length === 0) return void ctx.reply("No keyword matches yet");
    ctx.reply(
      log
        .slice(0, 15)
        .map((e) => `**${e.who}** <t:${Math.round(Date.parse(e.at) / 1000)}:R> https://discord.com/channels/${e.guild}/${e.channel}/${e.id}\n> ${e.text.split("\n")[0].slice(0, 150)}`)
        .join("\n"),
    );
  },
});
