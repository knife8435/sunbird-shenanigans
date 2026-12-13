// @description Equicord FakeProfileThemes for Phoenix: shows profile theme colors hidden in bios with invisible 3y3 text, and makes your own
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/plugins/fakeProfileThemes (GPL-3.0-or-later), same 3y3 encoding, so
// colors set with Equicord or Vencord show here too. /fpt-colors #primary #accent copies the
// invisible text to paste at the end of your bio. Turn off Sunbird's no-profile-themes plugin, which
// removes profile themes.

const settings = phoenix.settings.define({
  nitroFirst: {
    type: "switch",
    title: "Prefer real Nitro colors",
    description: "Keep a profile's own theme when it has one",
    default: true,
  },
});

const encode = (text) => Array.from(text, (c) => String.fromCodePoint(c.codePointAt(0) + 0xe0000)).join("");
function decode(bio) {
  let out = "";
  for (const c of bio ?? "") {
    const cp = c.codePointAt(0);
    if (cp >= 0xe0020 && cp <= 0xe007e) out += String.fromCharCode(cp - 0xe0000);
  }
  return out;
}

// The [primary, accent] colors hidden in `bio`, or null.
function colorsFrom(bio) {
  const m = decode(bio).match(/\[#([0-9a-f]{1,6}),#([0-9a-f]{1,6})\]/i);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16)] : null;
}

phoenix.discord.onResponse({ method: "GET", pathPrefix: "/users/", pathIncludes: "/profile" }, (res) => {
  if (res.status !== 200) return;
  const body = res.json();
  const profile = body?.user_profile;
  if (!profile) return;
  if (settings.nitroFirst && Array.isArray(profile.theme_colors) && profile.theme_colors.length >= 2) return;
  const colors = colorsFrom(profile.bio ?? body.user?.bio);
  if (!colors) return;
  profile.theme_colors = colors;
  body.premium_type ??= 2;
  return { body };
});

phoenix.commands.register({
  name: "fpt-colors",
  description: "Copy invisible text for your bio that sets profile colors: /fpt-colors #ff0000 #0000ff",
  execute(args, ctx) {
    const hex = args.match(/#?[0-9a-f]{6}\b/gi);
    if (!hex || hex.length < 2) return void ctx.reply("Usage: /fpt-colors #primary #accent");
    const [a, b] = hex.map((h) => h.replace("#", "").toLowerCase());
    phoenix.ui.copy(encode(`[#${a},#${b}]`));
    ctx.reply("Copied. Paste it at the very end of your bio (it's invisible).");
  },
});
