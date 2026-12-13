// @description Equicord MessageFetchTimer for Phoenix: shows how long a channel's messages took to load, in a chat bar button
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/equicordplugins/messageFetchTimer (GPL-3.0-or-later). Timed from the
// message request Phoenix makes to its response. Hover the clock for the last load time; press it to
// see it as a toast.

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#000" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.41V6h-2v7.24l4.88 2.93 1.03-1.72L13 12.41Z"/></svg>';

const settings = phoenix.settings.define({
  showMs: { type: "switch", title: "Show milliseconds", default: true },
  toast: { type: "switch", title: "Toast after every load", default: false },
});

const started = {};
let last = null;
const format = (ms) => (settings.showMs ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
const label = () => (last !== null ? `Messages loaded in ${format(last)}` : "Message load time");

const button = phoenix.ui.addComposerButton({
  icon: ICON,
  label: label(),
  onPress: () => phoenix.ui.toast(label()),
});

const filter = { method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" };
phoenix.discord.onRequest(filter, (req) => {
  if (/\/messages(\?|$)/.test(req.path)) started[req.path] = Date.now();
});
phoenix.discord.onResponse(filter, (res) => {
  const t0 = started[res.path];
  if (t0 === undefined) return;
  delete started[res.path];
  last = Date.now() - t0;
  button.update({ label: label() });
  if (settings.toast) phoenix.ui.toast(label());
});
