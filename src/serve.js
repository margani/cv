// Local preview: rebuild on changes in src/ and reload the open page. Replaces
// light-server, whose dependency tree kept raising security alerts.
const fs = require("fs");
const http = require("http");
const { build } = require("./build");

// Added to the response only, so dist/index.html stays script-free.
const RELOAD = '<script>new EventSource("/reload").onmessage = () => location.reload()</script>';

function serve({ port = 4000, watch = "src", render = build } = {}) {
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

module.exports = { serve };
