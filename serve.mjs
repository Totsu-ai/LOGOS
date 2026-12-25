// Only the client assets are exposed, including when run from a shared workspace.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const port = Number(process.env.PORT || 3000);
const types = { html: "text/html", css: "text/css", js: "text/javascript" };
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    const file = path === "/" ? "index.html" : path.slice(1);
    if (
      !["index.html", "style.css"].includes(file) &&
      !/^src\/[a-z]+\.js$/.test(file)
    ) {
      res.writeHead(404).end();
      return;
    }
    const bytes = await readFile(new URL("./" + file, import.meta.url));
    res.writeHead(200, {
      "Content-Type": types[file.split(".").pop()] + "; charset=utf-8",
      "Cache-Control": "no-cache",
    });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "0.0.0.0", () =>
  console.log("LOGOS listening on port " + port),
);
