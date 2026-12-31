"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const zlib = require("zlib");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3001;
const HOST = "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".ico": "image/x-icon"
};

const SERVER_ID = String(Date.now());

const LIVE_CLIENT = `
<script>
(() => {
  let serverId = "${SERVER_ID}";
  let es = null;
  const connectLive = () => {
    if (es) return;
    es = new EventSource("/__live");
    es.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === "hello") {
          if (msg.id && msg.id !== serverId) safeReload();
          return;
        }
        if (msg.type === "css") {
          const clean = msg.file.replace(/^\\/+/, "");
          let swapped = false;
          document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
            const base = (link.getAttribute("href") || "").split("?")[0];
            if (base === clean || clean.endsWith(base)) {
              link.setAttribute("href", base + "?t=" + Date.now());
              swapped = true;
            }
          });
          if (swapped) return;
        }
        const st = window.Recap && window.Recap.app && window.Recap.app.state;
        if (st) {
          const wake = document.getElementById("wakeOverlay");
          sessionStorage.setItem("__recap_live_view", JSON.stringify({
            screenId: st.screenId,
            phase: st.phase,
            currentP3Sub: st.currentP3Sub,
            filmStep: st.filmStep,
            pizzaPanIdx: st.pizzaPanIdx,
            igView: st.igView,
            awake: !!(wake && wake.classList.contains("awake"))
          }));
        }
        safeReload();
      } catch {
        safeReload();
      }
    };
  };
  const closeLive = () => { try { es && es.close(); } catch {} es = null; };
  window.addEventListener("beforeunload", closeLive);
  window.addEventListener("pagehide", closeLive);
  const safeReload = () => {
    closeLive();
    location.reload();
  };
  const scheduleLive = () => setTimeout(connectLive, 800);
  if (document.readyState === "complete") scheduleLive();
  else window.addEventListener("load", scheduleLive, { once: true });
})();
</script>`;

const clients = new Set();

function broadcast(payload) {
  const frame = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of Array.from(clients)) {
    try {
      res.write(frame);
      if (payload.type === "reload") {
        res.end();
        clients.delete(res);
      }
    } catch {
      clients.delete(res);
    }
  }
}

let debounceTimer = null;
let pendingPayload = null;
let cachedIndex = null;

function notifyChange(relPath) {
  const norm = relPath.replace(/\\/g, "/");
  if (!/\.(html|css|js)$/i.test(norm)) return;
  if (/\.html$/i.test(norm)) cachedIndex = null;
  const isCss = /\.css$/i.test(norm);
  // If any HTML/JS changed in the same batch, prefer full reload
  if (!pendingPayload || (!isCss && pendingPayload.type === "css")) {
    pendingPayload = isCss ? { type: "css", file: norm } : { type: "reload", file: norm };
  }
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const out = pendingPayload;
    pendingPayload = null;
    if (out) {
      console.log(`[live] ${out.type}: ${out.file}`);
      broadcast(out);
    }
  }, 180);
}

for (const target of ["index.html", "scenes", "css", "js"]) {
  const full = path.join(ROOT, target);
  if (!fs.existsSync(full)) continue;
  const isDir = fs.statSync(full).isDirectory();
  fs.watch(full, { recursive: isDir }, (_ev, filename) => {
    const rel = isDir ? path.join(target, filename || "") : target;
    notifyChange(rel);
  });
}

function getLanIp() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) return net.address;
    }
  }
  return "127.0.0.1";
}

const server = http.createServer((req, res) => {
  let urlPath = "/";
  try {
    urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch {
    res.writeHead(400);
    res.end("Bad Request");
    return;
  }

  if (urlPath === "/__live") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      Connection: "keep-alive"
    });
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ type: "hello", id: SERVER_ID })}\n\n`);
    clients.add(res);
    const drop = () => clients.delete(res);
    req.on("close", drop);
    res.on("close", drop);
    return;
  }

  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = path.resolve(ROOT, rel);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== path.join(ROOT, "index.html")) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] || "application/octet-stream";

    if (filePath === path.join(ROOT, "index.html")) {
      const expandIncludes = (html, depth = 0) => {
        if (depth >= 3) return html;
        return html.replace(/<div\s+data-include="([^"]+)"><\/div>/g, (full, inc) => {
          const incPath = path.resolve(ROOT, inc);
          if (!incPath.startsWith(ROOT + path.sep)) return full;
          try {
            return expandIncludes(fs.readFileSync(incPath, "utf8"), depth + 1);
          } catch {
            return full;
          }
        });
      };
      const sendIndex = (entry) => {
        const acceptGzip = /\bgzip\b/i.test(req.headers["accept-encoding"] || "");
        const body = acceptGzip ? entry.gz : entry.raw;
        const headers = {
          "Content-Type": mime,
          "Content-Length": body.length,
          "Cache-Control": "no-cache",
          Vary: "Accept-Encoding"
        };
        if (acceptGzip) headers["Content-Encoding"] = "gzip";
        res.writeHead(200, headers);
        res.end(body);
      };
      if (cachedIndex) {
        sendIndex(cachedIndex);
        return;
      }
      fs.readFile(filePath, "utf8", (readErr, html) => {
        if (readErr) {
          res.writeHead(500);
          res.end("Read error");
          return;
        }
        const merged = expandIncludes(html);
        const injected = merged.replace("</body>", `${LIVE_CLIENT}\n</body>`);
        const raw = Buffer.from(injected, "utf8");
        cachedIndex = { raw, gz: zlib.gzipSync(raw, { level: 6 }) };
        sendIndex(cachedIndex);
      });
      return;
    }

    const isStaticAsset = filePath.startsWith(path.join(ROOT, "assets") + path.sep);
    const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
    const cacheHeader = isStaticAsset ? "public, max-age=3600" : "no-cache";

    if (!req.headers.range && req.headers["if-none-match"] === etag) {
      res.writeHead(304, { ETag: etag, "Cache-Control": cacheHeader });
      res.end();
      return;
    }

    if (req.headers.range) {
      const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
        if (!Number.isFinite(start) || !Number.isFinite(end) || start >= stat.size || start > end) {
          res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
          res.end();
          return;
        }
        res.writeHead(206, {
          "Content-Type": mime,
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": end - start + 1,
          ETag: etag,
          "Cache-Control": cacheHeader
        });
        const stream = fs.createReadStream(filePath, { start, end });
        res.on("close", () => stream.destroy());
        stream.pipe(res);
        return;
      }
    }

    res.writeHead(200, {
      "Content-Type": mime,
      "Content-Length": stat.size,
      "Accept-Ranges": "bytes",
      ETag: etag,
      "Cache-Control": cacheHeader
    });
    const stream = fs.createReadStream(filePath);
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  });
});

server.keepAliveTimeout = 2000;
let activePort = PORT;
server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    activePort += 1;
    server.listen(activePort, HOST);
    return;
  }
  throw err;
});

server.listen(activePort, HOST, () => {
  console.log(`RECAP Live Dev Server dang chay:`);
  console.log(`  Local : http://localhost:${activePort}`);
  console.log(`  Wi-Fi : http://${getLanIp()}:${activePort}`);
  console.log(`  Jump  : http://localhost:${activePort}/?scene=pizza  (lock|fb|dating|chat|ig|cinema|july|pickup|pizza|rain|confess|p4|p6)`);
});
