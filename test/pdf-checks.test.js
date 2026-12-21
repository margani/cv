const test = require("node:test");
const assert = require("node:assert/strict");
const { splitPassages, passages, expectedLinks, bookmarkTitles, doubledTitles } = require("../src/pdf-checks");

const data = {
  summary: ["Runs multi-region clusters for two teams."],
  details: { email: "a@example.com", website: "https://example.com/", location: "Here" },
  skills: [{ label: "Cloud", items: "Azure" }],
  history: { employment: [{ employer: "Acme", title: "Engineer", description: ["Did work."] }], education: [] },
};
const head = "Here a@example.com";
const rest = "Cloud: Azure Engineer Acme Did work.";

test("splitPassages tolerates wrapping but reports a spliced sentence", () => {
  assert.ok(passages(data).length >= 5);
  assert.deepEqual(splitPassages(data, `${head} Runs multi\nregion clusters for two\fteams. ${rest}`), []);
  assert.deepEqual(splitPassages(data, `${head} Runs multi-region clusters\nHere\nfor two teams. ${rest}`), data.summary);
});

test("splitPassages reports passages that come out of order", () => {
  const swapped = `${head} ${rest} ${data.summary[0]}`;
  assert.ok(splitPassages(data, swapped).length > 0);
});

test("expectedLinks lists web links and mailto, not plain text", () => {
  assert.deepEqual(expectedLinks(data), ["https://example.com/", "mailto:a@example.com"]);
});

test("bookmark titles are read and doubled ones reported", () => {
  const titles = bookmarkTitles(Buffer.from("<</Title (Skills)>> <</Title (DevOps EngineerDevOps Engineer)>>"));
  assert.equal(titles.length, 2);
  assert.deepEqual(doubledTitles(titles), ["DevOps EngineerDevOps Engineer"]);
});
