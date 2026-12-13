// @description Equicord InvisibleChat for Phoenix: hide password-encrypted messages inside normal text (/invisible), and decrypt them from the message menu
// @version 1.0.0
// @author alex
// @permissions discord gateway

// Ported from Equicord src/equicordplugins/invisibleChat (GPL-3.0-or-later). Same StegCloak format
// as Equicord (AES-256-CTR, PBKDF2-SHA512 key, zero-width characters inside a cover text), so
// Equicord and Equibird users can read each other's hidden messages. QuickJS has no crypto library,
// so SHA-512, PBKDF2 and AES are implemented here; key derivation runs in small slices so it stays
// inside Sunbird's per-call time budget. QuickJS is an interpreter, so each password takes about 5
// seconds to try (Equicord's JIT does it in a fraction of a second); keep the saved list short.
// QuickJS has no secure random source either, so the 8-byte
// salt comes from Math.random: fine for hiding a message from casual readers, not for secrets that
// must resist a determined attacker.
//
// /invisible secret | cover text | password   (cover and password optional; "-" as cover = none)
// Message menu → Decrypt Message tries your saved passwords and shows the text under the message.

const settings = phoenix.settings.define({
  savedPasswords: {
    type: "text",
    title: "Saved passwords",
    description: "Tried in order when decrypting (comma separated). The first is used to encrypt by default",
    default: "password, Password",
  },
  defaultCover: { type: "text", title: "Default cover text", description: "At least two words", default: "Hey, what's up?" },
});

// --- SHA-512 (constants derived from primes with BigInt, as the standard defines them) -----------

function primes(n) {
  const out = [];
  for (let c = 2; out.length < n; c++) if (out.every((p) => c % p)) out.push(c);
  return out;
}
function iroot(value, k) {
  // Integer k-th root of a BigInt by Newton's method.
  let x = 1n << BigInt(Math.ceil(value.toString(2).length / k) + 1);
  for (;;) {
    const y = ((BigInt(k) - 1n) * x + value / x ** BigInt(k - 1)) / BigInt(k);
    if (y >= x) return x;
    x = y;
  }
}
const MASK64 = (1n << 64n) - 1n;
const split64 = (v) => [Number(v >> 32n) | 0, Number(v & 0xffffffffn) | 0];
const P80 = primes(80);
const K_HI = new Int32Array(80);
const K_LO = new Int32Array(80);
P80.forEach((p, i) => {
  [K_HI[i], K_LO[i]] = split64(iroot(BigInt(p) << 192n, 3) & MASK64);
});
const H0 = new Int32Array(16);
P80.slice(0, 8).forEach((p, i) => {
  [H0[2 * i], H0[2 * i + 1]] = split64(iroot(BigInt(p) << 128n, 2) & MASK64);
});

const W_HI = new Int32Array(80);
const W_LO = new Int32Array(80);

