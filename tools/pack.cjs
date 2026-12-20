// Bundle the same classic scripts and stylesheet that index.html loads normally.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const html = read("index.html")
  .replace(
    /<link rel="stylesheet" href="style.css"\s*\/?>/,
    () => "<style>\n" + read("style.css") + "</style>",
  )
  .replace(
    /<script src="(src\/[\w-]+\.js)"><\/script>/g,
    (_, file) => "<script>\n" + read(file) + "</script>",
  );
if (/<script src=|<link rel="stylesheet"/.test(html)) throw Error("Unbundled resource");
const out = path.join(root, "dist", "6.3-Astra-Exploration.html");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log("Created", path.relative(root, out));
