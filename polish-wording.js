// @description Equicord PolishWording for Phoenix: fixes apostrophes, capitalization and punctuation in messages you send
// @version 1.2.2
// @author alex
// @permissions messages

// Ported from Equicord src/equicordplugins/polishWording (GPL-3.0-or-later).

const settings = phoenix.settings.define({
  blockedWords: {
    type: "text",
    title: "Not capitalized",
    description: "Words that will not be capitalized (comma separated)",
    default: "",
  },
  fixApostrophes: {
    type: "switch",
    title: "Fix apostrophes",
    description: "Ensure contractions contain apostrophes",
    default: true,
  },
  expandContractions: { type: "switch", title: "Expand contractions", default: false },
  fixCapitalization: { type: "switch", title: "Capitalize sentences", default: false },
  fixPunctuation: { type: "switch", title: "Punctuate sentences", default: false },
  fixPunctuationFrequency: {
    type: "number",
    title: "Period frequency (%)",
    description: "How often a missing period is added, 0 to 100",
    default: 100,
  },
  noPeriodWords: {
    type: "text",
    title: "No period after",
    description: "Words or phrases that never get a period after them, at the end of a line (comma separated, e.g. lol, lmao, ok, for real)",
    default: "",
  },
  commandPrefixes: {
    type: "text",
    title: "Command prefixes",
    description: "Lines starting with these never get a period (comma separated, e.g. pls, owo, k!, m!)",
    default: "",
  },
});

const contractionsMap = {
  "wasn't": "was not", "can't": "cannot", "don't": "do not", "won't": "will not",
  "isn't": "is not", "aren't": "are not", "haven't": "have not", "hasn't": "has not",
  "hadn't": "had not", "doesn't": "does not", "didn't": "did not", "shouldn't": "should not",
  "wouldn't": "would not", "couldn't": "could not", "that's": "that is", "what's": "what is",
  "there's": "there is", "how's": "how is", "where's": "where is", "when's": "when is",
  "who's": "who is", "why's": "why is", "you'll": "you will", "i'll": "I will",
  "they'll": "they will", "it'll": "it will", "i'm": "I am", "you're": "you are",
  "they're": "they are", "he's": "he is", "she's": "she is", "i've": "I have",
  "you've": "you have", "we've": "we have", "they've": "they have", "you'd": "you would",
  "he'd": "he would", "she'd": "she would", "it'd": "it would", "we'd": "we would",
  "they'd": "they would", "y'all": "you all", "here's": "here is", "ain't": "is not",
  "might've": "might have", "must've": "must have",
};

