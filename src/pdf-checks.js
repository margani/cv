// Pure helpers for verify-pdf.js, kept apart so they can be unit tested.

// pdftotext wraps lines, de-hyphenates and breaks pages wherever it likes, so
// compare letters and digits only.
function squash(text) {
  return String(text).replace(/[^\p{L}\p{N}]/gu, "");
}

// Every sentence in cv.json that a parser must be able to read in one piece.
function passages(data) {
  const out = [...[data.summary].flat()];
  for (const skill of data.skills) out.push(skill.label ? `${skill.label}: ${skill.items}` : skill);
  for (const job of data.history.employment) {
    out.push(job.employer);
    for (const position of job.positions || [job]) out.push(position.title, ...[position.description || []].flat());
  }
  for (const education of data.history.education) out.push(education.school, education.description);
  for (const project of data.projects || []) out.push(project.description);
  return out.filter(Boolean);
}

function splitPassages(data, text) {
  const haystack = squash(text);
  return passages(data).filter((p) => !haystack.includes(squash(p)));
}

function expectedLinks(data) {
  const links = Object.values(data.details).filter((v) => /^https?:/.test(v));
  links.push(`mailto:${data.details.email}`);
  for (const project of data.projects || []) if (project.url) links.push(project.url);
  return links;
}

// Chrome writes the outline uncompressed, so the titles can be read directly.
function bookmarkTitles(pdf) {
  const source = Buffer.from(pdf).toString("latin1");
  return [...source.matchAll(/\/Title \(((?:\\.|[^\\)])*)\)/g)].map((m) => m[1]);
}

// "DevOps EngineerDevOps Engineer": Chrome repeats the title of a heading that
// break-inside:avoid pushed to the next page.
function doubledTitles(titles) {
  return titles.filter((t) => /^(.{4,})\1$/.test(t));
}

module.exports = { squash, passages, splitPassages, expectedLinks, bookmarkTitles, doubledTitles };
