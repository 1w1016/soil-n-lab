const REQUIRED_FIELDS = [
  "sample_id",
  "site",
  "treatment",
  "replicate",
  "incubation_h",
  "ethylene_nmol",
  "soil_dry_mass_g",
];

const NUMERIC_FIELDS = [
  "replicate",
  "incubation_h",
  "ethylene_nmol",
  "soil_dry_mass_g",
  "bulk_density_g_cm3",
  "depth_cm",
  "conversion_factor",
];

const DEFAULTS = {
  bulk_density_g_cm3: 1.2,
  depth_cm: 20,
  conversion_factor: 1 / 3,
};

const N_MOLAR_MASS_G = 14.0067;

function asFiniteNumber(value) {
  if (value === null || value === undefined || value === "") {
    return Number.NaN;
  }

  const normalized = String(value).trim().replace(",", ".");
  return Number(normalized);
}

function round(value, digits = 4) {
  if (!Number.isFinite(value)) {
    return value;
  }

  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function normalizeRecord(input) {
  const record = { ...input };

  for (const field of NUMERIC_FIELDS) {
    if (record[field] === undefined || record[field] === null || record[field] === "") {
      record[field] = DEFAULTS[field] ?? Number.NaN;
    } else {
      record[field] = asFiniteNumber(record[field]);
    }
  }

  for (const field of ["sample_id", "site", "treatment", "sampled_on", "notes"]) {
    record[field] = String(record[field] ?? "").trim();
  }

  return record;
}

export function calculateRecord(input) {
  const record = normalizeRecord(input);
  const errors = [];
  const warnings = [];

  for (const field of REQUIRED_FIELDS) {
    const value = record[field];
    if (value === "" || Number.isNaN(value)) {
      errors.push(`缺少 ${field}`);
    }
  }

  for (const field of ["incubation_h", "ethylene_nmol", "soil_dry_mass_g"]) {
    if (Number.isFinite(record[field]) && record[field] < 0) {
      errors.push(`${field} 不能为负数`);
    }
  }

  for (const field of ["incubation_h", "soil_dry_mass_g"]) {
    if (Number.isFinite(record[field]) && record[field] === 0) {
      errors.push(`${field} 必须大于 0`);
    }
  }

  if (
    Number.isFinite(record.bulk_density_g_cm3) &&
    record.bulk_density_g_cm3 <= 0
  ) {
    errors.push("bulk_density_g_cm3 必须大于 0");
  }

  if (Number.isFinite(record.depth_cm) && record.depth_cm <= 0) {
    errors.push("depth_cm 必须大于 0");
  }

  if (
    Number.isFinite(record.conversion_factor) &&
    (record.conversion_factor <= 0 || record.conversion_factor > 1)
  ) {
    errors.push("conversion_factor 应在 0 到 1 之间");
  }

  const valid = errors.length === 0;
  let activityC2H4 = Number.NaN;
  let activityN = Number.NaN;
  let fixedNPerHaDay = Number.NaN;

  if (valid) {
    activityC2H4 =
      record.ethylene_nmol /
      (record.soil_dry_mass_g * record.incubation_h);
    activityN = activityC2H4 * record.conversion_factor;
    fixedNPerHaDay =
      activityN *
      record.bulk_density_g_cm3 *
      record.depth_cm *
      N_MOLAR_MASS_G *
      24 /
      1000;

    if (record.ethylene_nmol === 0) {
      warnings.push("乙烯响应为 0，请核对检出限与空白校正");
    }
    if (record.incubation_h > 24) {
      warnings.push("培养超过 24 h，请确认仍处于线性响应阶段");
    }
    if (record.soil_dry_mass_g < 0.1 || record.soil_dry_mass_g > 100) {
      warnings.push("称样量异常，请核对单位是否为 g");
    }
    if (activityC2H4 > 100) {
      warnings.push("乙炔还原活性异常高，请核对乙烯单位与标准曲线");
    }
    if (Math.abs(record.conversion_factor - 1 / 3) > 1e-5) {
      warnings.push("使用了非默认化学计量转换系数");
    }
  }

  return {
    ...record,
    valid,
    errors,
    warnings,
    activity_c2h4_nmol_g_h: round(activityC2H4),
    activity_n_nmol_g_h: round(activityN),
    fixed_n_kg_ha_day: round(fixedNPerHaDay),
  };
}

export function summarizeRecords(records) {
  const validRecords = records.filter((record) => record.valid);
  const activityValues = validRecords
    .map((record) => record.fixed_n_kg_ha_day)
    .filter(Number.isFinite);

  const mean =
    activityValues.length > 0
      ? activityValues.reduce((sum, value) => sum + value, 0) /
        activityValues.length
      : Number.NaN;

  const groups = new Map();
  for (const record of validRecords) {
    if (!groups.has(record.treatment)) {
      groups.set(record.treatment, []);
    }
    groups.get(record.treatment).push(record);
  }

  const treatmentSummaries = [...groups.entries()]
    .map(([treatment, values]) => {
      const fixedValues = values
        .map((record) => record.fixed_n_kg_ha_day)
        .filter(Number.isFinite);
      const treatmentMean =
        fixedValues.reduce((sum, value) => sum + value, 0) /
        fixedValues.length;
      return {
        treatment,
        count: values.length,
        mean_fixed_n_kg_ha_day: round(treatmentMean),
      };
    })
    .sort(
      (a, b) =>
        b.mean_fixed_n_kg_ha_day - a.mean_fixed_n_kg_ha_day ||
        a.treatment.localeCompare(b.treatment, "zh-CN"),
    );

  return {
    total: records.length,
    valid: validRecords.length,
    flagged: records.filter(
      (record) => !record.valid || record.warnings.length > 0,
    ).length,
    meanFixedNKgHaDay: round(mean),
    topTreatment: treatmentSummaries[0]?.treatment ?? "—",
    treatmentSummaries,
  };
}

export function recordsToCsv(records) {
  const headers = [
    "sample_id",
    "site",
    "treatment",
    "replicate",
    "sampled_on",
    "incubation_h",
    "ethylene_nmol",
    "soil_dry_mass_g",
    "bulk_density_g_cm3",
    "depth_cm",
    "conversion_factor",
    "activity_c2h4_nmol_g_h",
    "activity_n_nmol_g_h",
    "fixed_n_kg_ha_day",
    "quality",
    "message",
  ];

  const rows = records.map((record) => {
    const message = [...record.errors, ...record.warnings].join("；");
    const quality = !record.valid
      ? "错误"
      : record.warnings.length > 0
        ? "需复核"
        : "通过";
    return [
      record.sample_id,
      record.site,
      record.treatment,
      record.replicate,
      record.sampled_on,
      record.incubation_h,
      record.ethylene_nmol,
      record.soil_dry_mass_g,
      record.bulk_density_g_cm3,
      record.depth_cm,
      record.conversion_factor,
      record.activity_c2h4_nmol_g_h,
      record.activity_n_nmol_g_h,
      record.fixed_n_kg_ha_day,
      quality,
      message,
    ];
  });

  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

function csvCell(value) {
  const text = String(value ?? "");
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function parseCsv(text) {
  const source = String(text).replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];

    if (quoted && char === '"' && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      row.push(cell);
      if (row.some((value) => value.trim() !== "")) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell);
  if (row.some((value) => value.trim() !== "")) {
    rows.push(row);
  }

  if (rows.length === 0) {
    return [];
  }

  const headers = rows[0].map((header) => header.trim());
  return rows.slice(1).map((values) =>
    Object.fromEntries(
      headers.map((header, index) => [header, (values[index] ?? "").trim()]),
    ),
  );
}
