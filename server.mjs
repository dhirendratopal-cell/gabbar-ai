import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { onRequestGet as configGet } from "./functions/api/config.js";
import { onRequestGet as projectsGet, onRequestPost as projectsPost } from "./functions/api/projects.js";

const env = { MOCK_MODE: process.env.MOCK_MODE || "true", ...process.env };
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };

async function sendWebResponse(res, response) {
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/config") return sendWebResponse(res, configGet({ env }));
    if (url.pathname === "/api/projects") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const request = new Request(url, { method: req.method, headers: req.headers, body: req.method === "POST" ? Buffer.concat(chunks) : undefined });
      return sendWebResponse(res, req.method === "POST" ? await projectsPost({ request, env }) : await projectsGet({ request, env }));
    }
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    if (!["index.html", "styles.css", "app.js"].includes(file)) { res.writeHead(404); return res.end("Not found"); }
    const body = await readFile(join("public", file));
    res.writeHead(200, { "Content-Type": types[extname(file)] });
    res.end(body);
  } catch (error) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: error.message }));
  }
}).listen(Number(process.env.PORT || 8787), () => console.log(`GABBAR AI local: http://localhost:${process.env.PORT || 8787} (MOCK_MODE=${env.MOCK_MODE})`));
