// @description Equicord CleanChannelName for Phoenix: removes emoji and fancy letters from channel names
// @version 1.0.0
// @author alex
// @permissions gateway

// Ported from Equicord src/equicordplugins/cleanChannelName (GPL-3.0-or-later). Channel names are
// rewritten as Phoenix receives them, in this client only; restart Discord after turning it off to
// see the original names again. Equicord also restores the original while you edit a channel; on
// Phoenix, edit channel names with the plugin off.

const SMALL_CAPS = {
  ᴀ: "a", ʙ: "b", ᴄ: "c", ᴅ: "d", ᴇ: "e", ꜰ: "f", ɢ: "g", ʜ: "h", ɪ: "i", ᴊ: "j", ᴋ: "k", ʟ: "l", ᴍ: "m",
  ɴ: "n", ᴏ: "o", ᴘ: "p", ǫ: "q", ʀ: "r", ꜱ: "s", ᴛ: "t", ᴜ: "u", ᴠ: "v", ᴡ: "w", x: "x", ʏ: "y", ᴢ: "z",
};

// Channel types whose names keep spaces: voice (2), category (4), stage (13).
const SPACED = new Set([2, 4, 13]);

function clean(name, type) {
  if (typeof name !== "string") return name;
  const sep = SPACED.has(type) ? " " : "-";
  const out = name
    .normalize("NFKC")
    .replace(/[ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ]/g, (m) => SMALL_CAPS[m])
    .replace(/[^ -~]?\p{Extended_Pictographic}[^ -~]?/gu, "")
    .replace(/-?\|-?/g, sep)
    .replace(/-?[^\p{Letter}\p{Number} -~]-?/gu, sep)
    .replace(/-+/g, "-")
    .replace(/ {2,}/g, " ")
    .replace(/(^[- ]+|[- ]+$)/g, "");
  return out || name;
}

const fixChannel = (c) => {
  if (c && typeof c.name === "string") c.name = clean(c.name, c.type);
};
const fixGuild = (g) => {
  (g?.channels ?? []).forEach(fixChannel);
  (g?.threads ?? []).forEach(fixChannel);
};

const hook = (sig, fn) => sig && phoenix.hook(sig, { before: fn });
hook(phoenix.gateway.ready, (r) => void (r?.guilds ?? []).forEach(fixGuild));
hook(phoenix.gateway.guildCreate, (g) => void fixGuild(g));
hook(phoenix.gateway.channelCreate, (c) => void fixChannel(c));
hook(phoenix.gateway.channelUpdate, (c) => void fixChannel(c));
hook(phoenix.gateway.threadCreate, (c) => void fixChannel(c));
hook(phoenix.gateway.threadUpdate, (c) => void fixChannel(c));
