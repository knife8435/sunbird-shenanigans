// @description Equicord InRole for Phoenix: /inrole lists who has a role in this server
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/equicordplugins/inRole (GPL-3.0-or-later). Like Equicord, it can only
// list members Discord has told your client about: it asks Discord for the role's members (up to
// 100, when the server lets you) and adds everyone with the role seen in chat this session.

const seen = {}; // guildId -> userId -> roles[]

function remember(guildId, userId, roles) {
  if (!guildId || !userId || !Array.isArray(roles)) return;
  (seen[guildId] ??= {})[userId] = roles;
}
phoenix.on(phoenix.gateway.messageCreate, (m) => remember(m?.guild_id, m?.author?.id, m?.member?.roles));
if (phoenix.gateway.guildMemberUpdate) phoenix.on(phoenix.gateway.guildMemberUpdate, (u) => remember(u?.guild_id, u?.user?.id, u?.roles));
if (phoenix.gateway.guildMembersChunk) {
  phoenix.on(phoenix.gateway.guildMembersChunk, (c) => (c?.members ?? []).forEach((m) => remember(c.guild_id, m.user?.id, m.roles)));
}

async function guildOf(channelId) {
  const res = await phoenix.discord.get(`/channels/${channelId}`);
  return res.ok ? res.json().guild_id ?? null : null;
}

phoenix.commands.register({
  name: "inrole",
  description: "Who has a role: /inrole <@role, role id, or role name>",
  execute(args, ctx) {
    const query = args.trim().replace(/^<@&(\d+)>$/, "$1").replace(/^@/, "");
    if (!query || !ctx.channelId) return void ctx.reply("Usage: /inrole <role>");
    (async () => {
      const guildId = await guildOf(ctx.channelId);
      if (!guildId) return ctx.reply("This isn't a server channel");
      const roles = await phoenix.discord.get(`/guilds/${guildId}/roles`);
      const list = roles.ok ? roles.json() : [];
      const role = list.find((r) => r.id === query) ?? list.find((r) => r.name.toLowerCase() === query.toLowerCase());
      if (!role) return ctx.reply(`No role called "${query}"`);
      const ids = new Set();
      const res = await phoenix.discord.get(`/guilds/${guildId}/roles/${role.id}/member-ids`);
      if (res.ok) for (const id of res.json()) ids.add(String(id));
      for (const [userId, userRoles] of Object.entries(seen[guildId] ?? {})) if (userRoles.includes(role.id)) ids.add(userId);
      if (ids.size === 0) return ctx.reply(`Nobody with **${role.name}** that Discord has shown your client`);
      const shown = [...ids].slice(0, 60);
      ctx.reply(`**${role.name}** · ${ids.size}${res.ok ? "" : " seen"} member${ids.size === 1 ? "" : "s"}\n${shown.map((id) => `<@${id}>`).join(" ")}${ids.size > shown.length ? ` and ${ids.size - shown.length} more` : ""}`);
    })().catch((err) => ctx.reply(`Couldn't list the role: ${err.message ?? err}`));
  },
});
