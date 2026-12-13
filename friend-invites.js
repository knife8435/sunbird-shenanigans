// @description Equicord FriendInvites for Phoenix: /create-friend-invite, /view-friend-invites and /revoke-friend-invites
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/plugins/friendInvites (GPL-3.0-or-later). Replies are local messages,
// shown only to you, like Equicord's bot messages.

const unix = (iso) => Math.round(new Date(iso).getTime() / 1000);

async function call(method, path, body) {
  const res =
    method === "post" ? await phoenix.discord.post(path, body ?? {}) : await phoenix.discord[method](path);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.status === 204 ? null : res.json();
}

const fail = (ctx) => (err) => ctx.reply(`Friend invite request failed: ${err}`);

phoenix.commands.register({
  name: "create-friend-invite",
  description: "Generates a friend invite link",
  execute(_, ctx) {
    return call("post", "/users/@me/invites")
      .then((invite) =>
        ctx.reply(
          `discord.gg/${invite.code} · Expires: <t:${unix(invite.expires_at)}:R> · Max uses: \`${invite.max_uses}\``,
        ),
      )
      .catch(fail(ctx));
  },
});

phoenix.commands.register({
  name: "view-friend-invites",
  description: "Lists your active friend invites",
  execute(_, ctx) {
    return call("get", "/users/@me/invites")
      .then((invites) => {
        const lines = (invites ?? []).map(
          (i) => `_discord.gg/${i.code}_ · Expires: <t:${unix(i.expires_at)}:R> · Times used: \`${i.uses}/${i.max_uses}\``,
        );
        ctx.reply(lines.join("\n") || "You have no active friend invites!");
      })
      .catch(fail(ctx));
  },
});

phoenix.commands.register({
  name: "revoke-friend-invites",
  description: "Revokes all your friend invites",
  execute(_, ctx) {
    return call("delete", "/users/@me/invites")
      .then(() => ctx.reply("All friend invites have been revoked."))
      .catch(fail(ctx));
  },
});
