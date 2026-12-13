// @description Equicord GoogleThat for Phoenix: /googlethat sends a search link for your query
// @version 1.0.0
// @author alex

// Ported from Equicord src/equicordplugins/googleThat (GPL-3.0-or-later).

const ENGINES = {
  Google: "https://www.google.com/search?q=",
  Bing: "https://www.bing.com/search?q=",
  Yahoo: "https://search.yahoo.com/search?p=",
  DuckDuckGo: "https://duckduckgo.com/?q=",
  Baidu: "https://www.baidu.com/s?wd=",
  Yandex: "https://yandex.com/search/?text=",
  Ecosia: "https://www.ecosia.org/search?q=",
  Ask: "https://www.ask.com/web?q=",
  AOL: "https://search.aol.com/aol/search?q=",
  LetMeGoogleThatForYou: "https://letmegooglethat.com/?q=",
};

const settings = phoenix.settings.define({
  defaultEngine: {
    type: "select",
    title: "Search engine",
    options: [...Object.keys(ENGINES).map((e) => ({ value: e, label: e })), { value: "custom", label: "Custom" }],
    default: "Google",
  },
  customEngineURL: { type: "text", title: "Custom engine URL", description: "The query is appended, like https://example.com/?q=", default: "" },
  hyperlink: { type: "switch", title: "Link the query text", description: "Send [query](link) instead of the bare link", default: true },
  noEmbed: { type: "switch", title: "No embed", description: "Wrap the link in <> so it doesn't embed", default: false },
});

phoenix.commands.register({
  name: "googlethat",
  description: "Sends a search link: /googlethat how to exit vim",
  execute(args, ctx) {
    const query = args.trim();
    if (!query) return void ctx.reply("Usage: /googlethat <query>");
    const base = settings.defaultEngine === "custom" ? settings.customEngineURL : ENGINES[settings.defaultEngine];
    if (!base) return void ctx.reply("Set a custom engine URL in the plugin settings first");
    const url = base + encodeURIComponent(query);
    const link = settings.noEmbed ? `<${url}>` : url;
    return settings.hyperlink ? `[${query.replace(/[[\]]/g, "")}](${link})` : link;
  },
});
