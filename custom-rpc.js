// @description Equicord CustomRPC for Phoenix: a custom Rich Presence (Playing / Listening / Watching…) on your profile
// @version 1.0.0
// @author alex
// @permissions hooks

// Ported from Equicord src/plugins/customRPC (GPL-3.0-or-later), same fields. Equicord sets the
// activity through Discord's local RPC; Phoenix plugins can only add it to presence updates Phoenix
// itself sends, so it appears (and changes) the next time your presence updates: switch your
// status (for example Online → Idle → Online) after changing these settings, and again after
// restarting Discord. Images need an application ID; image URLs are turned into Discord asset
// links through that application. Needs the `hooks` permission.

const TYPES = { playing: 0, streaming: 1, listening: 2, watching: 3, competing: 5 };

const settings = phoenix.settings.define({
  enabled: { type: "switch", title: "Show the custom activity", default: true },
  type: {
    type: "select",
    title: "Activity type",
    options: Object.keys(TYPES).map((k) => ({ value: k, label: k[0].toUpperCase() + k.slice(1) })),
    default: "playing",
  },
  appName: { type: "text", title: "Name", description: "Shown as 'Playing <name>'", default: "" },
  appID: { type: "text", title: "Application ID", description: "Optional; needed for images", default: "", onChange: () => resolveImages() },
  details: { type: "text", title: "Details (first line)", default: "" },
  state: { type: "text", title: "State (second line)", default: "" },
  streamLink: { type: "text", title: "Stream link", description: "Twitch or YouTube URL, for Streaming", default: "" },
  timestamps: {
    type: "select",
    title: "Timestamp",
    options: [
      { value: "none", label: "None" },
      { value: "now", label: "Elapsed since Discord started" },
      { value: "custom", label: "Elapsed since a custom time" },
    ],
    default: "now",
  },
  startTime: { type: "text", title: "Custom start time", description: "Like 2026-11-29 18:00", default: "" },
  imageBig: { type: "text", title: "Large image", description: "Asset key or https URL", default: "", onChange: () => resolveImages() },
  imageBigTooltip: { type: "text", title: "Large image text", default: "" },
  imageSmall: { type: "text", title: "Small image", description: "Asset key or https URL", default: "", onChange: () => resolveImages() },
  imageSmallTooltip: { type: "text", title: "Small image text", default: "" },
  buttonOneText: { type: "text", title: "Button 1 text", default: "" },
  buttonOneURL: { type: "text", title: "Button 1 URL", default: "" },
  buttonTwoText: { type: "text", title: "Button 2 text", default: "" },
  buttonTwoURL: { type: "text", title: "Button 2 URL", default: "" },
});

const started = Date.now();
const assets = phoenix.storage.get("assets") ?? {}; // url -> "mp:…"

// Discord needs external images proxied through an application before an activity can use them.
function resolveImages() {
  const app = settings.appID.trim();
  const urls = [settings.imageBig, settings.imageSmall].filter((u) => /^https?:\/\//.test(u) && !assets[u]);
  if (!app || urls.length === 0 || !phoenix.discord?.post) return;
  phoenix.discord
    .post(`/applications/${app}/external-assets`, { urls })
    .then((res) => {
      if (!res.ok) return phoenix.log.warn(`external assets: HTTP ${res.status}`);
      for (const a of res.json()) assets[a.url] = `mp:${a.external_asset_path}`;
      phoenix.storage.set("assets", assets);
    })
    .catch((err) => phoenix.log.warn("external assets:", String(err)));
}
// Sunbird can only call Discord's API once Phoenix has made a request itself; resolve on the first
// few events after connecting rather than at load.
let tries = 0;
const retry = () => tries++ < 3 && resolveImages();
if (phoenix.gateway.readySupplemental) phoenix.on(phoenix.gateway.readySupplemental, retry);
if (phoenix.gateway.messageCreate) phoenix.on(phoenix.gateway.messageCreate, retry);

const image = (value) => (/^https?:\/\//.test(value) ? assets[value] : value) || undefined;

function activity() {
  if (!settings.enabled || !settings.appName.trim()) return null;
  const a = { name: settings.appName.trim(), type: TYPES[settings.type] ?? 0 };
  if (settings.appID.trim()) a.application_id = settings.appID.trim();
  if (settings.details) a.details = settings.details;
  if (settings.state) a.state = settings.state;
  if (a.type === 1 && settings.streamLink) a.url = settings.streamLink;
  if (settings.timestamps === "now") a.timestamps = { start: started };
  else if (settings.timestamps === "custom") {
    const t = Date.parse(settings.startTime.replace(" ", "T"));
    if (!Number.isNaN(t)) a.timestamps = { start: t };
  }
  const large = image(settings.imageBig);
  const small = image(settings.imageSmall);
  if (large || small) {
    a.assets = {};
    if (large) Object.assign(a.assets, { large_image: large, large_text: settings.imageBigTooltip || undefined });
    if (small) Object.assign(a.assets, { small_image: small, small_text: settings.imageSmallTooltip || undefined });
  }
  const buttons = [[settings.buttonOneText, settings.buttonOneURL], [settings.buttonTwoText, settings.buttonTwoURL]].filter(([t, u]) => t && u);
  if (buttons.length) {
    a.buttons = buttons.map(([t]) => t);
    a.metadata = { button_urls: buttons.map(([, u]) => u) };
  }
  return a;
}

phoenix.gateway.onSend?.(3, (presence) => {
  const mine = activity();
  if (!mine || !presence) return;
  const others = (presence.activities ?? []).filter((x) => !(x.name === mine.name && x.type === mine.type));
  presence.activities = [...others, mine];
});
