// @description Equicord FriendshipRanks for Phoenix: shows your friendship rank and how long you've been friends on profiles
// @version 1.1.0
// @author alex
// @permissions discord

// Ported from Equicord src/equicordplugins/friendshipRanks (GPL-3.0-or-later). Equicord shows the
// rank as a profile badge; Phoenix plugins can't add badges, so it is a profile tab instead. On
// Desktop Phoenix, Sunbird shows profile tabs as a "Friendship Rank" entry in the message menu
// (profile sections are not drawn on desktop at all).

const RANKS = [
  { title: "Sprout", emoji: "🌱", days: 0, description: "Your friendship is just starting" },
  { title: "Blooming", emoji: "🌸", days: 30, description: "Your friendship is getting there! (1 Month)" },
  { title: "Burning", emoji: "🔥", days: 90, description: "Your friendship has reached terminal velocity (3 Months)" },
  { title: "Fighter", emoji: "⚔️", days: 182.5, description: "Your friendship is strong (6 Months)" },
  { title: "Star", emoji: "⭐", days: 365, description: "Your friendship has been going on for a WHILE (1 Year)" },
  { title: "Royal", emoji: "👑", days: 730, description: "Your friendship has gone through thick and thin- a whole 2 years!" },
  { title: "Besties", emoji: "💖", days: 1826.25, description: "How do you even manage this??? (5 Years)" },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const CACHE_MS = 5 * 60 * 1000;
let cache = { at: 0, friends: null };

async function friendsSince() {
  if (cache.friends && Date.now() - cache.at < CACHE_MS) return cache.friends;
  const res = await phoenix.discord.get("/users/@me/relationships");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const friends = {};
  for (const rel of res.json()) {
    // Type 1 is a friend.
    if (rel.type === 1 && rel.since) friends[rel.id] = rel.since;
  }
  cache = { at: Date.now(), friends };
  return friends;
}

function rankFor(days) {
  let rank = RANKS[0];
  for (const r of RANKS) if (days >= r.days) rank = r;
  return rank;
}

// The rank line for `userId`, or null when you aren't friends.
async function rankText(userId, currentUserId) {
  if (!userId || userId === currentUserId) return null;
  const since = (await friendsSince())[userId];
  if (!since) return null;
  const days = Math.floor((Date.now() - new Date(since).getTime()) / DAY_MS);
  const rank = rankFor(days);
  const date = new Date(since).toISOString().slice(0, 10);
  return `${rank.emoji} ${rank.title} · friends since ${date} (${days} day${days === 1 ? "" : "s"})\n${rank.description}`;
}

phoenix.ui.addProfileTab({
  title: "Friendship Rank",
  async render(ctx) {
    if (ctx.userId && ctx.userId === ctx.currentUserId) return [{ type: "text", text: "That's you!" }];
    const text = await rankText(ctx.userId, ctx.currentUserId);
    return [{ type: "text", text: text ?? "You aren't friends with this user." }];
  },
});
