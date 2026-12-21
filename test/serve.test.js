const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { serve } = require("../src/serve");

test("preview serves the page, survives a broken build and reloads on change", { timeout: 10000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cv-serve-"));
  const file = path.join(dir, "page");
  fs.writeFileSync(file, "<body>one</body>");
  const render = () => {
    const text = fs.readFileSync(file, "utf8");
    if (text === "broken") throw new Error("broken build");
    return text;
  };
  const server = serve({ port: 0, watch: dir, render });
  await new Promise((resolve) => server.on("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const abort = new AbortController();
  try {
    const first = await (await fetch(url)).text();
    assert.match(first, /one<script>.*EventSource.*<\/script><\/body>/);
    assert.equal((await fetch(`${url}/nope`)).status, 404);

    const events = (await fetch(`${url}/reload`, { signal: abort.signal })).body.getReader();
    await events.read();

    fs.writeFileSync(file, "broken");
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.match(await (await fetch(url)).text(), /one/);

    fs.writeFileSync(file, "<body>two</body>");
    assert.match(Buffer.from((await events.read()).value).toString(), /data: reload/);
    assert.match(await (await fetch(url)).text(), /two/);
  } finally {
    abort.abort();
    server.closeAllConnections();
    server.close();
  }
});