// One SHA-512 compression of the 128-byte block at `block[off..]` into `h` (16 ints, hi/lo pairs).
function compress(h, block, off) {
  for (let i = 0; i < 16; i++) {
    const j = off + i * 8;
    W_HI[i] = (block[j] << 24) | (block[j + 1] << 16) | (block[j + 2] << 8) | block[j + 3];
    W_LO[i] = (block[j + 4] << 24) | (block[j + 5] << 16) | (block[j + 6] << 8) | block[j + 7];
  }
  for (let i = 16; i < 80; i++) {
    // s0 = rotr1 ^ rotr8 ^ shr7 of w[i-15]; s1 = rotr19 ^ rotr61 ^ shr6 of w[i-2]
    let xh = W_HI[i - 15], xl = W_LO[i - 15];
    const s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7);
    const s0l = ((xl >>> 1) | (xh << 31)) ^ ((xl >>> 8) | (xh << 24)) ^ ((xl >>> 7) | (xh << 25));
    xh = W_HI[i - 2]; xl = W_LO[i - 2];
    const s1h = ((xh >>> 19) | (xl << 13)) ^ ((xl >>> 29) | (xh << 3)) ^ (xh >>> 6);
    const s1l = ((xl >>> 19) | (xh << 13)) ^ ((xh >>> 29) | (xl << 3)) ^ ((xl >>> 6) | (xh << 26));
    let lo = (s0l >>> 0) + (s1l >>> 0) + (W_LO[i - 7] >>> 0) + (W_LO[i - 16] >>> 0);
    W_HI[i] = (s0h + s1h + W_HI[i - 7] + W_HI[i - 16] + ((lo / 4294967296) >>> 0)) | 0;
    W_LO[i] = lo | 0;
  }
  let ah = h[0], al = h[1], bh = h[2], bl = h[3], ch = h[4], cl = h[5], dh = h[6], dl = h[7];
  let eh = h[8], el = h[9], fh = h[10], fl = h[11], gh = h[12], gl = h[13], hh = h[14], hl = h[15];
  for (let i = 0; i < 80; i++) {
    const S1h = ((eh >>> 14) | (el << 18)) ^ ((eh >>> 18) | (el << 14)) ^ ((el >>> 9) | (eh << 23));
    const S1l = ((el >>> 14) | (eh << 18)) ^ ((el >>> 18) | (eh << 14)) ^ ((eh >>> 9) | (el << 23));
    const chh = (eh & fh) ^ (~eh & gh);
    const chl = (el & fl) ^ (~el & gl);
    let lo = (hl >>> 0) + (S1l >>> 0) + (chl >>> 0) + (K_LO[i] >>> 0) + (W_LO[i] >>> 0);
    const t1h = (hh + S1h + chh + K_HI[i] + W_HI[i] + ((lo / 4294967296) >>> 0)) | 0;
    const t1l = lo | 0;
    const S0h = ((ah >>> 28) | (al << 4)) ^ ((al >>> 2) | (ah << 30)) ^ ((al >>> 7) | (ah << 25));
    const S0l = ((al >>> 28) | (ah << 4)) ^ ((ah >>> 2) | (al << 30)) ^ ((ah >>> 7) | (al << 25));
    const majh = (ah & bh) ^ (ah & ch) ^ (bh & ch);
    const majl = (al & bl) ^ (al & cl) ^ (bl & cl);
    lo = (S0l >>> 0) + (majl >>> 0);
    const t2h = (S0h + majh + ((lo / 4294967296) >>> 0)) | 0;
    const t2l = lo | 0;
    hh = gh; hl = gl; gh = fh; gl = fl; fh = eh; fl = el;
    lo = (dl >>> 0) + (t1l >>> 0);
    eh = (dh + t1h + ((lo / 4294967296) >>> 0)) | 0; el = lo | 0;
    dh = ch; dl = cl; ch = bh; cl = bl; bh = ah; bl = al;
    lo = (t1l >>> 0) + (t2l >>> 0);
    ah = (t1h + t2h + ((lo / 4294967296) >>> 0)) | 0; al = lo | 0;
  }
  const add = (i, xh, xl) => {
    const lo = (h[i + 1] >>> 0) + (xl >>> 0);
    h[i] = (h[i] + xh + ((lo / 4294967296) >>> 0)) | 0;
    h[i + 1] = lo | 0;
  };
  add(0, ah, al); add(2, bh, bl); add(4, ch, cl); add(6, dh, dl);
  add(8, eh, el); add(10, fh, fl); add(12, gh, gl); add(14, hh, hl);
}

const stateBytes = (h) => {
  const out = new Uint8Array(64);
  for (let i = 0; i < 16; i++) {
    out[i * 4] = h[i] >>> 24; out[i * 4 + 1] = h[i] >>> 16; out[i * 4 + 2] = h[i] >>> 8; out[i * 4 + 3] = h[i];
  }
  return out;
};

// SHA-512 of `data` continuing from `state` after `prefixBytes` already compressed.
function sha512(data, state = H0, prefixBytes = 0) {
  const h = Int32Array.from(state);
  const total = prefixBytes + data.length;
  const padded = new Uint8Array((((data.length + 17 + 127) >> 7) << 7));
  padded.set(data);
  padded[data.length] = 0x80;
  const bits = total * 8;
  const end = padded.length;
  padded[end - 5] = Math.floor(bits / 4294967296) & 0xff;
  for (let i = 0; i < 4; i++) padded[end - 1 - i] = (bits >>> (8 * i)) & 0xff;
  for (let off = 0; off < padded.length; off += 128) compress(h, padded, off);
  return stateBytes(h);
}

// HMAC-SHA512 key pads, precompressed once per password.
function hmacStates(keyBytes) {
  let key = keyBytes.length > 128 ? sha512(keyBytes) : keyBytes;
  const ipad = new Uint8Array(128).fill(0x36);
  const opad = new Uint8Array(128).fill(0x5c);
  for (let i = 0; i < key.length; i++) {
    ipad[i] ^= key[i];
    opad[i] ^= key[i];
  }
  const inner = Int32Array.from(H0);
  const outer = Int32Array.from(H0);
  compress(inner, ipad, 0);
  compress(outer, opad, 0);
  return { inner, outer };
}
const hmac = (st, data) => sha512(sha512(data, st.inner, 128), st.outer, 128);

