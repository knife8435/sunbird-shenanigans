// @description Equicord MoreCommands for Phoenix: /choose, /rolldice, /flipcoin, /ask, /mock, /uwuify, /morse, /freaky, /slap, kaomoji and more
// @version 1.0.0
// @author alex
// @permissions http messages discord

// Ported from Equicord src/equicordplugins/moreCommands (GPL-3.0-or-later).
// Differences from Equicord: Phoenix has no timers, so /countdown is left out, and commands
// take one free-text argument instead of Discord's typed options.

const settings = phoenix.settings.define({
  addFreakyEnding: {
    type: "switch",
    title: "Freaky ending",
    description: "Add 👅 or ❤️ at the end of /freaky",
    default: false,
  },
  uwuEveryMessage: {
    type: "switch",
    title: "uwuify every message",
    description: "Make every message you send uwuified",
    default: false,
  },
});

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function mock(input) {
  let output = "";
  for (let i = 0; i < input.length; i++) {
    output += i % 2 ? input[i].toUpperCase() : input[i].toLowerCase();
  }
  return output;
}

const freakyMap = {
  q: "𝓺", w: "𝔀", e: "𝓮", r: "𝓻", t: "𝓽", y: "𝔂", u: "𝓾", i: "𝓲", o: "𝓸", p: "𝓹",
  a: "𝓪", s: "𝓼", d: "𝓭", f: "𝓯", g: "𝓰", h: "𝓱", j: "𝓳", k: "𝓴", l: "𝓵", z: "𝔃",
  x: "𝔁", c: "𝓬", v: "𝓿", b: "𝓫", n: "𝓷", m: "𝓶", Q: "𝓠", W: "𝓦", E: "𝓔", R: "𝓡",
  T: "𝓣", Y: "𝓨", U: "𝓤", I: "𝓘", O: "𝓞", P: "𝓟", A: "𝓐", S: "𝓢", D: "𝓓", F: "𝓕",
  G: "𝓖", H: "𝓗", J: "𝓙", K: "𝓚", L: "𝓛", Z: "𝓩", X: "𝓧", C: "𝓒", V: "𝓥", B: "𝓑",
  N: "𝓝", M: "𝓜",
};

function makeFreaky(text) {
  let out = (text.trim() || "freaky").split("").map((c) => freakyMap[c] || c).join("");
  if (settings.addFreakyEnding) out += Math.random() < 0.25 ? " 👅" : " ❤️";
  return out;
}

