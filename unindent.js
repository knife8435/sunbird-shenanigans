// @description Equicord Unindent for Phoenix: trims leading indentation from code blocks you send and receive
// @version 1.1.0
// @author alex
// @permissions gateway messages discord

// Ported from Equicord src/plugins/unindent (GPL-3.0-or-later). Equicord rewrites code blocks
// when Discord renders them; Phoenix has no render hook for message text, so incoming messages are
// rewritten as the gateway delivers them instead (only in this client).

function unindent(str) {
  // Users can't send tabs (they become spaces), but bots can, so treat a tab as 4 spaces.
  str = str.replace(/\t/g, "    ");
  const indents = str.match(/^ *(?=\S)/gm);
  const minIndent = indents ? indents.reduce((min, cur) => Math.min(min, cur.length), Infinity) : 0;
  if (!minIndent || minIndent === Infinity) return str;
  return str.replace(new RegExp(`^ {${minIndent}}`, "gm"), "");
}

function unindentMessage(content) {
  if (typeof content !== "string" || !content.includes("```")) return content;
  return content.replace(/```(.|\n)*?```/g, (block) => {
    const lines = block.split("\n");
    if (lines.length < 2) return block; // inline code block
    let suffix = "";
    if (lines[lines.length - 1] === "```") suffix = lines.pop();
    return `${lines[0]}\n${unindent(lines.slice(1).join("\n"))}\n${suffix}`;
  });
}

phoenix.messages.onSend((text) => {
  const out = unindentMessage(text);
  return out !== text ? out : undefined;
});

const rewrite = {
  before(message) {
    if (message && typeof message.content === "string") {
      message.content = unindentMessage(message.content);
    }
  },
};
if (phoenix.gateway.messageCreate) phoenix.hook(phoenix.gateway.messageCreate, rewrite);
if (phoenix.gateway.messageUpdate) phoenix.hook(phoenix.gateway.messageUpdate, rewrite);

// Chat history loads through Discord's REST API rather than the gateway; rewrite it the same way.
const rewriteHistory = (m) => { const before = m?.content; rewrite.before(m); return m?.content !== before; };
phoenix.discord.onResponse({ method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" }, (res) => {
  if (res.status !== 200 || !/\/messages(\?|$)/.test(res.path)) return;
  const list = res.json();
  if (!Array.isArray(list)) return;
  let changed = false;
  for (const m of list) changed = rewriteHistory(m) || changed;
  if (changed) return { body: list };
});
