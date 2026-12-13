// @description Equicord PauseInvitesForever for Phoenix: /pauseinvites pauses (or resumes) this server's invites indefinitely
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/plugins/pauseInvitesForever (GPL-3.0-or-later). Equicord restores the
// "indefinitely" option in the server settings dialog; here it's a command for the current server.
// Needs the Manage Server permission.

async function guildOf(channelId) {
  const res = await phoenix.discord.get(`/channels/${channelId}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const id = res.json().guild_id;
  if (!id) throw new Error("not in a server channel");
  return id;
}

phoenix.commands.register({
  name: "pauseinvites",
  description: "Pause invites to this server indefinitely: /pauseinvites [off]",
  execute(args, ctx) {
    const resume = /^(off|resume|false)$/i.test(args.trim());
    if (!ctx.channelId) return;
    (async () => {
      const guildId = await guildOf(ctx.channelId);
      const guild = await phoenix.discord.get(`/guilds/${guildId}`);
      if (!guild.ok) throw new Error(`HTTP ${guild.status}`);
      const features = new Set(guild.json().features ?? []);
      if (resume) features.delete("INVITES_DISABLED");
      else features.add("INVITES_DISABLED");
      const res = await phoenix.discord.patch(`/guilds/${guildId}`, { features: [...features] });
      if (!res.ok) throw new Error(res.status === 403 ? "you need Manage Server" : `HTTP ${res.status}`);
      ctx.reply(resume ? "Invites resumed." : "Invites paused until you resume them with /pauseinvites off.");
    })().catch((err) => ctx.reply(`Couldn't change invites: ${err.message ?? err}`));
  },
});
