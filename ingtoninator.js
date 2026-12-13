// @description Equicord Ingtoninator for Phoenix: suffixes 'ington' to a random word in your message, with a chat bar toggle
// @version 1.0.0
// @author alex
// @permissions messages

// Ported from Equicord src/equicordplugins/ingtoninator (GPL-3.0-or-later).

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#000" d="M4 4h16v3h-6.5v13h-3V7H4V4Z"/></svg>';
const TINT_ON = 0xff5865f2;

const isLegal = (word) => {
  if (word === "i" || word === "I") return false;
  return !["a", "e", "o", "u", "y"].includes(word.slice(-1).toLowerCase());
};

function getWords(text) {
  const linked = new Set();
  for (const m of text.matchAll(/https?:\/\/[^\s]+\.[^\s]+/g)) {
    for (let i = m.index; i < m.index + m[0].length; i++) linked.add(i);
  }
  return Array.from(text.matchAll(/[\p{L}]+/gu), (m) => ({ word: m[0], startIndex: m.index })).filter(
    (m) => !linked.has(m.startIndex),
  );
}

function chooseRandomWord(text) {
  const words = getWords(text);
  while (words.length > 0) {
    const i = Math.floor(Math.random() * words.length);
    if (isLegal(words[i].word)) return words[i];
    words.splice(i, 1);
  }
  return null;
}

function ington(upper) {
  if (upper.endsWith("INGTON")) return "";
  if (upper.endsWith("INGTO")) return "N";
  if (upper.endsWith("INGT")) return "ON";
  if (upper.endsWith("ING")) return "TON";
  if (upper.endsWith("IN")) return "GTON";
  if (upper.endsWith("I")) return "NGTON";
  return "INGTON";
}

function ingtonate(text) {
  const match = chooseRandomWord(text);
  if (!match) return text;
  const upper = match.word.toUpperCase();
  let insertion = ington(upper);
  if (match.word !== upper) insertion = insertion.toLowerCase();
  const at = match.startIndex + match.word.length;
  return text.slice(0, at) + insertion + text.slice(at);
}

let on = phoenix.storage.get("on") ?? true;
const label = () => (on ? "Ingtoninator (on)" : "Ingtoninator (off)");
const button = phoenix.ui.addComposerButton({
  icon: ICON,
  label: label(),
  tint: on ? TINT_ON : undefined,
  onPress() {
    on = !on;
    phoenix.storage.set("on", on);
    button.update({ label: label(), tint: on ? TINT_ON : null });
  },
});

phoenix.messages.onSend((text) => {
  if (!on || !text.trim() || text.startsWith("/")) return;
  const out = ingtonate(text);
  return out !== text ? out : undefined;
});
