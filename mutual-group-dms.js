// @description Equicord MutualGroupDMs for Phoenix: shows the group DMs you share with someone on their profile
// @version 1.1.0
// @author alex
// @permissions discord

// Ported from Equicord src/plugins/mutualGroupDMs (GPL-3.0-or-later). Like Equicord, a profile tab
// lists the groups; on Desktop Phoenix, Sunbird shows profile tabs as a "Mutual Groups" entry in
// the message menu (profile sections are not drawn on desktop at all).

const CACHE_MS = 60 * 1000;
let cache = { at: 0, groups: null };

async function groupDms() {
  if (cache.groups && Date.now() - cache.at < CACHE_MS) return cache.groups;
  const res = await phoenix.discord.get("/users/@me/channels");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // Type 3 is a group DM.
  const groups = res.json().filter((c) => c.type === 3);
  cache = { at: Date.now(), groups };
  return groups;
}

const nameOf = (group) =>
  group.name ||
  (group.recipients ?? []).map((u) => u.global_name || u.username).join(", ") ||
  "Unnamed group";

// Bullet list of the group DMs shared with `userId`, or null when there are none.
async function sharedGroups(userId) {
  if (!userId) return null;
  const shared = (await groupDms()).filter((g) => (g.recipients ?? []).some((u) => u.id === userId));
  return shared.length ? shared.map((g) => `• ${nameOf(g)}`).join("\n") : null;
}

phoenix.ui.addProfileTab({
  title: "Mutual Groups",
  async render(ctx) {
    if (ctx.userId && ctx.userId === ctx.currentUserId) return [{ type: "text", text: "That's you!" }];
    const text = await sharedGroups(ctx.userId);
    return [{ type: "text", text: text ?? "No group DMs in common." }];
  },
});
