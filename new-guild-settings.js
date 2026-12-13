// @description Equicord NewGuildSettings for Phoenix: mutes new servers and sets their notifications when you join
// @version 1.0.0
// @author alex
// @permissions gateway discord

// Ported from Equicord src/plugins/newGuildSettings (GPL-3.0-or-later). A server counts as new when
// Discord says you joined it in the last two minutes.

const settings = phoenix.settings.define({
  guild: { type: "switch", title: "Mute the server", default: true },
  messages: {
    type: "select",
    title: "Notifications",
    options: [
      { value: "3", label: "Server default" },
      { value: "0", label: "All messages" },
      { value: "1", label: "Only @mentions" },
      { value: "2", label: "Nothing" },
    ],
    default: "3",
  },
  everyone: { type: "switch", title: "Suppress @everyone and @here", default: true },
  role: { type: "switch", title: "Suppress all role @mentions", default: true },
  highlights: { type: "switch", title: "Suppress highlights", default: true },
  events: { type: "switch", title: "Mute new events", default: true },
  pushNotifications: { type: "switch", title: "Mobile push notifications", default: true },
});

const handled = new Set();

function payload() {
  const body = {
    muted: settings.guild,
    suppress_everyone: settings.everyone,
    suppress_roles: settings.role,
    mute_scheduled_events: settings.events,
    mobile_push: settings.pushNotifications,
    notify_highlights: settings.highlights ? 1 : 0,
  };
  if (settings.messages !== "3") body.message_notifications = parseInt(settings.messages, 10);
  return body;
}

phoenix.on(phoenix.gateway.guildCreate, (guild) => {
  const joined = Date.parse(guild?.joined_at ?? "");
  if (!guild?.id || handled.has(guild.id) || !(Date.now() - joined < 2 * 60 * 1000)) return;
  handled.add(guild.id);
  phoenix.discord
    .patch(`/users/@me/guilds/${guild.id}/settings`, payload())
    .then((res) => {
      if (res.ok) phoenix.ui.toast(`Applied your new-server settings to ${guild.name ?? "the server"}`);
      else phoenix.log.warn(`guild settings: HTTP ${res.status}`);
    })
    .catch((err) => phoenix.log.error("guild settings failed:", String(err)));
});
