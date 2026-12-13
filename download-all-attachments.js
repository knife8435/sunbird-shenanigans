// @description Equicord DownloadAllAttachments for Phoenix: message menu → Download All Attachments opens every file in the message
// @version 1.0.0
// @author alex
// @permissions http

// Ported from Equicord src/equicordplugins/downloadAllAttachments (GPL-3.0-or-later). Phoenix
// plugins can't write files, so each attachment opens in your browser to save.

const MAX = 10;
const files = (m) => m?.attachments ?? [];

phoenix.ui.addMessageAction({
  label: "Download All Attachments",
  icon: "res://ic_mana_angle_brackets",
  visible: (ctx) => files(ctx.message).length > 1,
  onPress(ctx) {
    const list = files(ctx.message).slice(0, MAX);
    let opened = 0;
    for (const file of list) {
      try {
        phoenix.ui.openUrl?.(file.url);
        opened++;
      } catch (err) {
        phoenix.log.warn("open failed:", String(err));
      }
    }
    if (opened < list.length) {
      phoenix.ui.copy(list.map((f) => f.url).join("\n"));
      phoenix.ui.toast("Some files couldn't open; all links are on the clipboard");
    } else {
      phoenix.ui.toast(`Opened ${opened} file${opened === 1 ? "" : "s"}`);
    }
  },
});
