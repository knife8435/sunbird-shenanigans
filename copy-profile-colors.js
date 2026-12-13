// @description Equicord CopyProfileColors for Phoenix: message menu → Copy Profile Colors copies the author's profile theme colors
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/equicordplugins/copyProfileColors (GPL-3.0-or-later). Equicord adds it to
// the user menu; Phoenix has none for plugins, so it's in the message menu for the author.

const hex = (n) => `#${Number(n).toString(16).padStart(6, "0")}`;

phoenix.ui.addMessageAction({
  label: "Copy Profile Colors",
  icon: "message.actions.copy_text",
  visible: (ctx) => Boolean(ctx.message?.author?.id),
  onPress(ctx) {
    const id = ctx.message.author.id;
    phoenix.discord
      .get(`/users/${id}/profile`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const colors = res.json().user_profile?.theme_colors;
        if (!Array.isArray(colors) || colors.length < 2) return phoenix.ui.toast("No profile colors found!");
        phoenix.ui.copy(`Primary-color ${hex(colors[0])}, Secondary-Color ${hex(colors[1])}`);
        phoenix.ui.toast("Profile colors copied to clipboard!");
      })
      .catch((err) => phoenix.ui.toast(`Couldn't load the profile: ${err.message ?? err}`));
  },
});
