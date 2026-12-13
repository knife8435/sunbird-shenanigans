// @description Equicord MessageClickActions for Phoenix: double-click a message to reply, or your own to edit it
// @version 1.0.0
// @author alex
// @permissions hooks

// Desktop port of Sunbird's taptap (EUPL-1.2, mantikafasi), the Phoenix form of Equicord's
// MessageClickActions (GPL-3.0-or-later). On mobile taptap has to turn double-taps on in Phoenix's
// view tree and press the item in a hidden action sheet; Desktop Phoenix already reports double
// clicks on message rows, and `ev.press` presses a message menu item without showing the menu.
// Equicord's backspace-and-click to delete has no Phoenix equivalent (plugins don't see held keys).

const settings = phoenix.settings.define({
  reply: {
    type: "switch",
    title: "Double-click to reply",
    description: "Double-click any message to start replying to it",
    default: true,
  },
  editOwn: {
    type: "switch",
    title: "Edit own messages",
    description: "Double-click your own messages to edit them instead of replying",
    default: true,
  },
});

function actionFor(ev) {
  const own = ev.currentUserId != null && ev.message?.author?.id === ev.currentUserId;
  if (own && settings.editOwn) return "message.actions.edit";
  return settings.reply ? "message.actions.reply" : null;
}

const off = phoenix.ui.onEvent?.(
  "rowDoubleTap",
  (ev) => {
    if (!ev.messageId || typeof ev.press !== "function") return false;
    const action = actionFor(ev);
    if (!action) return false;
    ev.press(action);
    return true;
  },
  { intercept: true },
);
if (off) phoenix.onUnload(off);
else phoenix.log.warn("message-click-actions: this Sunbird has no double-click events");
