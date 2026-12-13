// @description Equicord CustomCommands for Phoenix: save tags as your own slash commands (/tag-create, /tags, /tag-delete)
// @version 1.0.0
// @author alex

// Ported from Equicord src/plugins/customCommands (GPL-3.0-or-later). A tag's text may contain
// {{args}}, replaced by what you type after the command. Prefix the text with "ephemeral:" to show
// it only to you, like Equicord's ephemeral option.

const tags = phoenix.storage.get("tags") ?? {}; // name -> message
const registered = {};
const RESERVED = new Set(["tag-create", "tag-delete", "tags"]);

function registerTag(name) {
  registered[name]?.();
  registered[name] = phoenix.commands.register({
    name,
    description: `Custom command: ${tags[name].slice(0, 80)}`,
    execute(args, ctx) {
      let text = tags[name].replace(/\{\{args\}\}/g, args.trim());
      if (text.startsWith("ephemeral:")) return void ctx.reply(text.slice("ephemeral:".length).trim());
      return text;
    },
  });
}

const save = () => phoenix.storage.set("tags", tags);
for (const name of Object.keys(tags)) registerTag(name);

phoenix.commands.register({
  name: "tag-create",
  description: "Create a command: /tag-create name text ({{args}} = what follows the command)",
  execute(args, ctx) {
    const m = args.trim().match(/^([\w-]{1,32})\s+([\s\S]+)$/);
    if (!m) return void ctx.reply("Usage: /tag-create name text");
    const name = m[1].toLowerCase();
    if (RESERVED.has(name)) return void ctx.reply(`/${name} is reserved`);
    tags[name] = m[2];
    save();
    registerTag(name);
    ctx.reply(`Saved /${name}`);
  },
});

phoenix.commands.register({
  name: "tag-delete",
  description: "Delete a command you made: /tag-delete name",
  execute(args, ctx) {
    const name = args.trim().toLowerCase();
    if (!tags[name]) return void ctx.reply(`No tag named ${name}`);
    delete tags[name];
    save();
    registered[name]?.();
    delete registered[name];
    ctx.reply(`Deleted /${name}`);
  },
});

phoenix.commands.register({
  name: "tags",
  description: "List your custom commands",
  execute(_, ctx) {
    const names = Object.keys(tags).sort();
    ctx.reply(names.length ? names.map((n) => `**/${n}**: ${tags[n].slice(0, 100)}`).join("\n") : "No tags yet. Make one with /tag-create");
  },
});
