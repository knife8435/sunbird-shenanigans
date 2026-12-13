// @description Equicord UnitConverter for Phoenix: message menu → Convert Units turns metric into imperial and back
// @version 1.0.0
// @author alex

// Ported from Equicord src/equicordplugins/unitConverter (GPL-3.0-or-later). Equicord shows the
// result under the message; here it opens in a sheet.

const settings = phoenix.settings.define({
  myUnits: {
    type: "select",
    title: "Convert to",
    options: [
      { value: "both", label: "Whichever the message didn't use" },
      { value: "metric", label: "Metric only" },
      { value: "imperial", label: "Imperial only" },
    ],
    default: "both",
  },
});

const num = (n) => (Math.abs(n) >= 100 ? n.toFixed(0) : Math.abs(n) >= 10 ? n.toFixed(1) : n.toFixed(2)).replace(/\.?0+$/, "");
const N = "(-?\\d+(?:[.,]\\d+)?)";

// [regex, to-system, convert(value) -> text]
const RULES = [
  [new RegExp(`${N} ?°? ?C\\b`, "g"), "imperial", (v) => `${num(v * 9 / 5 + 32)} °F`],
  [new RegExp(`${N} ?°? ?F\\b`, "g"), "metric", (v) => `${num((v - 32) * 5 / 9)} °C`],
  [new RegExp(`${N} ?(?:km|kilomet(?:er|re)s?)\\b`, "gi"), "imperial", (v) => `${num(v * 0.621371)} mi`],
  [new RegExp(`${N} ?(?:mi|miles?)\\b`, "gi"), "metric", (v) => `${num(v * 1.609344)} km`],
  [new RegExp(`${N} ?(?:m|met(?:er|re)s?)\\b`, "gi"), "imperial", (v) => `${num(v * 3.28084)} ft`],
  [new RegExp(`${N} ?(?:cm|centimet(?:er|re)s?)\\b`, "gi"), "imperial", (v) => `${num(v / 2.54)} in`],
  [/(\d+)' ?(\d+(?:\.\d+)?)(?:"|'')?/g, "metric", (ft, inch) => `${num((ft * 12 + inch) * 2.54)} cm`],
  [new RegExp(`${N} ?(?:ft|feet|foot)\\b`, "gi"), "metric", (v) => `${num(v * 0.3048)} m`],
  // "in" alone is too common a word ("5 in the morning"), so inches need "inch" or "in.".
  [new RegExp(`${N} ?(?:inch(?:es)?\\b|in\\.)`, "gi"), "metric", (v) => `${num(v * 2.54)} cm`],
  [new RegExp(`${N} ?(?:kg|kilos?|kilograms?)\\b`, "gi"), "imperial", (v) => `${num(v * 2.20462)} lb`],
  [new RegExp(`${N} ?(?:lbs?|pounds?)\\b`, "gi"), "metric", (v) => `${num(v * 0.453592)} kg`],
  [new RegExp(`${N} ?(?:g|grams?)\\b`, "gi"), "imperial", (v) => `${num(v / 28.3495)} oz`],
  [new RegExp(`${N} ?(?:oz|ounces?)\\b`, "gi"), "metric", (v) => `${num(v * 28.3495)} g`],
  [new RegExp(`${N} ?(?:l|lit(?:er|re)s?)\\b`, "gi"), "imperial", (v) => `${num(v * 0.264172)} gal`],
  [new RegExp(`${N} ?(?:gal|gallons?)\\b`, "gi"), "metric", (v) => `${num(v * 3.78541)} L`],
  [new RegExp(`${N} ?(?:km/h|kph)\\b`, "gi"), "imperial", (v) => `${num(v * 0.621371)} mph`],
  [new RegExp(`${N} ?mph\\b`, "gi"), "metric", (v) => `${num(v * 1.609344)} km/h`],
];

function conversions(text) {
  const out = [];
  const taken = [];
  for (const [regex, to, convert] of RULES) {
    if (settings.myUnits !== "both" && settings.myUnits !== to) continue;
    for (const m of (text ?? "").matchAll(regex)) {
      const [start, end] = [m.index, m.index + m[0].length];
      if (taken.some(([s, e]) => start < e && end > s)) continue;
      taken.push([start, end]);
      const values = m.slice(1).map((x) => parseFloat(x.replace(",", ".")));
      out.push({ at: start, line: `${m[0].trim()} = ${convert(...values)}` });
    }
  }
  // In the order they appear in the message.
  return out.sort((a, b) => a.at - b.at).map((c) => c.line);
}

phoenix.ui.addMessageAction({
  label: "Convert Units",
  icon: "res://ic_mana_angle_brackets",
  visible: (ctx) => conversions(ctx.message?.content).length > 0,
  onPress(ctx) {
    const lines = conversions(ctx.message?.content);
    if (lines.length === 0) return phoenix.ui.toast("No units to convert");
    const text = lines.join("\n");
    phoenix.ui.showSheet({ title: "Unit conversions", text, options: ["Copy"] }).then((i) => i === 0 && phoenix.ui.copy(text));
  },
});
