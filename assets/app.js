import {
  calculateRecord,
  parseCsv,
  recordsToCsv,
  summarizeRecords,
} from "../src/analysis.js";

const form = document.querySelector("#sampleForm");
const csvInput = document.querySelector("#csvInput");
const importButton = document.querySelector("#importButton");
const exportButton = document.querySelector("#exportButton");
const clearButton = document.querySelector("#clearButton");
const demoButton = document.querySelector("#demoButton");
const heroDemoButton = document.querySelector("#heroDemoButton");
const recordsBody = document.querySelector("#recordsBody");
const treatmentChart = document.querySelector("#treatmentChart");
const toast = document.querySelector("#toast");
const totals = {
  total: document.querySelector("#totalSamples"),
  mean: document.querySelector("#meanFixation"),
  top: document.querySelector("#topTreatment"),
  flagged: document.querySelector("#flaggedCount"),
  description: document.querySelector("#tableDescription"),
};

let records = [];
let toastTimer;

function formatNumber(value, digits = 3) {
  return Number.isFinite(value)
    ? new Intl.NumberFormat("zh-CN", {
        minimumFractionDigits: 0,
        maximumFractionDigits: digits,
      }).format(value)
    : "—";
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("visible");
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("visible");
  }, 3600);
}

function summarize(record) {
  if (!record.valid) {
    return { label: "错误", className: "quality-error" };
  }
  if (record.warnings.length > 0) {
    return { label: "需复核", className: "quality-warning" };
  }
  return { label: "通过", className: "quality-pass" };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderSummary() {
  const summary = summarizeRecords(records);
  totals.total.textContent = summary.total;
  totals.mean.textContent = formatNumber(summary.meanFixedNKgHaDay, 3);
  totals.top.textContent = summary.topTreatment;
  totals.flagged.textContent = summary.flagged;
  totals.description.textContent =
    summary.total === 0
      ? "尚未载入数据"
      : `${summary.valid} 条有效记录 · ${summary.flagged} 条含提示`;
}

function renderChart() {
  const summary = summarizeRecords(records);
  if (summary.treatmentSummaries.length === 0) {
    treatmentChart.innerHTML = `
      <div class="empty-state">
        <span>∿</span>
        <p>添加或导入样品后生成处理组比较图</p>
      </div>
    `;
    return;
  }

  const maxValue = Math.max(
    ...summary.treatmentSummaries.map(
      (treatment) => treatment.mean_fixed_n_kg_ha_day,
    ),
    0.0001,
  );

  const bars = summary.treatmentSummaries
    .slice(0, 8)
    .map((treatment) => {
      const width = Math.max(
        (treatment.mean_fixed_n_kg_ha_day / maxValue) * 100,
        1.5,
      );
      return `
        <div class="chart-row" title="${escapeHtml(treatment.treatment)}：${formatNumber(treatment.mean_fixed_n_kg_ha_day, 3)} kg N ha⁻¹ d⁻¹，n=${treatment.count}">
          <span class="chart-label">${escapeHtml(treatment.treatment)}</span>
          <div class="chart-track">
            <div class="chart-fill" style="width: ${width.toFixed(2)}%">
              <span class="chart-value">${formatNumber(treatment.mean_fixed_n_kg_ha_day, 2)}</span>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  treatmentChart.innerHTML = `
    <div class="chart-plot">
      ${bars}
      <div class="chart-axis" aria-hidden="true">
        <span>0</span>
        <span>${formatNumber(maxValue, 2)} kg N ha⁻¹ d⁻¹</span>
      </div>
    </div>
  `;
}

function renderTable() {
  if (records.length === 0) {
    recordsBody.innerHTML = `
      <tr class="placeholder-row">
        <td colspan="5">暂无记录，载入演示数据或添加第一条样品。</td>
      </tr>
    `;
    return;
  }

  recordsBody.innerHTML = records
    .map((record, index) => {
      const quality = summarize(record);
      const messages = [...record.errors, ...record.warnings].join("；");
      return `
        <tr>
          <td>
            <div class="sample-cell">
              <strong>${escapeHtml(record.sample_id)}</strong>
              <span>${escapeHtml(record.treatment)} · ${escapeHtml(record.site)}</span>
            </div>
          </td>
          <td class="metric-cell">
            <strong>${formatNumber(record.activity_c2h4_nmol_g_h, 3)}</strong>
            <span>nmol C₂H₄ g⁻¹ h⁻¹</span>
          </td>
          <td class="metric-cell">
            <strong>${formatNumber(record.fixed_n_kg_ha_day, 3)}</strong>
            <span>kg N ha⁻¹ d⁻¹</span>
          </td>
          <td>
            <span class="quality-pill ${quality.className}" title="${escapeHtml(messages)}">
              ${quality.label}
            </span>
          </td>
          <td>
            <button
              class="record-delete"
              type="button"
              data-index="${index}"
              aria-label="删除样品 ${escapeHtml(record.sample_id)}"
              title="删除这条记录"
            >×</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function render() {
  renderSummary();
  renderChart();
  renderTable();
}

function addRawRecords(rawRecords, sourceLabel) {
  const parsed = rawRecords.map(calculateRecord);
  records = [...records, ...parsed];
  render();

  const flagged = parsed.filter(
    (record) => !record.valid || record.warnings.length > 0,
  ).length;
  const message =
    flagged > 0
      ? `${sourceLabel}：已载入 ${parsed.length} 条记录，其中 ${flagged} 条需要复核。`
      : `${sourceLabel}：已载入 ${parsed.length} 条记录，计算完成。`;
  showToast(message);
}

async function loadDemoData() {
  try {
    const response = await fetch("data/demo-ara.csv", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const text = await response.text();
    const rawRecords = parseCsv(text);
    records = [];
    addRawRecords(rawRecords, "演示数据");
  } catch (error) {
    showToast("演示数据加载失败，请通过本地服务器打开项目。");
    console.error(error);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  const record = calculateRecord(data);
  records.unshift(record);
  render();

  if (!record.valid) {
    showToast(`记录已加入，但存在问题：${record.errors.join("；")}`);
    return;
  }

  if (record.warnings.length > 0) {
    showToast(`记录已计算，建议复核：${record.warnings.join("；")}`);
  } else {
    showToast(
      `${record.sample_id} 已加入：潜在固氮量 ${formatNumber(record.fixed_n_kg_ha_day, 3)} kg N ha⁻¹ d⁻¹`,
    );
  }

  form.reset();
  form.elements.bulk_density_g_cm3.value = "1.2";
  form.elements.depth_cm.value = "20";
  form.elements.conversion_factor.value = "0.333333";
  form.elements.sample_id.focus();
});

recordsBody.addEventListener("click", (event) => {
  const button = event.target.closest(".record-delete");
  if (!button) {
    return;
  }
  const index = Number(button.dataset.index);
  if (!Number.isInteger(index) || index < 0 || index >= records.length) {
    return;
  }
  const [removed] = records.splice(index, 1);
  render();
  showToast(`已删除 ${removed.sample_id || "未命名记录"}。`);
});

importButton.addEventListener("click", () => csvInput.click());

heroDemoButton.addEventListener("click", async () => {
  records = [];
  await loadDemoData();
  document.querySelector("#workbench").scrollIntoView({ behavior: "smooth" });
});

demoButton.addEventListener("click", async () => {
  records = [];
  await loadDemoData();
});

csvInput.addEventListener("change", async () => {
  const [file] = csvInput.files;
  if (!file) {
    return;
  }

  try {
    const rawRecords = parseCsv(await file.text());
    if (rawRecords.length === 0) {
      throw new Error("CSV 中没有数据行");
    }
    addRawRecords(rawRecords, file.name);
  } catch (error) {
    showToast(`导入失败：${error.message}`);
  } finally {
    csvInput.value = "";
  }
});

exportButton.addEventListener("click", () => {
  if (records.length === 0) {
    showToast("当前没有可导出的记录。");
    return;
  }
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const blob = new Blob(["\uFEFF", recordsToCsv(records)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `soiln-lab-results-${date}.csv`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  showToast(`已导出 ${records.length} 条计算结果。`);
});

clearButton.addEventListener("click", () => {
  if (records.length === 0) {
    return;
  }
  if (!window.confirm("清空当前浏览器中的全部记录？此操作不能撤销。")) {
    return;
  }
  records = [];
  render();
  showToast("当前数据集已清空。");
});

window.addEventListener("DOMContentLoaded", loadDemoData);
