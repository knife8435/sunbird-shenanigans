// @description Equicord ToneIndicators for Phoenix: explains tone indicators like /srs or /j next to them in messages
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/toneIndicators (GPL-3.0-or-later). Equicord shows the
// meaning in a tooltip; Phoenix has no tooltips for plugins, so it's added after the indicator in
// small text (in this client only), for new messages and loaded history.

const DEFAULTS = {
  j: "Joking", hj: "Half Joking", s: "Sarcastic", sarc: "Sarcastic", gen: "Genuine", g: "Genuine",
  genq: "Genuine Question", gq: "Genuine Question", srs: "Serious", nsrs: "Non-Serious",
  pos: "Positive Connotation", pc: "Positive Connotation", neu: "Neutral Connotation",
  neg: "Negative Connotation", nc: "Negative Connotation", p: "Platonic", r: "Romantic", a: "Alterous",
  c: "Copypasta", l: "Lyrics", ly: "Lyrics", lh: "Light-Hearted", nm: "Not Mad", lu: "A Little Upset",
  nbh: "Not Directed At Anybody Here", nay: "Not Directed At You", ay: "Directed At You",
  nsb: "Not Subtweeting", x: "Sexual Intent", sx: "Sexual Intent", nx: "Non-Sexual Intent",
  nsx: "Non-Sexual Intent", rh: "Rhetorical Question", rt: "Rhetorical Question", t: "Teasing",
  ij: "Inside Joke", m: "Metaphorically", li: "Literally", hyp: "Hyperbole", ex: "Exaggeration",
  f: "Fake", q: "Quote", th: "Threat", cb: "Clickbait", ref: "Reference", nf: "Not Forced",
  nbr: "Not Being Rude", ot: "Off-Topic", nj: "Not Joking", naj: "Not A Joke",
};

const settings = phoenix.settings.define({
  prefix: { type: "text", title: "Prefix", default: "/" },
  customIndicators: {
    type: "text",
    title: "Custom indicators",
    description: "Format: jk=Joking; srs=Serious",
    default: "",
  },
});

function indicators() {
  const map = { ...DEFAULTS };
  for (const pair of settings.customIndicators.split(";")) {
    const [k, v] = pair.split("=").map((s) => s?.trim());
    if (k && v) map[k.toLowerCase()] = v;
  }
  return map;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Returns whether it changed `m`.
function explain(m) {
  if (typeof m?.content !== "string" || !m.content.includes(settings.prefix || "/")) return false;
  const map = indicators();
  const regex = new RegExp(`(^|\\s)${escape(settings.prefix || "/")}([a-z]{1,5})(?=$|[\\s.,!?)])`, "gi");
  let changed = false;
  // Skip code, links and text already explained.
  const parts = m.content.split(/(```[\s\S]*?```|`[^`]*`|https?:\/\/\S+)/);
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(regex, (whole, space, tag, offset, str) => {
      const meaning = map[tag.toLowerCase()];
      if (!meaning || str.slice(offset + whole.length).startsWith(" *(")) return whole;
      changed = true;
      return `${whole} *(${meaning.toLowerCase()})*`;
    });
  }
  if (changed) m.content = parts.join("");
  return changed;
}

phoenix.hook(phoenix.gateway.messageCreate, { before: (m) => void explain(m) });
if (phoenix.gateway.messageUpdate) phoenix.hook(phoenix.gateway.messageUpdate, { before: (m) => void explain(m) });

phoenix.discord.onResponse({ method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" }, (res) => {
  if (res.status !== 200 || !/\/messages(\?|$)/.test(res.path)) return;
  const list = res.json();
  if (!Array.isArray(list)) return;
  let changed = false;
  for (const m of list) changed = explain(m) || changed;
  if (changed) return { body: list };
});
