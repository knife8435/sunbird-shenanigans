// @description Equicord TriviaAI for Phoenix: message menu → Answer With AI asks an AI model (OpenRouter or any OpenAI-compatible API) about a message
// @version 1.0.0
// @author alex
// @permissions discord http messages

// Ported from Equicord src/equicordplugins/triviaAI (GPL-3.0-or-later), same settings and API.
// Equicord can put the answer in the message box; Phoenix plugins can't write there, so answers
// either show only to you or are sent as a reply.

const settings = phoenix.settings.define({
  apiKey: { type: "secret", title: "API key", description: "For the endpoint below (an OpenRouter key by default)" },
  model: { type: "text", title: "Model", default: "google/gemini-3-flash-preview" },
  endpoint: { type: "text", title: "Endpoint", description: "OpenAI-compatible chat completions URL", default: "https://openrouter.ai/api/v1/chat/completions" },
  systemPrompt: {
    type: "text",
    multiline: true,
    title: "System prompt",
    description: "Placeholders: {current_user}, {current_time}",
    default:
      "You are a helpful assistant who answers questions for the user in a concise and short way while using the least amount of words and punctuation.\nCurrent user: {current_user}\nCurrent time: {current_time}",
  },
  maxTokens: { type: "number", title: "Max tokens", default: 256 },
  contextMessages: { type: "number", title: "Previous messages as context", default: 0 },
  prependName: { type: "switch", title: "Prefix messages with the author's name", default: true },
  answerMode: {
    type: "select",
    title: "Answer",
    options: [
      { value: "bot", label: "Show only to me" },
      { value: "autoreply", label: "Send as a reply" },
    ],
    default: "bot",
  },
});

let me = null;
phoenix.discord.me().then((u) => (me = u)).catch(() => {});

const name = (m) => m.author?.global_name ?? m.author?.username ?? "user";
const text = (m) => (settings.prependName ? `${name(m)}: ` : "") + (m.content || "[no text]");

async function context(ctx) {
  const n = Math.min(20, Math.max(0, Math.round(settings.contextMessages)));
  if (!n) return [];
  const res = await phoenix.discord.get(`/channels/${ctx.channelId}/messages?before=${ctx.messageId}&limit=${n}`);
  return res.ok ? res.json().reverse() : [];
}

async function answer(ctx) {
  if (!settings.apiKey || !settings.endpoint || !settings.model) throw new Error("set an API key, endpoint and model in the plugin settings");
  const system = settings.systemPrompt
    .replace("{current_user}", me ? `${me.global_name ?? me.username}` : "unknown")
    .replace("{current_time}", new Date().toString());
  const history = (await context(ctx)).map((m) => ({ role: m.author?.id === me?.id ? "assistant" : "user", content: text(m) }));
  const res = await phoenix.fetch(settings.endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${settings.apiKey}`, "Content-Type": "application/json" },
    body: {
      model: settings.model,
      max_tokens: Math.max(16, Math.round(settings.maxTokens)),
      messages: [{ role: "system", content: system }, ...history, { role: "user", content: text(ctx.message) }],
    },
  });
  if (!res.ok) throw new Error(`the AI endpoint answered HTTP ${res.status}`);
  const reply = res.json().choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error("the model sent no answer");
  return reply;
}

phoenix.ui.addMessageAction({
  label: "Answer With AI",
  icon: "res://ic_mana_puzzle_piece_plus",
  visible: (ctx) => Boolean(ctx.message?.content),
  onPress(ctx) {
    phoenix.ui.toast("Asking the AI…");
    answer(ctx)
      .then((reply) => {
        if (settings.answerMode === "autoreply") {
          return phoenix.discord.post(`/channels/${ctx.channelId}/messages`, {
            content: reply.slice(0, 2000),
            message_reference: { message_id: ctx.messageId, channel_id: ctx.channelId },
          });
        }
        phoenix.messages.addLocal(ctx.channelId, reply.slice(0, 4000), { author: "TriviaAI" });
      })
      .catch((err) => phoenix.ui.toast(`TriviaAI: ${err.message ?? err}`));
  },
});
