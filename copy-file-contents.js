// @description Equicord CopyFileContents for Phoenix: view and copy the contents of text file attachments
// @version 1.0.0
// @author alex
// @permissions http

// Ported from Equicord src/plugins/copyFileContents (GPL-3.0-or-later). Equicord adds a button to
// the attachment; Phoenix has no attachment hook, so the action is in the message menu.

const TEXT_EXT =
  /\.(txt|md|log|json|jsonc|ya?ml|toml|ini|cfg|conf|csv|tsv|xml|html?|css|s[ac]ss|less|js|mjs|cjs|jsx|ts|tsx|py|rb|rs|go|java|kt|kts|c|h|cc|cpp|hpp|cs|swift|php|lua|sh|bash|zsh|ps1|bat|cmd|sql|diff|patch|gradle|properties|env|gitignore|dockerfile|vue|svelte|astro|r|pl|dart|zig|nim|ex|exs|erl|hs|clj|scala|ml|fs|vb|asm|s)$/i;
const MAX_BYTES = 512 * 1024;

const textAttachments = (message) =>
  (message?.attachments ?? []).filter(
    (a) => (a.content_type ?? "").startsWith("text/") || /json|xml|javascript/.test(a.content_type ?? "") || TEXT_EXT.test(a.filename ?? ""),
  );

async function show(attachment) {
  if ((attachment.size ?? 0) > MAX_BYTES) {
    phoenix.ui.toast(`${attachment.filename} is too large to show (over 512 KB)`);
    return;
  }
  const res = await phoenix.fetch(attachment.url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = res.text();
  const choice = await phoenix.ui.showSheet({
    title: attachment.filename,
    text,
    monospace: true,
    highlight: true,
    options: ["Copy"],
  });
  if (choice === 0) {
    phoenix.ui.copy(text);
    phoenix.ui.toast("File contents copied to clipboard!");
  }
}

phoenix.ui.addMessageAction({
  label: "Copy File Contents",
  icon: "message.actions.copy_text",
  visible: (ctx) => textAttachments(ctx.message).length > 0,
  onPress(ctx) {
    const files = textAttachments(ctx.message);
    if (files.length === 0) return phoenix.ui.toast("No text attachments in this message");
    const run = (file) =>
      show(file).catch((err) => {
        phoenix.log.error("fetch attachment failed:", String(err));
        phoenix.ui.toast("Could not load the file");
      });
    if (files.length === 1) return void run(files[0]);
    phoenix.ui.choose({ title: "Which file?", options: files.map((f) => f.filename) }).then((index) => {
      if (index >= 0) run(files[index]);
    });
  },
});
