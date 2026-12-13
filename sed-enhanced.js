// @description Equicord SedEnhanced for Phoenix: send s/find/replace/flags to edit your last message, with regex support
// @version 1.0.0
// @author alex
// @permissions messages discord

// Ported from Equicord src/equicordplugins/sedEnhanced (GPL-3.0-or-later).
// Flags: g (all matches), r (regex mode; inverted by the setting), and regex flags i m s u y.
// Like Equicord, a replacement that empties a message without attachments deletes it.

const sedRegex =
  /^s(?<sep>[/|$#@!])(?<match>(?!\1)(?:(?![^\\]\1).)*.|)\1(?<replace>(?!\1)(?:(?![^\\]\1).)*.|)\1?(?<modes>[rgmisudyv]*)$/;

const settings = phoenix.settings.define({
  regexByDefault: {
    type: "switch",
    title: "Regex by default",
    description: "Inverts the r flag: patterns are regexes unless r is given",
    default: false,
  },
});

// Returns the new content, or null when the command is invalid.
function applySed(content, command) {
  const groups = command.match(sedRegex)?.groups;
  if (!groups || groups.match == null || groups.replace == null || groups.modes == null) return null;
  let { match: pattern, replace, modes } = groups;
  const flags = modes.split("");
  const isRegex = flags.includes("r") !== settings.regexByDefault;
  let find = pattern;
  if (!isRegex) {
    const escaped = /\\([*?+/])/g;
    find = pattern.replace(escaped, (_, x) => x);
    replace = replace.replace(escaped, (_, x) => x);
  } else {
    let regexFlags = flags.filter((f) => "imsuyv".includes(f)).join("");
    if (flags.includes("g")) regexFlags += "g";
    try {
      find = new RegExp(pattern, regexFlags);
    } catch {
      return null;
    }
  }
  if (typeof find === "string") {
    return flags.includes("g") ? content.split(find).join(replace) : content.replace(find, () => replace);
  }
  return content.replace(find, replace);
}

async function lastOwnMessage(channelId, userId) {
  const res = await phoenix.discord.get(`/channels/${channelId}/messages?limit=50`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json().find((m) => m.author && m.author.id === userId && m.type !== 7) ?? null;
}

phoenix.messages.onSend((text, ctx) => {
  if (!sedRegex.test(text) || !ctx.channelId) return;
  const channelId = ctx.channelId;
  (async () => {
    const userId = ctx.currentUserId ?? (await phoenix.discord.me())?.id;
    if (!userId) throw new Error("not signed in yet");
    const target = await lastOwnMessage(channelId, userId);
    if (!target) return phoenix.ui.toast("No message of yours to edit here");
    const replaced = applySed(target.content ?? "", text);
    if (replaced === null) return phoenix.ui.toast("Invalid sed expression");
    if (!replaced.trim() && (target.attachments ?? []).length === 0) {
      await phoenix.discord.delete(`/channels/${channelId}/messages/${target.id}`);
    } else if (replaced !== target.content) {
      const res = await phoenix.discord.patch(`/channels/${channelId}/messages/${target.id}`, { content: replaced });
      if (!res.ok) phoenix.ui.toast(`Edit failed (HTTP ${res.status})`);
    }
  })().catch((err) => {
    phoenix.log.error("sed failed:", String(err));
    phoenix.ui.toast("sed edit failed");
  });
  return false;
});
