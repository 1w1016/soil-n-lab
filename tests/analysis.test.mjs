import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateRecord,
  parseCsv,
  recordsToCsv,
  summarizeRecords,
} from "../src/analysis.js";

const baseRecord = {
  sample_id: "CK-1",
  site: "华中农业大学试验田",
  treatment: "CK",
  replicate: "1",
  sampled_on: "2026-10-12",
  incubation_h: "4",
  ethylene_nmol: "12",
  soil_dry_mass_g: "5",
  bulk_density_g_cm3: "1.2",
  depth_cm: "20",
  conversion_factor: "0.3333333333333333",
};

test("calculates ARA activity, nitrogen equivalent and area estimate", () => {
  const result = calculateRecord(baseRecord);

  assert.equal(result.valid, true);
  assert.equal(result.activity_c2h4_nmol_g_h, 0.6);
  assert.equal(result.activity_n_nmol_g_h, 0.2);
  assert.equal(result.fixed_n_kg_ha_day, 1.6136);
  assert.deepEqual(result.warnings, []);
});

test("rejects zero incubation time and missing identifiers", () => {
  const result = calculateRecord({
    ...baseRecord,
    sample_id: "",
    incubation_h: "0",
  });

  assert.equal(result.valid, false);
  assert.match(result.errors.join(" "), /sample_id/);
  assert.match(result.errors.join(" "), /incubation_h/);
});

test("flags a non-default conversion factor and long incubation", () => {
  const result = calculateRecord({
    ...baseRecord,
    incubation_h: "30",
    conversion_factor: "0.25",
  });

  assert.equal(result.valid, true);
  assert.equal(result.warnings.length, 2);
});

test("summarizes and ranks treatments", () => {
  const records = [
    calculateRecord(baseRecord),
    calculateRecord({
      ...baseRecord,
      sample_id: "M-1",
      treatment: "有机肥",
      ethylene_nmol: "24",
    }),
    calculateRecord({
      ...baseRecord,
      sample_id: "M-2",
      treatment: "有机肥",
      ethylene_nmol: "18",
    }),
  ];
  const summary = summarizeRecords(records);

  assert.equal(summary.valid, 3);
  assert.equal(summary.topTreatment, "有机肥");
  assert.equal(summary.treatmentSummaries[0].count, 2);
});

test("parses, exports and preserves quoted CSV cells", () => {
  const input = [
    "sample_id,site,treatment,replicate",
    'A-1,"试验田, 东区",CK,1',
  ].join("\n");
  const records = parseCsv(input).map(calculateRecord);
  const output = recordsToCsv(records);

  assert.equal(records[0].site, "试验田, 东区");
  assert.match(output, /"试验田, 东区"/);
  assert.match(output, /样品信息不完整|缺少/);
});
