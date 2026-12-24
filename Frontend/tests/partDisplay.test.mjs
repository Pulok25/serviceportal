import test from "node:test";
import assert from "node:assert/strict";
import { partCategory, partDisplayName, samplePartNumber } from "../src/utils/partDisplay.js";

test("brand is removed from the displayed name", () => {
  assert.equal(partDisplayName({ name: "Acme oil Filter", brand: "Acme" }), "Oil Filter");
  assert.equal(partDisplayName({ name: "ACME", brand: "Acme" }), "Spare part");
  assert.equal(partDisplayName({ name: "Fan belt", brand: "A+B (X)" }), "Fan belt");
});

test("parts fall into generic categories", () => {
  assert.equal(partCategory({ name: "Fuel filter" }), "Filters");
  assert.equal(partCategory({ name: "Fuel injector" }), "Fuel system");
  assert.equal(partCategory({ name: "Lube oil 15W-40" }), "Lube oil");
  assert.equal(partCategory({ name: "AVR" }), "Controls");
  assert.equal(partCategory({ name: "Coil" }), null);
});

test("sample number never uses the manufacturer number", () => {
  assert.equal(samplePartNumber({ _id: "abc123def456", oemPartNumber: "REAL-1" }), "SAMPLE-DEF456");
});