const missingApostropheMap = {};
for (const contraction of Object.keys(contractionsMap)) {
  missingApostropheMap[contraction.toLowerCase().replace(/'/g, "")] = contraction;
}
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function getCapData(str) {
  const caps = [];
  for (const char of str) if (/[a-zA-Z]/.test(char)) caps.push(char === char.toUpperCase());
  return caps;
}

function restoreCap(str, data) {
  let result = "";
  let index = 0;
  for (const char of str) {
    if (!/[a-zA-Z]/.test(char)) {
      result += char;
      continue;
    }
    result += data[index] ? char.toUpperCase() : char.toLowerCase();
    if (index < data.length - 1) index++;
  }
  return result;
}

const missingRegex = new RegExp(`\\b(${Object.keys(missingApostropheMap).join("|")})\\b`, "gi");
const ensureApostrophe = (text) =>
  text.replace(missingRegex, (match) => {
    const lower = match.toLowerCase();
    return has(missingApostropheMap, lower) ? restoreCap(missingApostropheMap[lower], getCapData(match)) : match;
  });

const contractionRegex = new RegExp(`\\b(${Object.keys(contractionsMap).join("|")})\\b`, "gi");
const expandContractions = (text) =>
  text.replace(contractionRegex, (match) => {
    const lower = match.toLowerCase();
    return has(contractionsMap, lower) ? restoreCap(contractionsMap[lower], getCapData(match)) : match;
  });

const sentenceSplitRegex = /((?<!\w\.\w.)(?<!\b[A-Z][a-z]\.)(?<![A-Z]\.)(?<!\.)(?<=[.?!])\s+|\n+)/;

function capitalize(text) {
  const parts = text.split(sentenceSplitRegex).filter((part) => part !== undefined && part !== null);
  const blocked = (settings.blockedWords || "").split(/,\s?/).filter(Boolean).map((w) => w.toLowerCase());
  let result = "";
  for (const part of parts) {
    if (!part) continue;
    if (sentenceSplitRegex.test(part) || part.trim() === "") {
      result += part;
      continue;
    }
    const first = part.match(/^\s*([\w'-]+)/);
    const isBlocked = first ? blocked.includes(first[1].toLowerCase()) : false;
    result += !isBlocked && !part.startsWith("http")
      ? part.replace(/^(\s*)(\S)/, (_, space, char) => space + char.toUpperCase())
      : part;
  }
  return result.replace(/\bi\b(?!\s+is\b)(?=['\s]|$)/g, "I");
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Matches a line ending in one of the "No period after" words or phrases, as whole words.
function noPeriodRegex() {
  const words = (settings.noPeriodWords || "")
    .split(",")
    .map((w) => w.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .map((w) => escapeRegex(w).replace(/ /g, "\\s+"));
  return words.length ? new RegExp(`(?:^|[^\\w'])(?:${words.join("|")})$`, "i") : null;
}

// Lines starting with a configured command prefix. Prefixes ending in a letter or digit
// (pls, owo) must be followed by a space or the end of the line, so "pls" doesn't match "please".
function commandPrefixRegex() {
  const prefixes = (settings.commandPrefixes || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => escapeRegex(p) + (/[A-Za-z0-9]$/.test(p) ? "(?=\\s|$)" : ""));
  return prefixes.length ? new RegExp(`^\\s*(?:${prefixes.join("|")})`, "i") : null;
}

// Lines starting with a unicode symbol/punctuation (commands etc.) or a kaomoji never get a period.
const symbolStartRe = /^\s*[\p{S}\p{P}]/u;
const symbolCharRe = /[\p{S}\p{P}\p{M}]/gu;
const asciiKaomojiRe = /^(?:[xX][dD]+|[uUoO][wW][uUoO]|[:;=][-']?[3dDpPoO)(\/\\|]|>[_.w]<|[Tt][_.][Tt]|[oO][_.][oO]|\^[_.\-w]*\^|;[-_];)$/;

function isKaomoji(line) {
  const token = line.trim().split(/\s+/)[0] || "";
  if (!token) return false;
  if (asciiKaomojiRe.test(token)) return true;
  if (token.length < 3 || /[A-Za-z0-9]/.test(token)) return false;
  const symbols = token.match(symbolCharRe);
  return !!symbols && symbols.length >= 2;
}

const skipsPeriod = (line, prefixRe) =>
  symbolStartRe.test(line) || isKaomoji(line) || (prefixRe ? prefixRe.test(line) : false);

function addPeriods(text) {
  if (!text) return "";
  const skip = noPeriodRegex();
  const prefixRe = commandPrefixRegex();
  const lines = text.split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const stripped = lines[i].trimEnd();
    if (!stripped) {
      if (i < lines.length - 1) out.push("");
      continue;
    }
    const endsWithUrl = /https?:\/\/\S+$|www\.\S+$/.test(stripped);
    const skipped = skip?.test(stripped);
    const skipLine = skipsPeriod(stripped, prefixRe);
    out.push(/[A-Za-z0-9]$/.test(stripped) && !endsWithUrl && !skipped && !skipLine ? stripped + "." : stripped);
  }
  return out.join("\n");
}

function polish(input) {
  const codeBlocks = [];
  let text = input.replace(/```[\s\S]*?```|`[\s\S]*?`/g, (match) => {
    codeBlocks.push(match);
    return `__CODE_BLOCK_${codeBlocks.length - 1}__`;
  });
  if (settings.fixApostrophes || settings.expandContractions) text = ensureApostrophe(text);
  if (settings.fixCapitalization) text = capitalize(text);
  if (settings.fixPunctuation && Math.random() * 100 < settings.fixPunctuationFrequency) text = addPeriods(text);
  if (settings.expandContractions) text = expandContractions(text);
  return text.replace(/__CODE_BLOCK_(\d+)__/g, (_, index) => codeBlocks[parseInt(index, 10)]);
}

phoenix.messages.onSend((text) => {
  // Slash commands and sed edits are left alone.
  if (/^\//.test(text) || /^s([/|$#@!]).*\1/.test(text)) return;
  const out = polish(text);
  return out !== text ? out : undefined;
});