const morseMap = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..",
  J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.",
  S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....",
  7: "--...", 8: "---..", 9: "----.", " ": "/",
};
const morseReverse = Object.fromEntries(Object.entries(morseMap).map(([k, v]) => [v, k]));
const toMorse = (text) => text.toUpperCase().split("").map((c) => morseMap[c] ?? "").join(" ");
function fromMorse(text) {
  const raw = text.split(" ").map((code) => morseReverse[code] ?? "").join("").toLowerCase();
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
const isMorse = (text) => /^[.\-/ ]+$/.test(text);

const endings = [
  "rawr x3", "OwO", "UwU", "o.O", "-.-", ">w<", "(⑅˘꒳˘)", "(ꈍᴗꈍ)", "(˘ω˘)", "(U ᵕ U❁)", "σωσ",
  "òωó", "(///ˬ///✿)", "(U ﹏ U)", "( ͡o ω ͡o )", "ʘwʘ", ":3", ":3", ":3", "XD", "nyaa~~", "mya",
  ">_<", "😳", "🥺", "😳😳😳", "rawr", "^^", "^^;;", "(ˆ ﻌ ˆ)♡", "^•ﻌ•^", "/(^•ω•^)", "(✿oωo)",
];
const replacements = [
  ["small", "smol"], ["cute", "kawaii"], ["fluff", "floof"], ["love", "luv"],
  ["stupid", "baka"], ["what", "nani"], ["meow", "nya"], ["hello", "hewwo"],
];
const isOneCharacterString = (str) => str.split("").every((c) => c === str[0]);
function replaceString(input) {
  let replaced = false;
  for (const [from, to] of replacements) {
    const regex = new RegExp(`\\b${from}\\b`, "gi");
    if (regex.test(input)) {
      input = input.replace(regex, to);
      replaced = true;
    }
  }
  return replaced ? input : false;
}
function uwuify(message) {
  const words = message.match(/\S+|\s+/g);
  if (words === null) return "";
  let answer = "";
  for (const word of words) {
    if (isOneCharacterString(word) || word.startsWith("https://")) {
      answer += word;
      continue;
    }
    const replaced = replaceString(word);
    answer += replaced === false ? word.replace(/n(?=[aeo])/g, "ny").replace(/l|r/g, "w") : replaced;
  }
  return answer + " " + pick(endings);
}

const getJson = async (url) => {
  const res = await phoenix.fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

// Returning a string sends it as the user; ctx.reply posts a local-only message.
const commands = [
  ["gettime", "Returns the current time", () => `> **Current Time**: ${new Date().toString()}`],
  ["choose", "Randomly chooses from a comma-separated list", (args, ctx) => {
    const choices = args.split(",").map((c) => c.trim()).filter(Boolean);
    if (choices.length === 0) return void ctx.reply("Usage: /choose a, b, c");
    return `I choose: ${pick(choices)}`;
  }],
  ["rolldice", "Roll a die with the given number of sides (default 6)", (args) => {
    const sides = parseInt(args, 10) > 0 ? parseInt(args, 10) : 6;
    return `You rolled a ${rand(1, sides)}!`;
  }],
  ["flipcoin", "Flips a coin", () => `The coin landed on: ${Math.random() < 0.5 ? "Heads" : "Tails"}`],
  ["ask", "Ask a yes/no question and get an answer", (args) => {
    const responses = ["Yes", "No", "Maybe", "Ask again later", "Definitely not", "It is certain"];
    return `${args} - ${pick(responses)}`;
  }],
  ["randomnumber", "Random number between two values: /randomnumber 1 100", (args) => {
    const [a, b] = args.split(/[\s,]+/).map((n) => parseInt(n, 10));
    const min = Number.isFinite(a) ? a : 0;
    const max = Number.isFinite(b) ? b : 100;
    return `Random number between ${min} and ${max}: ${rand(Math.min(min, max), Math.max(min, max))}`;
  }],
  ["transform", "Transform text: /transform upper|lower|reverse|mock <text>", (args, ctx) => {
    const m = args.match(/^(\S+)\s+([\s\S]+)$/);
    if (!m) return void ctx.reply("Usage: /transform upper|lower|reverse|mock <text>");
    const [, mode, text] = m;
    const fn = {
      upper: (t) => t.toUpperCase(),
      lower: (t) => t.toLowerCase(),
      reverse: (t) => Array.from(t).reverse().join(""),
      mock,
    }[mode.toLowerCase()];
    if (!fn) return void ctx.reply(`Unknown transformation "${mode}"`);
    return fn(text);
  }],
  ["wordcount", "Counts the words in a message (shown only to you)", (args, ctx) => {
    const count = args.trim() ? args.trim().split(/\s+/).length : 0;
    ctx.reply(`The message contains ${count} words.`);
  }],
  ["ping", "Checks that commands respond (shown only to you)", (_, ctx) => void ctx.reply("Pong!")],
  ["echo", "Shows a message only to you", (args, ctx) => void ctx.reply(args || "(empty)")],
  ["lenny", "Sends a lenny face", (args) => `${args} ( ͡° ͜ʖ ͡°)`.trim()],
  ["mock", "mOcK PeOpLe", (args) => mock(args)],
  ["slap", "Slap someone/something", (args, ctx) => {
    const me = ctx.currentUserId ? `<@${ctx.currentUserId}>` : "I";
    return `${me} slaps ${args || "the air"} around a bit with a large trout`;
  }],
  ["freaky", "it's freaky.", (args) => makeFreaky(args)],
  ["morse", "Translate to or from Morse code", (args) => (isMorse(args) ? fromMorse(args) : toMorse(args))],
  ["uwuify", "uwuifies your message", (args) => uwuify(args)],
  ["nekos", "Send a neko picture", (_, ctx) =>
    sendLater(ctx, getJson("https://nekos.best/api/v2/neko").then((d) => d.results[0].url), "Couldn't fetch a neko right now")],
  ["randomanimal", "Random animal picture: /randomanimal cat|dog", (args, ctx) => {
    const animal = args.trim().toLowerCase() === "dog" ? "dog" : "cat";
    return sendLater(
      ctx,
      getJson(`https://api.the${animal}api.com/v1/images/search`).then((d) => d[0].url),
      `Sorry, couldn't fetch a ${animal} picture right now 😿`,
    );
  }],
];

// Sunbird sends nothing for a command that returns a Promise, so async results are posted here.
function sendLater(ctx, textPromise, failure) {
  const channelId = ctx.channelId;
  textPromise
    .then((text) => {
      if (!text || !channelId) return;
      return phoenix.discord.post(`/channels/${channelId}/messages`, { content: text }).then((res) => {
        if (!res.ok) ctx.reply(`${failure} (HTTP ${res.status})`);
      });
    })
    .catch((err) => ctx.reply(`${failure} (${err})`));
}

const kaomoji = {
  dissatisfaction: "＞﹏＜", smug: "ಠ_ಠ", happy: "ヽ(´▽`)/", crying: "ಥ_ಥ", angry: "ヽ(｀Д´)ﾉ",
  anger: "ヽ(ｏ`皿′ｏ)ﾉ", joy: "<(￣︶￣)>", blush: "૮ ˶ᵔ ᵕ ᵔ˶ ა", confused: "(•ิ_•ิ)?",
  sleeping: "(ᴗ_ᴗ)", laughing: "o(≧▽≦)o", giving: "(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧", peace: "✌(◕‿-)✌",
  ending1: "Ꮺ ָ࣪ ۰ ͙⊹", uwu: "(>⩊<)", comfy: "(─‿‿─)♡", lovehappy: "(*≧ω≦*)",
  loveee: "(⁄ ⁄>⁄ ▽ ⁄<⁄ ⁄)", give: "(ノ= ⩊ = )ノ", lovegive: "ღゝ◡╹)ノ♡",
  music: "(￣▽￣)/♫•¨•.¸¸♪", stars: ".𖥔 ݁ ˖๋ ࣭ ⭑", lovegiving: "⸜(｡˃ ᵕ ˂ )⸝♡",
};
for (const [name, face] of Object.entries(kaomoji)) {
  commands.push([name, face, (args) => `${args} ${face}`.trim()]);
}

for (const [name, description, execute] of commands) {
  phoenix.commands.register({ name, description, execute });
}

phoenix.messages.onSend((text) => {
  if (!settings.uwuEveryMessage || !text.trim()) return;
  return uwuify(text);
});
