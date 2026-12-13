// @description Equicord ServerInfo for Phoenix: /serverinfo shows details about the current server
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/equicordplugins/serverInfo (GPL-3.0-or-later). Equicord opens a modal
// from the server menu; here /serverinfo opens a sheet for the server you're in.

const VERIFICATION = ["None", "Low", "Medium", "High", "Highest"];
const created = (id) => new Date(Number(BigInt(id) >> 22n) + 1420070400000);
const date = (d) => d.toISOString().replace("T", " ").slice(0, 16) + " UTC";

function describe(g) {
  return [
    `Name: ${g.name}`,
    `ID: ${g.id}`,
    `Owner: <@${g.owner_id}> (${g.owner_id})`,
    `Created: ${date(created(g.id))}`,
    g.approximate_member_count != null && `Members: ${g.approximate_member_count} (${g.approximate_presence_count ?? "?"} online)`,
    `Boosts: ${g.premium_subscription_count ?? 0} (level ${g.premium_tier ?? 0})`,
    `Verification: ${VERIFICATION[g.verification_level] ?? g.verification_level}`,
    `Roles: ${(g.roles ?? []).length} · Emojis: ${(g.emojis ?? []).length} · Stickers: ${(g.stickers ?? []).length}`,
    g.vanity_url_code && `Vanity URL: discord.gg/${g.vanity_url_code}`,
    g.description && `Description: ${g.description}`,
    (g.features ?? []).length > 0 && `Features: ${[...g.features].sort().join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n");
}

phoenix.commands.register({
  name: "serverinfo",
  description: "Shows details about this server",
  execute(_, ctx) {
    if (!ctx.channelId) return;
    (async () => {
      const channel = await phoenix.discord.get(`/channels/${ctx.channelId}`);
      const guildId = channel.ok ? channel.json().guild_id : null;
      if (!guildId) return ctx.reply("This isn't a server channel");
      const res = await phoenix.discord.get(`/guilds/${guildId}?with_counts=true`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const g = res.json();
      const text = describe(g);
      const choice = await phoenix.ui.showSheet({ title: g.name, text, options: ["Copy"] });
      if (choice === 0) phoenix.ui.copy(text);
    })().catch((err) => ctx.reply(`Couldn't load the server: ${err.message ?? err}`));
  },
});
