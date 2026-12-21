// Exit 0 only if every check ran and passed; exit 2 if poppler is missing.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { splitPassages, expectedLinks, bookmarkTitles, doubledTitles } = require("./pdf-checks");

const data = JSON.parse(fs.readFileSync("src/cv.json", "utf8"));
const file = path.join("latest", data.output.fileName);
const MAX_PAGES = 2;

function run(cmd, args) {
  try {
    return execFileSync(cmd, args, { encoding: "utf8" });
  } catch (error) {
    if (error.code === "ENOENT") {
      console.error(`${cmd} not found (install poppler-utils); cannot verify ${file}`);
      process.exit(2);
    }
    throw error;
  }
}

let ran = 0;
const failures = [];
function check(name, ok, detail) {
  ran++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` (${detail})`}`);
  if (!ok) failures.push(name);
}

const info = run("pdfinfo", [file]);
const pages = Number(/^Pages:\s+(\d+)/m.exec(info)?.[1]);
check(`at most ${MAX_PAGES} pages`, pages >= 1 && pages <= MAX_PAGES, `got ${pages}`);
check("tagged", /^Tagged:\s+yes/m.test(info), "Tagged is not yes");

const fonts = run("pdffonts", [file]).split("\n").slice(2).filter(Boolean);
check("has embedded fonts", fonts.length > 0, "none found");
check("no Type 3 fonts", fonts.length > 0 && fonts.every((l) => !/\sType 3\s/.test(l)), "Type 3 font present");
check("fonts are embedded", fonts.length > 0 && fonts.every((l) => /\syes\s+yes\s/.test(l)), "unembedded font");

const text = run("pdftotext", [file, "-"]);
check("contains name", text.includes(data.name), "name missing from text layer");
check("contains email", text.includes(data.details.email), "email missing from text layer");

// Recruiter software reads the text layer: a side column once spliced the
// contact lines into the middle of the summary.
const split = splitPassages(data, text);
check("every passage extracts whole and in order", split.length === 0, `${split.length} split, missing or out of order, first: ${split[0]?.slice(0, 60)}`);

const urls = run("pdfinfo", ["-url", file]);
const unlinked = expectedLinks(data).filter((link) => !urls.includes(link));
check("every link is clickable", unlinked.length === 0, unlinked.join(", "));

const titles = bookmarkTitles(fs.readFileSync(file));
check("has bookmarks", titles.length > 1, `got ${titles.length}`);
const doubled = doubledTitles(titles);
check("no doubled bookmark titles", titles.length > 1 && doubled.length === 0, doubled.join(", "));

if (failures.length || ran < 11) {
  console.error(`${failures.length} failed, ${ran} ran`);
  process.exit(1);
}
console.log(`${ran} checks passed`);
