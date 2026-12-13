// @description Equicord WriteUpperCase for Phoenix: capitalizes the first letter of each sentence you send
// @version 1.0.0
// @author alex
// @permissions messages

// Ported from Equicord src/equicordplugins/writeUpperCase (GPL-3.0-or-later).

const settings = phoenix.settings.define({
  blockedWords: {
    type: "text",
    title: "Don't capitalize",
    description: "Sentences starting with these stay as typed (comma separated)",
    default: "http, https, ok",
  },
});

function capitalize(text) {
  const blocked = settings.blockedWords.split(",").map((w) => w.trim().toLowerCase()).filter(Boolean);
  return text
    .split(/(?<=[.!?]+['")\]]*)(\s+)/)
    .map((part, i) => {
      if (i % 2 === 1) return part;
      if (blocked.some((w) => part.toLowerCase().startsWith(w))) return part;
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join("");
}

phoenix.messages.onSend((text) => {
  if (text.startsWith("/")) return;
  const out = capitalize(text);
  return out !== text ? out : undefined;
});
