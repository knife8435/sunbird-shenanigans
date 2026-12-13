// @description Equicord AutoDNDWhilePlaying for Phoenix: shows you as Do Not Disturb (or another status) while you're playing a game
// @version 1.0.0
// @author alex
// @permissions hooks

// Ported from Equicord src/plugins/autoDndWhilePlaying (GPL-3.0-or-later). Equicord flips your
// status setting; Phoenix plugins can't change settings, so the status in the presence Phoenix sends
// is replaced while a game is in it. Others see the new status; your own status picker doesn't
// change. Invisible is never overridden. Needs the `hooks` permission.

const settings = phoenix.settings.define({
  statusToSet: {
    type: "select",
    title: "Status while playing",
    options: [
      { value: "dnd", label: "Do Not Disturb" },
      { value: "idle", label: "Idle" },
      { value: "online", label: "Online" },
      { value: "invisible", label: "Invisible" },
    ],
    default: "dnd",
  },
});

phoenix.gateway.onSend?.(3, (presence) => {
  if (!presence || presence.status === "invisible") return;
  const playing = (presence.activities ?? []).some((a) => a?.type === 0);
  if (playing && presence.status !== settings.statusToSet) presence.status = settings.statusToSet;
});
