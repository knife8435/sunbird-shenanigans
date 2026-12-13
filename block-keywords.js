// @description Equicord BlockKeywords for Phoenix: hides messages containing words or patterns you choose
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/blockKeywords (GPL-3.0-or-later). Matching messages are
// left out as they arrive and when chat history loads, in this client only. Your own messages are
// never hidden.

const settings = phoenix.settings.define({
  blockedWords: {
    type: "text",
    multiline: true,
    title: "Blocked words",
    description: "One per line (or comma separated)",
    default: "",
  },
  useRegex: { type: "switch", title: "Treat entries as regular expressions", default: false },
  caseSensitive: { type: "switch", title: "Case sensitive", default: false },
  checkEmbeds: { type: "switch", title: "Also check embeds", default: true },
});

let me = null;
phoenix.discord.me().then((u) => (me = u?.id ?? null)).catch(() => {});

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function patterns() {
  const flags = settings.caseSensitive ? "" : "i";
  return settings.blockedWords
    .split(/[\n,]+/)
    .map((w) => w.trim())
    .filter(Boolean)
    .map((w) => {
      try {
        // Whole words only; lookarounds instead of \b so entries like "c++" match too.
        if (settings.useRegex) return new RegExp(w, flags);
        return new RegExp(`(?<![\\p{L}\\p{N}_])${escape(w)}(?![\\p{L}\\p{N}_])`, `${flags}u`);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function text(m) {
  let out = m.content ?? "";
  if (settings.checkEmbeds) for (const e of m.embeds ?? []) out += `\n${e.title ?? ""}\n${e.description ?? ""}`;
  return out;
}

function blocked(m) {
  if (!m || (me && m.author?.id === me)) return false;
  const list = patterns();
  if (list.length === 0) return false;
  const t = text(m);
  return list.some((r) => r.test(t));
}

const hooks = { before: (m) => (blocked(m) ? false : undefined) };
phoenix.hook(phoenix.gateway.messageCreate, hooks);
if (phoenix.gateway.messageUpdate) phoenix.hook(phoenix.gateway.messageUpdate, hooks);

phoenix.discord.onResponse({ method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" }, (res) => {
  if (res.status !== 200 || !/\/messages(\?|$)/.test(res.path)) return;
  const list = res.json();
  if (!Array.isArray(list)) return;
  const kept = list.filter((m) => !blocked(m));
  if (kept.length !== list.length) return { body: kept };
});
