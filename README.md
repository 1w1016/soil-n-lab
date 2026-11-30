# SoilN Lab · 土壤固氮数据工作台

面向土壤生物固氮研究的轻量数据工作台，服务于华中农业大学资源与环境学院“资源利用与植物保护”专业科研训练。项目以乙炔还原法（Acetylene Reduction Assay, ARA）为切入点，将原始测量、单位换算、质量控制、处理组比较和研究文档放在同一个可复现的仓库中。

**在线网站：** <https://1w1016.github.io/soil-n-lab/>

![SoilN Lab 页面预览](docs/preview.png)

> 当前版本为科研原型。仓库内演示 CSV 为虚构数据，只用于验证软件功能，不能作为论文数据或结论。

## 为什么做这个项目

土壤固氮实验往往同时包含田间采样记录、培养条件、实验室读数、称样质量和土壤容重等信息。数据分散在纸笔记录、表格和聊天文件中，容易出现单位不统一、空白校正遗漏、异常值无法追溯等问题。

SoilN Lab 试图解决三个具体问题：

1. **算得对**：把 ARA 活性、固氮当量和面积估算写成可测试的透明公式。
2. **看得见**：自动比较不同施肥处理或土地利用类型的潜在固氮活性。
3. **讲得清**：明确潜在活性与原位通量的边界，并提供可执行的研究方案和数据字典。

## 功能

- 录入单条 ARA 样品并即时计算
- 导入、合并和导出 CSV 数据
- 根据 `nmol C₂H₄ g⁻¹ h⁻¹` 计算 `nmol N g⁻¹ h⁻¹`
- 结合容重和土层深度估算 `kg N ha⁻¹ d⁻¹`
- 对零响应、称样量异常、培养时间过长、非默认转换系数等发出复核提示
- 按处理组计算均值并绘制比较图
- 所有计算均在浏览器本地完成，原始数据不会上传到服务器
- 附带玉米试验 SOP、指标矩阵、研究方案、数据字典与单元测试

## 本地运行

项目不需要安装第三方依赖，使用 Node.js 20 或更高版本即可。

```powershell
npm start
```

浏览器打开 <http://127.0.0.1:8080>。运行测试：

```powershell
npm test
```

如果系统没有全局 `npm`，也可以直接使用 Node：

```powershell
node scripts/serve.mjs
node --test
```

## CSV 格式

必需字段：

| 字段 | 含义 | 示例 |
| --- | --- | --- |
| `sample_id` | 唯一样品编号 | `OF-1` |
| `site` | 采样地点 | `华农试验田` |
| `treatment` | 处理组 | `单施有机肥` |
| `replicate` | 重复编号 | `1` |
| `incubation_h` | 培养时间，h | `4` |
| `ethylene_nmol` | 空白和顶空校正后的乙烯总量，nmol | `18.7` |
| `soil_dry_mass_g` | 培养基质干重，g | `5.0` |

可选字段：

| 字段 | 默认值 | 含义 |
| --- | --- | --- |
| `sampled_on` | 空 | 采样日期，建议 `YYYY-MM-DD` |
| `bulk_density_g_cm3` | `1.2` | 土壤容重，g cm⁻³ |
| `depth_cm` | `20` | 估算土层厚度，cm |
| `conversion_factor` | `0.333333` | C₂H₄/N 化学计量转换系数 |
| `notes` | 空 | 实验备注 |

模板见 [demo-ara.csv](data/demo-ara.csv)，完整说明见 [data-dictionary.md](docs/data-dictionary.md)。

## 计算口径

乙炔还原活性：

```text
ARA activity (nmol C₂H₄ g⁻¹ h⁻¹)
= corrected ethylene (nmol) / [dry soil mass (g) × incubation time (h)]
```

固氮当量：

```text
N activity (nmol N g⁻¹ h⁻¹)
= ARA activity × conversion factor
```

默认 `conversion_factor = 1/3`，即 `3 mol C₂H₄ ≈ 1 mol N`。这是理论化学计量近似，实际研究需要在方法部分说明并考虑培养体系中的偏差。

面积估算：

```text
potential fixed N (kg N ha⁻¹ d⁻¹)
= N activity × bulk density × depth × 14.0067 × 24 / 1000
```

该公式假设整个指定土层的活性与所测样品一致。它是**培养期潜在固氮速率**，不是田间原位固氮通量，也不自动考虑昼夜变化、根际效应、气体扩散限制或固氮产物的后续去向。

## 推荐研究项目

**等氮量有机肥替代对玉米根际土壤生物固氮潜势、功能微生物与产量的影响**

- 对象：盆栽玉米根际和非根际土壤
- 处理：不施氮、100% 化学氮、30% 有机替代、50% 有机替代
- 等氮设计：除 CK 外，各处理总施氮量一致，磷钾投入一致
- 规模：4 个处理 × 6 个独立盆栽重复，V6、R1、R6 三个关键时期
- 核心指标：根际/非根际 ARA 潜在固氮活性
- 辅助指标：玉米生长与产量、植株氮、pH、SOC、TN、矿质氮、有效磷钾、`nifH` 基因丰度
- 主分析：处理、根际位置和时期对固氮潜势与产量指标的影响
- 验证方向：`nifH` qPCR 与 ARA 联合解释，条件允许时使用 ¹⁵N₂ 标记验证

完整内容见：

- [玉米土壤固氮试验方案](docs/corn-experiment-plan.md)
- [玉米指标矩阵 CSV](data/corn-indicator-template.csv)
- [项目申报书草案](docs/project-proposal.md)
- [12 个月研究计划](docs/research-plan.md)
- [实验设计与数据管理 SOP](docs/experimental-design.md)

## 项目结构

```text
.
├─ assets/                 # 页面样式、交互和图标
├─ data/                   # 可导入的示例数据
├─ docs/                   # 研究方案、实验设计与数据字典
├─ scripts/                # 零依赖本地服务器
├─ src/analysis.js         # 计算、摘要、CSV 核心逻辑
├─ tests/                  # Node.js 单元测试
├─ index.html              # 工作台入口
└─ .github/workflows/      # GitHub Actions 自动测试
```

## 后续路线

- `v0.2`：增加组内标准差、置信区间和混合效应模型导出
- `v0.3`：接入 pH、有机碳、含水量和 `nifH` 数据，支持相关分析
- `v0.4`：加入实验批次、方法检出限、标准曲线和审计日志
- `v1.0`：形成可引用的数据模板、分析流程和开放数据集说明

## 科研诚信

- 示例数据由项目作者虚构，不代表真实实验结果。
- 不要上传含有个人信息、未发表合作方数据或受限制的原始数据。
- 投稿前应依据所在实验室的 ARA SOP 重新确认化学计量系数和单位。
- 任何统计结果都应回到原始记录进行可追溯核验。

## 许可

代码采用 [MIT License](LICENSE)。数据集若在后续版本中开放，将单独声明许可。
