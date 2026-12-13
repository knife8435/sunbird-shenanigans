// @description Equicord ContentWarning for Phoenix: hides trigger words behind spoilers until you click them
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/contentWarning (GPL-3.0-or-later). Equicord blurs the
// whole message; Phoenix can't blur, so each trigger word becomes a ||spoiler|| you click to reveal.
// Applies to new messages and loaded history, in this client only.

const settings = phoenix.settings.define({
  triggerWords: {
    type: "text",
    multiline: true,
    title: "Trigger words",
    description: "One per line (or comma separated)",
    default: "",
  },
  wholeMessage: {
    type: "switch",
    title: "Spoiler the whole message",
    description: "Instead of just the trigger words",
    default: false,
  },
});

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function triggerRegex() {
  const words = settings.triggerWords.split(/[\n,]+/).map((w) => w.trim()).filter(Boolean);
  return words.length ? new RegExp(`(\\|\\|[\\s\\S]*?\\|\\|)|(${words.map(escape).join("|")})`, "gi") : null;
}

// Returns whether it changed `m`.
function warn(m) {
  const regex = triggerRegex();
  if (!regex || typeof m?.content !== "string" || !m.content) return false;
  let hit = false;
  const out = m.content.replace(regex, (whole, spoiler, word) => {
    if (spoiler) return whole; // already hidden
    hit = true;
    return `||${word}||`;
  });
  if (!hit) return false;
  m.content = settings.wholeMessage ? `||${m.content.replace(/\|\|/g, "")}||` : out;
  return true;
}

const hooks = { before: (m) => void warn(m) };
phoenix.hook(phoenix.gateway.messageCreate, hooks);
if (phoenix.gateway.messageUpdate) phoenix.hook(phoenix.gateway.messageUpdate, hooks);

phoenix.discord.onResponse({ method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" }, (res) => {
  if (res.status !== 200 || !/\/messages(\?|$)/.test(res.path)) return;
  const list = res.json();
  if (!Array.isArray(list)) return;
  let changed = false;
  for (const m of list) changed = warn(m) || changed;
  if (changed) return { body: list };
});
