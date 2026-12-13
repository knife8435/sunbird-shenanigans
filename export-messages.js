// @description Equicord ExportMessages for Phoenix: message menu → Export Message copies a message as text or JSON
// @version 1.0.0
// @author alex

// Ported from Equicord src/equicordplugins/exportMessages (GPL-3.0-or-later). Equicord saves a
// file; Phoenix plugins can't write files, so the export goes to the clipboard and a viewer.

function asText(m) {
  const who = m.author?.global_name ? `${m.author.global_name} (@${m.author.username})` : `@${m.author?.username ?? "unknown"}`;
  const lines = [`[${m.timestamp ?? ""}] ${who}:`, m.content || ""];
  for (const a of m.attachments ?? []) lines.push(`Attachment: ${a.filename} ${a.url}`);
  for (const e of m.embeds ?? []) if (e.url || e.title) lines.push(`Embed: ${[e.title, e.url].filter(Boolean).join(" ")}`);
  if (m.edited_timestamp) lines.push(`(edited ${m.edited_timestamp})`);
  return lines.filter((l, i) => i === 0 || l).join("\n");
}

function exportAs(format, ctx) {
  const m = ctx.message;
  if (!m) return phoenix.ui.toast("Message not loaded");
  const text = format === "json" ? JSON.stringify(m, null, 2) : asText(m);
  phoenix.ui.copy(text);
  phoenix.ui.showSheet({ title: `Exported as ${format === "json" ? "JSON" : "text"} (copied)`, text, monospace: format === "json", highlight: format === "json" });
}

phoenix.ui.addMessageAction({
  label: "Export Message",
  icon: "message.actions.copy_text",
  visible: (ctx) => Boolean(ctx.message),
  children: [
    { label: "As text", onPress: (ctx) => exportAs("text", ctx) },
    { label: "As JSON", onPress: (ctx) => exportAs("json", ctx) },
  ],
  onPress: (ctx) => exportAs("text", ctx),
});