// PBKDF2-HMAC-SHA512 with one 64-byte output block (enough for 48 bytes), yielding every few
// hundred rounds so Sunbird can split the work across calls.
async function pbkdf2(password, salt, iterations, length) {
  const st = hmacStates(utf8Encode(password));
  const first = new Uint8Array(salt.length + 4);
  first.set(salt);
  first[salt.length + 3] = 1;
  let u = hmac(st, first);
  const out = Uint8Array.from(u);
  for (let i = 1; i < iterations; i++) {
    u = hmac(st, u);
    for (let j = 0; j < 64; j++) out[j] ^= u[j];
    if (i % 250 === 0) await null;
  }
  return out.subarray(0, length);
}

// --- AES-256 (S-box built from GF(2^8) inverses and the affine map) ------------------------------

const SBOX = new Uint8Array(256);
(() => {
  const mul = (a, b) => {
    let r = 0;
    for (; b; b >>= 1, a = (a << 1) ^ (a & 0x80 ? 0x11b : 0)) if (b & 1) r ^= a;
    return r & 0xff;
  };
  for (let x = 0; x < 256; x++) {
    let inv = 0;
    if (x) for (let y = 1; y < 256; y++) if (mul(x, y) === 1) { inv = y; break; }
    let s = inv;
    for (let i = 1; i < 5; i++) s ^= ((inv << i) | (inv >> (8 - i))) & 0xff;
    SBOX[x] = s ^ 0x63;
  }
})();
const xtime = (a) => ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff;

function expandKey(key) {
  const w = new Uint8Array(240);
  w.set(key);
  let rcon = 1;
  for (let i = 32; i < 240; i += 4) {
    let t = w.slice(i - 4, i);
    if (i % 32 === 0) {
      t = Uint8Array.of(SBOX[t[1]] ^ rcon, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]);
      rcon = xtime(rcon);
    } else if (i % 32 === 16) {
      t = t.map((b) => SBOX[b]);
    }
    for (let j = 0; j < 4; j++) w[i + j] = w[i - 32 + j] ^ t[j];
  }
  return w;
}

function encryptBlock(w, input) {
  const s = Uint8Array.from(input);
  const addKey = (round) => {
    for (let i = 0; i < 16; i++) s[i] ^= w[round * 16 + i];
  };
  addKey(0);
  for (let round = 1; round <= 14; round++) {
    for (let i = 0; i < 16; i++) s[i] = SBOX[s[i]];
    const t = Uint8Array.from(s);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) s[c * 4 + r] = t[((c + r) % 4) * 4 + r];
    if (round !== 14) {
      for (let c = 0; c < 4; c++) {
        const [a0, a1, a2, a3] = s.slice(c * 4, c * 4 + 4);
        const all = a0 ^ a1 ^ a2 ^ a3;
        s[c * 4] ^= all ^ xtime(a0 ^ a1);
        s[c * 4 + 1] ^= all ^ xtime(a1 ^ a2);
        s[c * 4 + 2] ^= all ^ xtime(a2 ^ a3);
        s[c * 4 + 3] ^= all ^ xtime(a3 ^ a0);
      }
    }
    addKey(round);
  }
  return s;
}

// AES-256-CTR as Node's crypto does it: the 16-byte IV is a big-endian counter.
function aesCtr(key, iv, data) {
  const w = expandKey(key);
  const counter = Uint8Array.from(iv);
  const out = new Uint8Array(data.length);
  for (let off = 0; off < data.length; off += 16) {
    const ks = encryptBlock(w, counter);
    for (let i = 0; i < 16 && off + i < data.length; i++) out[off + i] = data[off + i] ^ ks[i];
    for (let i = 15; i >= 0 && ++counter[i] === 256; i--) counter[i] = 0;
  }
  return out;
}

// --- UTF-8 and LZUTF8 ----------------------------------------------------------------------------

