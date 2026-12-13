// @description Equicord FixFileExtensions for Phoenix: renames uploads with uncommon extensions (.jfif, .mkv, .tiff…) to ones Discord previews
// @version 1.0.0
// @author alex
// @permissions discord

// Ported from Equicord src/equicordplugins/fixFileExtensions (GPL-3.0-or-later), on the same upload
// requests Sunbird's anonymise-file-names rewrites. Turn one of the two off if you use both.

const extensionMap = {
  ogg: [".ogv", ".oga", ".ogx", ".ogm", ".spx", ".aac", ".wma"],
  jpg: [".jpe", ".jif", ".jfi", ".jfif", ".pjpeg", ".pjp", ".bmp", ".tiff", ".tif"],
  svg: [".svgz", ".ai", ".eps"],
  mp4: [".m4v", ".m4r", ".m4p", ".avi", ".mkv", ".wmv", ".flv", ".3gp"],
  m4a: [".m4b", ".aiff"],
  mov: [".movie", ".qt", ".asf", ".rm", ".rmvb"],
  png: [".ico", ".cur"],
};
const reverse = {};
for (const [target, exts] of Object.entries(extensionMap)) for (const ext of exts) reverse[ext] = `.${target}`;

function fixName(name) {
  if (typeof name !== "string" || /\.tar\.[a-z0-9]+$/i.test(name)) return name;
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return name;
  const fixed = reverse[name.slice(dot).toLowerCase()];
  return fixed ? name.slice(0, dot) + fixed : name;
}

function rename(list, key) {
  let changed = false;
  for (const file of list ?? []) {
    const fixed = fixName(file?.[key]);
    if (fixed !== file?.[key]) {
      file[key] = fixed;
      changed = true;
    }
  }
  return changed;
}

phoenix.discord.onRequest({ method: "POST", pathPrefix: "/channels/", pathSuffix: "/attachments" }, (req) => {
  const body = req.json();
  if (body && rename(body.files, "filename")) return { body };
});
phoenix.discord.onRequest({ method: "POST", pathPrefix: "/channels/", pathSuffix: "/messages" }, (req) => {
  const body = req.json();
  if (body && rename(body.attachments, "filename")) return { body };
});
