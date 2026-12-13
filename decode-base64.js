// @description Equicord DecodeBase64 for Phoenix: decode base64 text in any message from its menu and copy it
// @version 1.0.0
// @author alex

// Ported from Equicord src/equicordplugins/baseDecoder (GPL-3.0-or-later). QuickJS has no atob or
// TextDecoder, so base64 and UTF-8 are decoded by hand.

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function base64Bytes(input) {
  const s = input.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (s.length % 4 === 1) return null;
  const out = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of s) {
    const value = ALPHABET.indexOf(ch);
    if (value < 0) return null;
    buffer = ((buffer << 6) | value) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
  }
  return out;
}

function utf8(bytes) {
  let out = "";
  let i = 0;
  const cont = () => {
    const b = bytes[i++];
    if (b === undefined || (b & 0xc0) !== 0x80) throw 0;
    return b & 0x3f;
  };
  try {
    while (i < bytes.length) {
      const b = bytes[i++];
      let cp;
      if (b < 0x80) cp = b;
      else if (b >= 0xc2 && b < 0xe0) cp = ((b & 0x1f) << 6) | cont();
      else if (b >= 0xe0 && b < 0xf0) cp = ((b & 0x0f) << 12) | (cont() << 6) | cont();
      else if (b >= 0xf0 && b < 0xf5) cp = ((b & 0x07) << 18) | (cont() << 12) | (cont() << 6) | cont();
      else return null;
      if (cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return null;
      out += String.fromCodePoint(cp);
    }
  } catch {
    return null;
  }
  return out;
}

const PRINTABLE = /^[\t\n\r -~ - ]+$/u;

// Every base64-looking token in `content` that decodes to readable text.
function decodeAll(content) {
  const found = [];
  for (const [token] of (content ?? "").matchAll(/[A-Za-z0-9+/_-]{6,}={0,2}/g)) {
    // Plain words and numbers are valid base64 too; require something a word wouldn't have.
    if (/^[A-Za-z]+$/.test(token) || /^\d+$/.test(token)) continue;
    const bytes = base64Bytes(token);
    if (!bytes || bytes.length < 3) continue;
    const text = utf8(bytes);
    if (text && PRINTABLE.test(text) && !found.includes(text)) found.push(text);
  }
  return found;
}

phoenix.ui.addMessageAction({
  label: "Decode Base64",
  icon: "res://ic_mana_angle_brackets",
  visible: (ctx) => !ctx.message || decodeAll(ctx.message.content).length > 0,
  onPress(ctx) {
    const decoded = decodeAll(ctx.message?.content);
    if (decoded.length === 0) {
      phoenix.ui.toast("No base64 content found in this message");
      return;
    }
    const text = decoded.join("\n\n");
    phoenix.ui
      .showSheet({ title: "Decoded Base64", text, monospace: true, options: ["Copy"] })
      .then((choice) => {
        if (choice === 0) {
          phoenix.ui.copy(text);
          phoenix.ui.toast("Decoded content copied to clipboard!");
        }
      });
  },
});
