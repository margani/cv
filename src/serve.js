// Local preview: rebuild on changes in src/ and reload the open page. Replaces
// light-server, whose dependency tree kept raising security alerts.
const { execFileSync } = require("child_process");
const fs = require("fs");
const http = require("http");
const path = require("path");

// Added to the response only, so dist/index.html stays script-free.
const RELOAD = '<script>new EventSource("/reload").onmessage = () => location.reload()</script>';

// A new process each time: an in-process build keeps the lib.js and build.js
// that were loaded at start, so edits to them never showed up.
function freshBuild({ script = path.join("src", "build.js"), out = path.join("dist", "index.html") } = {}) {
  execFileSync(process.execPath, [script], { stdio: ["ignore", "inherit", "pipe"] });
  return fs.readFileSync(out, "utf8");
}

function serve({ port = 4000, watch = "src", render = freshBuild } = {}) {
  let html = render();
  const clients = new Set();
  const server = http.createServer((request, response) => {
    if (request.url === "/reload") {
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
      response.write("\n");
      clients.add(response);
      request.on("close", () => clients.delete(response));
    } else if (request.url === "/") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      response.end(html.replace("</body>", `${RELOAD}</body>`));
    } else {
      response.writeHead(404).end();
    }
  });

  let timer;
  const watcher = fs.watch(watch, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        html = render();
        for (const client of clients) client.write("data: reload\n\n");
      } catch (error) {
        // A half-saved cv.json must not stop the preview.
        console.error(error.message);
      }
    }, 100);
  });
  server.on("close", () => {
    clearTimeout(timer);
    watcher.close();
  });
  return server.listen(port, "127.0.0.1");
}

if (require.main === module) {
  serve().on("listening", () => console.log("http://127.0.0.1:4000/"));
}

module.exports = { serve, freshBuild };
