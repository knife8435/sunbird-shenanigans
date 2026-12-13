// @description Equicord MessageColors for Phoenix: shows color swatches under messages that mention hex, rgb() or hsl() colors
// @version 1.1.0
// @author alex

// Ported from Equicord src/equicordplugins/messageColors (GPL-3.0-or-later). Equicord colors the
// code inline; Phoenix can only add a line under the message, so each color gets a tinted swatch
// line there (up to three per message). Some Discord builds don't let Sunbird hook message
// accessories (Settings → Sunbird → General shows it under Patch Health), so the message menu also
// has "Show Colors", which pops a notification per color with a dot in that color.

const settings = phoenix.settings.define({
  enableShortHexCodes: {
    type: "switch",
    title: "Short hex codes",
    description: "Also detect 3-character codes like #39f",
    default: true,
  },
});

const MAX_SWATCHES = 3;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function hslToRgb(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}

// 32-bit ARGB, opaque, kept unsigned.
const argb = (r, g, b) => 0xff000000 + (r << 16) + (g << 8) + b;

function parseColor(raw) {
  const text = raw.toLowerCase();
  let m = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (m) {
    let hex = m[1];
    if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
    const n = parseInt(hex.slice(0, 6), 16);
    return argb((n >> 16) & 255, (n >> 8) & 255, n & 255);
  }
  m = text.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/);
  if (m) return argb(...m.slice(1, 4).map((v) => clamp(parseInt(v, 10), 0, 255)));
  m = text.match(/^hsla?\(\s*(\d{1,3}(?:\.\d+)?)(?:deg)?[\s,]+(\d{1,3}(?:\.\d+)?)%[\s,]+(\d{1,3}(?:\.\d+)?)%/);
  if (m) {
    const [h, s, l] = m.slice(1, 4).map(Number);
    return argb(...hslToRgb(h % 360, clamp(s, 0, 100) / 100, clamp(l, 0, 100) / 100));
  }
  return null;
}

function colorsIn(content) {
  if (!content) return [];
  const hex = settings.enableShortHexCodes ? "#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})" : "#(?:[0-9a-f]{8}|[0-9a-f]{6})";
  const regex = new RegExp(`(?<![\\w&])(?:${hex}(?![0-9a-f])|rgba?\\([^)]{5,40}\\)|hsla?\\([^)]{5,40}\\))`, "gi");
  const out = [];
  for (const [raw] of content.matchAll(regex)) {
    const color = parseColor(raw);
    if (color !== null && !out.some((c) => c.raw.toLowerCase() === raw.toLowerCase())) out.push({ raw, color });
    if (out.length >= MAX_SWATCHES) break;
  }
  return out;
}

for (let i = 0; i < MAX_SWATCHES; i++) {
  phoenix.ui.addMessageAccessory({
    priority: -i,
    render(ctx) {
      const found = colorsIn(ctx.message?.content)[i];
      return found ? { text: `██ ${found.raw}`, color: found.color } : null;
    },
  });
}

const hexOf = (color) => "#" + (color % 0x1000000).toString(16).padStart(6, "0");

phoenix.ui.addMessageAction({
  label: "Show Colors",
  icon: "res://ic_mana_image_spoiler",
  visible: (ctx) => colorsIn(ctx.message?.content).length > 0,
  onPress(ctx) {
    const found = colorsIn(ctx.message?.content);
    if (found.length === 0) return phoenix.ui.toast("No colors in this message");
    for (const { raw, color } of found) {
      phoenix.ui.notify({ title: raw, body: hexOf(color), accent: color, durationMs: 8000 });
    }
  },
});
