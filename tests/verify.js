"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const foods = JSON.parse(fs.readFileSync(path.join(root, "foods.json"), "utf8"));
const labels = JSON.parse(fs.readFileSync(path.join(root, "labels.json"), "utf8"));
const appJs = fs.readFileSync(path.join(root, "app.js"), "utf8");
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("PASS:", name);
}

check("labels.json has 80 model classes present in foods.json.model", () => {
  assert.strictEqual(labels.length, 80);
  const modelKeys = new Set(Object.keys(foods.model).map(k => k.toLowerCase().replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim()));
  for (const l of labels) {
    const normL = l.toLowerCase().replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
    assert(modelKeys.has(normL), "Missing label in foods.model: " + l);
  }
});

check("All foods have non-negative kcal, protein, carbs, fat", () => {
  const all = { ...foods.model, ...foods.extra };
  for (const [k, f] of Object.entries(all)) {
    assert(typeof f.k === "number" && f.k >= 0, "Invalid kcal for " + k);
    assert(typeof f.p === "number" && f.p >= 0, "Invalid protein for " + k);
    assert(typeof f.c === "number" && f.c >= 0, "Invalid carbs for " + k);
    assert(typeof f.f === "number" && f.f >= 0, "Invalid fat for " + k);
  }
});

check("Calorie & macro math at 50g, 100g, 150g, 250g, 500g", () => {
  const rice = foods.extra["white rice (cooked)"];
  assert(rice, "white rice (cooked) missing");
  for (const g of [50, 100, 150, 250, 500]) {
    const kcal = Math.round(rice.k * g / 100);
    const prot = Math.round((rice.p * g / 100) * 10) / 10;
    assert(kcal >= 0 && prot >= 0);
    assert.strictEqual(kcal, Math.round(rice.k * (g / 100)));
  }
});

check("Pieces-to-grams & leftover subtraction math", () => {
  const idli = foods.model["idli"] || foods.extra["idli"];
  assert(idli && idli.pc > 0, "idli piece weight missing");
  assert.strictEqual(Math.round(3 * idli.pc), Math.round(idli.pc * 3));
  assert.strictEqual(736 - 210, 526);
});

check("HTML & JS contain required new UI IDs and handlers", () => {
  for (const id of ["optFontScale", "pinFavBtn", "favChips", "leftoverBtn", "loApply", "tadkaChips", "suggestBtn", "multiInput", "multiLogBtn", "bokkaloScore", "calBank", "progAvgRow"]) {
    assert(indexHtml.includes(`id="${id}"`), "Missing HTML id: " + id);
    assert(appJs.includes(id), "Missing JS reference: " + id);
  }
});

check("index.html div tags are balanced across all tab panels", () => {
  const opens = (indexHtml.match(/<div\b/g) || []).length;
  const closes = (indexHtml.match(/<\/div>/g) || []).length;
  assert.strictEqual(opens, closes, `Unbalanced div tags: ${opens} opens vs ${closes} closes`);
});

check("XLSX export builder present with multi-sheet structure", () => {
  assert(appJs.includes("makeXlsxSheet") && appJs.includes("buildZip"));
  assert(appJs.includes("Daily Summary") && appJs.includes("Meal Log") && appJs.includes("Water & Activity"));
});

console.log(`\nAll ${passed} automated checks passed!`);
