// @description Equicord TalkInReverse for Phoenix: reverses your messages before sending, with a chat bar toggle
// @version 1.0.0
// @author alex
// @permissions messages

// Ported from Equicord src/equicordplugins/talkInReverse (GPL-3.0-or-later).

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#000" d="M7 7h11.17l-2.58-2.59L17 3l5 5-5 5-1.41-1.41L18.17 9H7V7Zm10 10H5.83l2.58 2.59L7 21l-5-5 5-5 1.41 1.41L5.83 15H17v2Z"/></svg>';
const TINT_ON = 0xff5865f2;

let on = phoenix.storage.get("on") ?? false;
const label = () => (on ? "Talk in reverse (on)" : "Talk in reverse (off)");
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
  // By code point, so emoji and other astral characters survive.
  return Array.from(text).reverse().join("");
});
