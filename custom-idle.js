// @description Equicord CustomIdle for Phoenix: stops Discord from setting you to Idle when you're away from the keyboard
// @version 1.0.0
// @author alex
// @permissions hooks

// Ported from Equicord src/plugins/customIdle (GPL-3.0-or-later). Equicord can also change the idle
// timeout; Phoenix's timer isn't reachable from plugins, so this only turns auto-idle off: presence
// updates Phoenix sends because you went AFK keep your chosen status. An Idle status you pick
// yourself is left alone. Needs the `hooks` permission.

const settings = phoenix.settings.define({
  disableAutoIdle: { type: "switch", title: "Never go idle automatically", default: true },
});

phoenix.gateway.onSend?.(3, (presence) => {
  if (!settings.disableAutoIdle || !presence || presence.status !== "idle") return;
  // Auto-idle is sent with afk set and `since` the time you went away; a picked Idle has neither.
  if (!presence.afk && !presence.since) return;
  presence.status = phoenix.storage.get("status") ?? "online";
  presence.since = 0;
  presence.afk = false;
});

// Remember the last status you picked, so auto-idle falls back to it rather than to Online.
phoenix.gateway.onSend?.(3, (presence) => {
  if (presence?.status && !presence.afk && !presence.since && presence.status !== "idle") phoenix.storage.set("status", presence.status);
});
