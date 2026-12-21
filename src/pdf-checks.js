// Pure helpers for verify-pdf.js, kept apart so they can be unit tested.

// pdftotext wraps lines, de-hyphenates and breaks pages wherever it likes, so
// compare letters and digits only.
function squash(text) {
  return String(text).replace(/[^\p{L}\p{N}]/gu, "");
}

// Everything in cv.json a parser must be able to read, in the order the page
// shows it.
function passages(data) {
  const out = [data.title, data.details.location, data.details.email, ...[data.summary].flat()];
  for (const skill of data.skills) out.push(skill.label ? `${skill.label}: ${skill.items}` : skill);
  for (const job of data.history.employment) {
    if (job.positions) out.push(job.employer);
    for (const position of job.positions || [job]) {
      out.push(position.title, job.positions ? null : job.employer, ...[position.description || []].flat());
    }
  }
  for (const role of data.history.earlier || []) {
    out.push(role.note || `${role.title}, ${role.employer}, ${role.location}`);
  }
  for (const education of data.history.education) out.push(education.school, education.description);
  for (const project of data.projects || []) out.push(project.title, project.description);
  return out.filter(Boolean);
}

// Passages that are split, missing, or come before the one preceding them.
function splitPassages(data, text) {
  const haystack = squash(text);
  let from = 0;
  return passages(data).filter((passage) => {
    const at = haystack.indexOf(squash(passage), from);
    if (at < 0) return true;
    from = at + squash(passage).length;
    return false;
  });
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