function utf8Encode(text) {
  const out = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
  }
  return Uint8Array.from(out);
}
function utf8Decode(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    let cp;
    if (b < 0x80) cp = b;
    else if (b < 0xe0) cp = ((b & 31) << 6) | (bytes[i++] & 63);
    else if (b < 0xf0) cp = ((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    else cp = ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    out += String.fromCodePoint(cp);
  }
  return out;
}

// LZUTF8 stores literal UTF-8 plus back-references marked by a lead byte not followed by a
// continuation byte. Plain UTF-8 is therefore a valid LZUTF8 stream, which is what this sends;
// decoding handles StegCloak's real compression too.
function lzutf8Decompress(input) {
  const out = [];
  for (let r = 0; r < input.length; r++) {
    const b = input[r];
    if (b >>> 6 !== 3) {
      out.push(b);
      continue;
    }
    const kind = b >>> 5;
    if (r === input.length - 1 || (r === input.length - 2 && kind === 7)) break; // truncated pointer
    if (input[r + 1] >>> 7 === 1) {
      out.push(b);
      continue;
    }
    const length = b & 31;
    let distance;
    if (kind === 6) {
      distance = input[r + 1];
      r += 1;
    } else {
      distance = (input[r + 1] << 8) | input[r + 2];
      r += 2;
    }
    const from = out.length - distance;
    for (let i = 0; i < length; i++) out.push(out[from + i]);
  }
  return Uint8Array.from(out);
}

// --- StegCloak format ------------------------------------------------------------------------------

const ZWC = ["‌", "‍", "⁡", "⁢", "⁣", "⁤"];
const TABLE = [ZWC[0] + ZWC[1], ZWC[0] + ZWC[2], ZWC[0] + ZWC[3], ZWC[1] + ZWC[2], ZWC[1] + ZWC[3], ZWC[2] + ZWC[3]];
const INV_REGEX = /( ‌|‍ |[⁠-⁤])[^​]/;
const complement = (bytes) => bytes.map((b) => ~b & 0xff);
const randomBytes = (n) => Uint8Array.from({ length: n }, () => Math.floor(Math.random() * 256));

// The two zero-width characters whose doubled runs save the most, as StegCloak picks them.
function findOptimal(secret, chars) {
  const dict = Object.fromEntries(chars.map((c) => [c, {}]));
  for (let j = 0; j < secret.length; j++) {
    let count = 1;
    while (j < secret.length && secret[j] === secret[j + 1]) {
      count++;
      j++;
    }
    for (let itr = count; count >= 2 && itr >= 2; itr--) {
      dict[secret[j]][itr] = (dict[secret[j]][itr] || 0) + Math.floor(count / itr) * (itr - 1);
    }
  }
  const ranked = [];
  for (const key in dict) for (const count in dict[key]) ranked.push([key + count, dict[key][count]]);
  ranked.sort((a, b) => b[1] - a[1]);
  let req = ranked.filter((v) => v[0][1] === "2").slice(0, 2).map((v) => v[0][0]);
  if (req.length !== 2) req = req.concat(chars.filter((c) => !req.includes(c)).slice(0, 2 - req.length));
  return req.slice().sort();
}

function shrink(stream) {
  const [a, b] = findOptimal(stream, ZWC.slice(0, 4));
  return ZWC[TABLE.indexOf(a + b)] + stream.split(b + b).join(ZWC[5]).split(a + a).join(ZWC[4]);
}
function expand(stream) {
  const [a, b] = TABLE[ZWC.indexOf(stream[0])].split("");
  return stream.slice(1).split(ZWC[5]).join(b + b).split(ZWC[4]).join(a + a);
}

function embed(cover, stream) {
  const words = cover.split(" ");
  const at = Math.floor(Math.random() * Math.floor(words.length / 2));
  return words.slice(0, at + 1).concat([stream + words[at + 1]]).concat(words.slice(at + 2)).join(" ");
}

// The zero-width run StegCloak hid in `text`, read the way StegCloak reads it.
function detach(text) {
  let found = "";
  for (const word of text.split(" ")) {
    const chars = word.split("");
    if (!chars.some((c) => ZWC.includes(c))) continue;
    const limit = chars.findIndex((c) => !ZWC.includes(c));
    // StegCloak uses slice(0, -1) here, cutting the last character of a word that is all hidden
    // characters (a no-cover message). We keep the whole word and drop stray bits in reveal().
    found = limit === -1 ? word : word.slice(0, limit);
  }
  if (!found) throw new Error("no hidden message");
  return found;
}

async function hide(secret, password, cover) {
  if (cover.split(" ").length < 2) throw new Error("the cover needs at least two words");
  const data = complement(utf8Encode(secret));
  const salt = randomBytes(8);
  const ivKey = await pbkdf2(password, salt, 10000, 48);
  const payload = new Uint8Array(8 + data.length);
  payload.set(salt);
  payload.set(aesCtr(ivKey.subarray(16, 48), ivKey.subarray(0, 16), data), 8);
  let stream = ZWC[1]; // encrypted, no integrity check (Equicord's settings)
  for (const byte of payload) for (let shift = 6; shift >= 0; shift -= 2) stream += ZWC[(byte >> shift) & 3];
  return embed(cover, shrink(stream));
}

// Equicord's no-cover form: hide in "d d", then remove the d's. One extra hidden character at the
// end is what StegCloak's reader cuts off, so Equicord reads these whole too.
async function hideNoCover(secret, password) {
  return (await hide(secret, password, "d d")).replaceAll("d", "") + ZWC[0];
}

async function reveal(text, password) {
  const stream = expand(detach(text));
  const mode = ZWC.indexOf(stream[0]);
  // 8 bits per byte; leftover bits (the padding hideNoCover adds) are ignored.
  const binary = Array.from(stream.slice(1), (c) => ZWC.indexOf(c).toString(2).padStart(2, "0")).join("");
  const bytes = new Uint8Array(Math.floor(binary.length / 8));
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(binary.slice(i * 8, i * 8 + 8), 2);
  let data = bytes;
  if (mode === 0 || mode === 1) {
    const salt = bytes.subarray(0, 8);
    const body = bytes.subarray(mode === 0 ? 40 : 8);
    const ivKey = await pbkdf2(password, salt, 10000, 48);
    data = aesCtr(ivKey.subarray(16, 48), ivKey.subarray(0, 16), body);
  }
  return utf8Decode(lzutf8Decompress(complement(data)));
}

// --- plugin ---------------------------------------------------------------------------------------

const passwords = () => settings.savedPasswords.split(",").map((p) => p.trim()).filter(Boolean);

// Equicord ends every secret with a zero-width space, which tells a right password from a wrong one.
async function tryPasswords(content) {
  for (const password of passwords()) {
    try {
      const text = await reveal(content, password);
      if (text.endsWith("​")) return text.slice(0, -1);
    } catch {
      // wrong password, keep trying
    }
  }
  return null;
}

phoenix.commands.register({
  name: "invisible",
  description: "Hide an encrypted message: /invisible secret | cover text | password",
  execute(args, ctx) {
    const [secret, cover = settings.defaultCover, password = passwords()[0]] = args.split("|").map((s) => s.trim());
    if (!secret || !ctx.channelId) return void ctx.reply("Usage: /invisible secret | cover text | password");
    if (!password) return void ctx.reply("Set a password in the plugin settings or after the second |");
    const noCover = cover === "-";
    const channelId = ctx.channelId;
    ctx.reply("Encrypting…");
    (noCover ? hideNoCover(secret + "​", password) : hide(secret + "​", password, cover))
      .then((text) => phoenix.discord.post(`/channels/${channelId}/messages`, { content: text }))
      .then((res) => res.ok || ctx.reply(`Couldn't send it (HTTP ${res.status})`))
      .catch((err) => ctx.reply(`Couldn't hide the message: ${err.message ?? err}`));
  },
});

phoenix.ui.addMessageAction({
  label: "Decrypt Message",
  icon: "res://ic_mana_paper_lock",
  visible: (ctx) => INV_REGEX.test(ctx.message?.content ?? ""),
  onPress(ctx) {
    const message = ctx.message;
    phoenix.ui.toast("Decrypting…");
    tryPasswords(message.content)
      .then((secret) => {
        if (secret === null) return phoenix.ui.toast("None of your saved passwords open it. Add the right one in the plugin settings.");
        phoenix.enqueue(phoenix.gateway.messageUpdate, {
          ...message,
          embeds: [...(message.embeds ?? []), { type: "rich", description: secret, color: 0x45f5f5, footer: { text: "Decrypted message (only you see this)" } }],
        });
      })
      .catch((err) => phoenix.ui.toast(`Couldn't decrypt: ${err.message ?? err}`));
  },
});

phoenix.ui.addMessageAccessory({
  render: (ctx) => (INV_REGEX.test(ctx.message?.content ?? "") ? { text: "🔒 Hidden message (message menu → Decrypt Message)", color: 0xff45f5f5 } : null),
});
