// @description Equicord Signature for Phoenix: adds a signature line to the end of your messages, with a chat bar toggle
// @version 1.0.0
// @author alex
// @permissions messages

// Ported from Equicord src/equicordplugins/signature (GPL-3.0-or-later).

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#000" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25Zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z"/></svg>';
const TINT_ON = 0xff5865f2;

// On/off lives in storage so the chat bar button and the setting stay in step.
let enabled = phoenix.storage.get("enabled") ?? true;
let button = null;

const look = () => ({ label: enabled ? "Signature (on)" : "Signature (off)", tint: enabled ? TINT_ON : null });
function setEnabled(value) {
  enabled = value;
  phoenix.storage.set("enabled", value);
  button?.update(look());
}
function showButton(show) {
  if (button) button();
  button = null;
  if (!show) return;
  button = phoenix.ui.addComposerButton({
    icon: ICON,
    ...look(),
    tint: enabled ? TINT_ON : undefined,
    onPress: () => setEnabled(!enabled),
  });
}

const settings = phoenix.settings.define({
  name: { type: "text", title: "Signature", default: "a chronic discord user" },
  textHeader: { type: "text", title: "Prefix", description: "Put before the signature, like > for a quote", default: ">" },
  isEnabled: { type: "switch", title: "Add the signature", default: enabled, onChange: setEnabled },
  showIcon: { type: "switch", title: "Chat bar toggle", default: true, onChange: showButton },
});

showButton(settings.showIcon);

phoenix.messages.onSend((text) => {
  if (!enabled || !text.trim() || text.startsWith("/")) return;
  const header = settings.textHeader ? `${settings.textHeader} ` : "";
  return `${text}\n${header}${settings.name}`;
});
