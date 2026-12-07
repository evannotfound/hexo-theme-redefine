import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteRequire = createRequire(path.join(ROOT, "dev", "site", "package.json"));
const ejsRequire = createRequire(siteRequire.resolve("hexo-renderer-ejs/package.json"));
const ejs = ejsRequire("ejs");

const metaTemplate = fs.readFileSync(
  path.join(ROOT, "layout", "pages", "post", "meta.ejs"),
  "utf8",
);

const renderPostMeta = ({ dateText, updatedText = dateText, timeFormat = "HH:mm:ss" }) => {
  const html = ejs.render(metaTemplate, {
    articleObject: {
      date: dateText,
      updated: updatedText,
      categories: [],
      tags: [],
      content: "",
    },
    config: {
      date_format: "YYYY-MM-DD",
      time_format: timeFormat,
    },
    theme: {
      articles: {
        word_count: { enable: false, count: false, min2read: false },
      },
      global: {
        website_counter: { enable: false, post_pv: false },
      },
    },
    is_post: () => true,
    date: (value) => value,
    date_xml: (value) => value,
    __: (key) => key,
    wordcount: () => 0,
    min2read: () => 0,
    getCategoryPaths: () => [],
    url_for: (value) => value,
  });

  return [...html.matchAll(/<time datetime="[^"]*">([^<]*)<\/time>/g)].map(([, text]) => text);
};

test("post meta preserves 00 minutes and strips only trailing :00 seconds", () => {
  assert.deepEqual(
    renderPostMeta({
      dateText: "2026-12-07 09:00:37",
      updatedText: "2026-12-08 14:00:15",
    }),
    ["2026-12-07 09:00:37", "2026-12-08 14:00:15"],
  );

  assert.deepEqual(
    renderPostMeta({
      dateText: "2026-12-07 09:00:00",
      updatedText: "2026-12-07 09:05:00",
    }),
    ["2026-12-07 09:00", "2026-12-07 09:05"],
  );

  assert.deepEqual(
    renderPostMeta({
      dateText: "2026-12-07 09:00",
      timeFormat: "HH:mm",
    }),
    ["2026-12-07 09:00"],
  );

  assert.deepEqual(
    renderPostMeta({
      dateText: "2026-12-07 00:00:00",
    }),
    ["2026-12-07"],
  );

  assert.deepEqual(
    renderPostMeta({
      dateText: "2026-12-07 9:00:00",
      updatedText: "2026-12-07 9:00:37",
      timeFormat: "H:mm:ss",
    }),
    ["2026-12-07 9:00", "2026-12-07 9:00:37"],
  );
});
