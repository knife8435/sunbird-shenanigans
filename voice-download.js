// @description Equicord VoiceDownload for Phoenix: message menu → Download Voice Message opens the recording to save
// @version 1.0.0
// @author alex
// @permissions http

// Ported from Equicord src/equicordplugins/voiceDownload (GPL-3.0-or-later). Like Equicord, the file
// opens in your browser, where you can save it.

const IS_VOICE_MESSAGE = 1 << 13;
const voiceFile = (m) =>
  (m?.flags ?? 0) & IS_VOICE_MESSAGE ? (m.attachments ?? []).find((a) => (a.content_type ?? "").startsWith("audio/") || /\.ogg$/i.test(a.filename ?? "")) : null;

phoenix.ui.addMessageAction({
  label: "Download Voice Message",
  icon: "res://ic_mana_angle_brackets",
  visible: (ctx) => Boolean(voiceFile(ctx.message)),
  onPress(ctx) {
    const file = voiceFile(ctx.message);
    if (!file) return phoenix.ui.toast("Not a voice message");
    try {
      phoenix.ui.openUrl?.(file.url);
    } catch {
      phoenix.ui.copy(file.url);
      phoenix.ui.toast("Copied the file link");
    }
  },
});
