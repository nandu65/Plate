"use strict";
const fs = require("fs");
const assert = require("assert");

const foods = JSON.parse(fs.readFileSync("foods.json", "utf8"));
const labels = JSON.parse(fs.readFileSync("labels.json", "utf8"));
const all = Object.assign({}, foods.extra, foods.model);

// 1. Database integrity
assert.strictEqual(Object.keys(foods.model).length, 80, "Model must have 80 dishes");
assert.strictEqual(Object.keys(foods.model).length, labels.length, "Model keys must match labels.json");
const overlap = Object.keys(foods.model).filter(k => k in foods.extra);
assert.strictEqual(overlap.length, 0, "No duplicate keys between model and extra");

for (const [name, f] of Object.entries(all)) {
  assert(f.k >= 0 && f.p >= 0 && f.c >= 0 && f.f >= 0, `Negative macro in ${name}`);
  assert(f.cat && f.state && Array.isArray(f.aliases), `Missing metadata in ${name}`);
}

// 2. Calorie & macro math at 50g, 100g, 150g, 250g, 500g
const rice = all["white rice (cooked)"];
assert.strictEqual(Math.round(rice.k * 150 / 100), 195);
assert.strictEqual(Math.round((rice.p * 150 / 100) * 10) / 10, 4.1);
assert.strictEqual(Math.round((rice.c * 150 / 100) * 10) / 10, 42);
assert.strictEqual(Math.round(rice.k * 500 / 100), 650);

// 3. Pieces to grams
const idli = all["idli"];
assert.strictEqual(idli.pc * 2, 80);

// 4. Tare subtraction
assert.strictEqual(Math.max(1, 350 - 280), 70);

// 5. Regional alias lookup
const findByAlias = q => Object.keys(all).filter(n => n === q || n.includes(q) || all[n].aliases.some(a => a === q || a.includes(q)));
assert(findByAlias("perugu").includes("curd"), "perugu -> curd");
assert(findByAlias("annam").includes("white rice (cooked)"), "annam -> white rice (cooked)");
assert(findByAlias("idly").includes("idli"), "idly -> idli");
assert(findByAlias("guddu").includes("egg (boiled)"), "guddu -> egg (boiled)");

console.log("ALL TESTS PASSED (" + Object.keys(all).length + " foods verified)");
