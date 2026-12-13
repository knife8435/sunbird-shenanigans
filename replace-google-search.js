// @description Equicord ReplaceGoogleSearch for Phoenix: message menu → Search With… looks the message up with the engine you choose
// @version 1.0.0
// @author alex
// @permissions http

// Ported from Equicord src/plugins/replaceGoogleSearch (GPL-3.0-or-later). Equicord replaces the
// "Search with Google" entry for selected text; Phoenix plugins can't read a selection, so this
// searches the whole message.

const ENGINES = {
  Google: "https://www.google.com/search?q=",
  DuckDuckGo: "https://duckduckgo.com/?q=",
  Brave: "https://search.brave.com/search?q=",
  Bing: "https://www.bing.com/search?q=",
  Yahoo: "https://search.yahoo.com/search?p=",
  Yandex: "https://yandex.com/search/?text=",
  GitHub: "https://github.com/search?q=",
  Reddit: "https://www.reddit.com/search?q=",
  Wikipedia: "https://wikipedia.org/w/index.php?search=",
  Startpage: "https://www.startpage.com/sp/search?query=",
  Kagi: "https://kagi.com/search?q=",
};

const settings = phoenix.settings.define({
  customEngineName: { type: "text", title: "Custom engine name", default: "" },
  customEngineURL: { type: "text", title: "Custom engine URL", description: "The query is appended, like https://example.com/?q=", default: "" },
});

function search(base, ctx) {
  const query = (ctx.message?.content ?? "").trim().slice(0, 500);
  if (!query) return phoenix.ui.toast("Nothing to search for");
  try {
    phoenix.ui.openUrl?.(base + encodeURIComponent(query));
  } catch (err) {
    phoenix.ui.toast(`Couldn't open the search: ${err}`);
  }
}

const children = Object.entries(ENGINES).map(([label, base]) => ({ label, onPress: (ctx) => search(base, ctx) }));
if (settings.customEngineName && settings.customEngineURL) {
  children.unshift({ label: settings.customEngineName, onPress: (ctx) => search(settings.customEngineURL, ctx) });
}

phoenix.ui.addMessageAction({
  label: "Search With…",
  icon: "res://ic_mana_magnifying_glass",
  visible: (ctx) => Boolean(ctx.message?.content?.trim()),
  children,
  onPress: (ctx) => search(ENGINES.Google, ctx),
});
