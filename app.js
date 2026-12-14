// ------------------------------------------
// UI and interactive for DICE-2023 Nordhaus
// ------------------------------------------

let currentParams = { ...DICE2023_DEFAULTS };
let currentScenario = "cbopt";
let baselineResult = null;
let customResult = null;

// Initialize the entire application once the page loads
document.addEventListener("DOMContentLoaded", () => {
  initTabs();
  initScenarioDropdown();
  initParameterSliders();
  initParameterGuideTable();

  // Wire up top action buttons
  document.getElementById("btnRunCustom").addEventListener("click", runCustomModel);
  document.getElementById("btnResetBaseline").addEventListener("click", resetToBaseline);
  document.getElementById("btnDownloadCSV").addEventListener("click", downloadComparisonCSV);

  // Solve official DICE-2023 C/B Optimal baseline on startup
  setStatus("Solving DICE-2023 Baseline...");
  setTimeout(() => {
    baselineResult = solveDICE2023(DICE2023_DEFAULTS, "cbopt");
    renderAll();
    setStatus("Baseline Ready");
  }, 30);
});

// 1. Navigation Tabs
function initTabs() {
  const buttons = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".tab-panel");

  buttons.forEach(btn => {
    btn.addEventListener("click", () => {
      buttons.forEach(b => b.classList.remove("active"));
      panels.forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");

      // Trigger Plotly resize so hidden charts render at full width
      if (btn.dataset.tab === "tab-sim") {
        window.dispatchEvent(new Event("resize"));
      }
    });
  });
}

// 2. Official 11 Scenarios Dropdown
function initScenarioDropdown() {
  const select = document.getElementById("scenarioSelect");
  const descEl = document.getElementById("scenarioDesc");

  Object.entries(DICE_SCENARIOS).forEach(([key, info]) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = info.label;
    select.appendChild(opt);
  });

  descEl.textContent = DICE_SCENARIOS[currentScenario].desc;

  select.addEventListener("change", () => {
    currentScenario = select.value;
    descEl.textContent = DICE_SCENARIOS[currentScenario].desc;

    // Sync sliders to reflect scenario-specific overrides (e.g., r1-r5 or altdam)
    const computed = buildComputedParams(DICE2023_DEFAULTS, currentScenario);
    PARAM_META.forEach(meta => {
      currentParams[meta.id] = computed[meta.id];
    });
    syncSlidersFromParams();
    runCustomModel();
  });
}

// 3. Collapsible Parameter Accordions & Sliders
function initParameterSliders() {
  const container = document.getElementById("accordionContainer");
  const groups = {};

  PARAM_META.forEach(meta => {
    if (!groups[meta.group]) groups[meta.group] = [];
    groups[meta.group].push(meta);
  });

  Object.entries(groups).forEach(([groupName, items], idx) => {
    const details = document.createElement("details");
    details.className = "param-group";
    if (idx === 0) details.open = true; // Open Discounting & Preferences by default

    const summary = document.createElement("summary");
    summary.textContent = `${groupName} (${items.length})`;
    details.appendChild(summary);

    const listDiv = document.createElement("div");
    listDiv.className = "param-list";

    items.forEach(meta => {
      const defVal = DICE2023_DEFAULTS[meta.id];
      const itemDiv = document.createElement("div");
      itemDiv.className = "slider-item";
      itemDiv.id = `wrapper-${meta.id}`;

      itemDiv.innerHTML = `
        <div class="slider-header">
          <span>${meta.name}</span>
          <span id="val-${meta.id}">${formatNum(defVal)} ${meta.unit}</span>
        </div>
        <div class="dice-orig-badge">DICE Original: ${formatNum(defVal)} ${meta.unit}</div>
        <input
          type="range"
          id="slider-${meta.id}"
          min="${meta.min}"
          max="${meta.max}"
          step="${meta.step}"
          value="${defVal}"
        />
      `;

      const slider = itemDiv.querySelector("input");
      slider.addEventListener("input", () => {
        const val = parseFloat(slider.value);
        currentParams[meta.id] = val;
        document.getElementById(`val-${meta.id}`).textContent = `${formatNum(val)} ${meta.unit}`;

        if (Math.abs(val - defVal) > 1e-9) {
          itemDiv.classList.add("modified");
        } else {
          itemDiv.classList.remove("modified");
        }
        renderEquationsTab();
      });

      listDiv.appendChild(itemDiv);
    });

    details.appendChild(listDiv);
    container.appendChild(details);
  });
}

function syncSlidersFromParams() {
  PARAM_META.forEach(meta => {
    const val = currentParams[meta.id];
    const defVal = DICE2023_DEFAULTS[meta.id];
    const slider = document.getElementById(`slider-${meta.id}`);
    const valSpan = document.getElementById(`val-${meta.id}`);
    const wrapper = document.getElementById(`wrapper-${meta.id}`);

    if (slider) slider.value = val;
    if (valSpan) valSpan.textContent = `${formatNum(val)} ${meta.unit}`;
    if (wrapper) {
      if (Math.abs(val - defVal) > 1e-9) wrapper.classList.add("modified");
      else wrapper.classList.remove("modified");
    }
  });
}

// 4. Run Custom Model & Reset Actions
function runCustomModel() {
  setStatus("Optimizing Custom / New DICE Run...");
  setTimeout(() => {
    customResult = solveDICE2023(currentParams, currentScenario);
    document.getElementById("customBadge").style.display = "inline-block";
    renderAll();
    setStatus(`Custom Run Solved (${DICE_SCENARIOS[currentScenario].label})`);
  }, 25);
}

function resetToBaseline() {
  currentParams = { ...DICE2023_DEFAULTS };
  currentScenario = "cbopt";
  document.getElementById("scenarioSelect").value = "cbopt";
  document.getElementById("scenarioDesc").textContent = DICE_SCENARIOS["cbopt"].desc;
  customResult = null;
  document.getElementById("customBadge").style.display = "none";
  syncSlidersFromParams();
  renderAll();
  setStatus("Reset to DICE-2023 Baseline");
}

function setStatus(msg) {
  document.getElementById("solveStatus").textContent = msg;
}

// 5. Render KPIs, Charts, and Live Equations
function renderAll() {
  renderKPICards();
  renderCharts();
  renderEquationsTab();
}

function renderKPICards() {
  const grid = document.getElementById("kpiGrid");
  const b = baselineResult;
  const c = customResult;

  const kpis = [
    {
      title: "2020 Social Cost of Carbon",
      base: `$${b.scc2020.toFixed(1)} / tCO₂`,
      cust: c ? `$${c.scc2020.toFixed(1)} / tCO₂` : null
    },
    {
      title: "Peak Warming Anomaly",
      base: `+${b.peakTemp.toFixed(2)} °C`,
      cust: c ? `+${c.peakTemp.toFixed(2)} °C` : null
    },
    {
      title: "2100 Atmospheric Temp",
      base: `+${b.TATM[16].toFixed(2)} °C`,
      cust: c ? `+${c.TATM[16].toFixed(2)} °C` : null
    },
    {
      title: "CO₂ Net-Zero Year",
      base: `${b.netZeroYear}`,
      cust: c ? `${c.netZeroYear}` : null
    },
    {
      title: "2050 Abatement Rate (μ)",
      base: `${(b.MIU[6] * 100).toFixed(1)}%`,
      cust: c ? `${(c.MIU[6] * 100).toFixed(1)}%` : null
    },
    {
      title: "Social Welfare Objective",
      base: `${b.UTILITY.toFixed(1)}`,
      cust: c ? `${c.UTILITY.toFixed(1)}` : null
    }
  ];

  grid.innerHTML = kpis.map(k => `
    <div class="kpi-card">
      <div class="kpi-title">${k.title}</div>
      <div class="kpi-val">${k.cust ? k.cust : k.base}</div>
      <div class="kpi-sub">
        ${k.cust ? `DICE Baseline: <strong>${k.base}</strong>` : `DICE-2023 Optimal Default`}
      </div>
    </div>
  `).join("");
}

function renderCharts() {
  const b = baselineResult;
  const c = customResult;
  // Plot 2020 to 2200 (first 37 five-year steps) for clear policy readability
  const sliceEnd = 37;
  const years = b.years.slice(0, sliceEnd);

  const plotConfigs = [
    {
      div: "chart-miu",
      title: "Optimal Emissions Control Rate μ(t)",
      yTitle: "Abatement Fraction (%)",
      getY: res => res.MIU.slice(0, sliceEnd).map(v => v * 100)
    },
    {
      div: "chart-eco2",
      title: "Total CO₂ Emissions (Industrial + Land)",
      yTitle: "GtCO₂ / year",
      getY: res => res.ECO2.slice(0, sliceEnd)
    },
    {
      div: "chart-cprice",
      title: "Optimal Carbon Price Trajectory",
      yTitle: "2019 USD / tCO₂",
      getY: res => res.CPRICE.slice(0, sliceEnd)
    },
    {
      div: "chart-tatm",
      title: "Atmospheric Temperature Increase (TATM)",
      yTitle: "°C above 1765 pre-industrial",
      getY: res => res.TATM.slice(0, sliceEnd)
    },
    {
      div: "chart-ppm",
      title: "Atmospheric CO₂ Concentration",
      yTitle: "Parts per Million (ppm)",
      getY: res => res.ppm.slice(0, sliceEnd)
    },
    {
      div: "chart-damages",
      title: "Climate Damages (% of Gross Output)",
      yTitle: "Damage Fraction (%)",
      getY: res => res.DAMFRAC.slice(0, sliceEnd).map(v => v * 100)
    },
    {
      div: "chart-ygross",
      title: "Gross World Economic Output (YGROSS)",
      yTitle: "Trillions 2019 USD / yr",
      getY: res => res.YGROSS.slice(0, sliceEnd)
    },
    {
      div: "chart-cpc",
      title: "Per-Capita Consumption (CPC)",
      yTitle: "Thousands 2019 USD / person",
      getY: res => res.CPC.slice(0, sliceEnd)
    }
  ];

  plotConfigs.forEach(cfg => {
    const traces = [
      {
        x: years,
        y: cfg.getY(b),
        name: "DICE-2023 Baseline",
        type: "scatter",
        mode: "lines",
        line: { color: "#0d7377", width: 2.8 }
      }
    ];

    if (c) {
      traces.push({
        x: years,
        y: cfg.getY(c),
        name: "Custom / New Run",
        type: "scatter",
        mode: "lines",
        line: { color: "#1d63b8", width: 3, dash: "dash" }
      });
    }

    const layout = {
      title: { text: cfg.title, font: { family: "Source Serif 4, Georgia, serif", size: 15, color: "#0f2942" } },
      font: { family: "Inter, sans-serif", color: "#162432" },
      margin: { t: 42, r: 20, b: 42, l: 58 },
      height: 300,
      xaxis: { title: "Year", gridcolor: "#e6eef0" },
      yaxis: { title: cfg.yTitle, gridcolor: "#e6eef0" },
      legend: { orientation: "h", y: -0.22 },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)"
    };

    Plotly.newPlot(cfg.div, traces, layout, {
      responsive: true,
      displayModeBar: true,
      displaylogo: false,
      modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d"]
    });
  });
}

// 6. Live Equations & Step-by-Step Calculation Inspector
function renderEquationsTab() {
  const container = document.getElementById("equationsContainer");
  const p = buildComputedParams(currentParams, currentScenario);
  const activeSim = customResult || baselineResult;
  if (!activeSim) return;

  // Use year 2100 (index 16) as concrete worked example
  const idx2100 = 16;
  const T2100 = activeSim.TATM[idx2100];
  const dam2100 = activeSim.DAMFRAC[idx2100];
  const mat2100 = activeSim.MAT[idx2100];
  const forc2100 = activeSim.FORC[idx2100];
  const mu2050 = activeSim.MIU[6];
  const pb2050 = p.pbacktime[6];
  const cp2050 = activeSim.CPRICE[6];
  const ecsImplied = p.fco22x * (p.teq1 + p.teq2);

  container.innerHTML = `
    <div class="eq-card">
      <h3>1. Social Welfare & Precautionary Discounting Objective</h3>
      <p>DICE-2023 maximizes discounted population-weighted CRRA utility across 81 five-year periods (2020–2420):</p>
      <p>$$W = \\Delta t \\cdot s_1 \\sum_{t=0}^{80} L(t) \\cdot R(t) \\cdot \\left[ \\frac{c(t)^{1-\\eta} - 1}{1 - \\eta} - 1 \\right] + s_2$$</p>
      <p>where the risk-adjusted rate of time preference is $r_{\\text{artp}} = e^{\\rho + \\beta_{\\text{clim}} \\pi} - 1$ and precautionary discounting accounts for consumption growth variance $\\sigma_g^2 t$.</p>
      <table class="calc-table">
        <thead>
          <tr><th>Quantity</th><th>Formula / Parameter</th><th>Active Value</th></tr>
        </thead>
        <tbody>
          <tr><td>Preference & Risk Inputs</td><td>$\\rho = ${p.prstp},\\; \\eta = ${p.elasmu},\\; \\beta_{\\text{clim}} = ${p.betaclim},\\; \\pi = ${p.pi_val}$</td><td class="num">2020–2420 Horizon</td></tr>
          <tr><td>Risk-Adjusted Discount Rate</td><td>$r_{\\text{artp}} = \\exp(${p.prstp} + ${p.betaclim} \\times ${p.pi_val}) - 1$</td><td class="num">${(p.rartp * 100).toFixed(3)}% / yr</td></tr>
          <tr><td>Total Social Welfare Objective</td><td>$W$ (discounted utility sum)</td><td class="num">${activeSim.UTILITY.toFixed(2)}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="eq-card">
      <h3>2. Climate Damage Function</h3>
      <p>Output lost to climate change as a fraction of Gross World Product ($Y_{\\text{GROSS}}$) follows a polynomial function of atmospheric warming $T_{\\text{ATM}}(t)$:</p>
      <p>$$\\Omega(t) = a_1 T_{\\text{ATM}}(t) + a_2 T_{\\text{ATM}}(t)^{a_3}, \\qquad Y_{\\text{NET}}(t) = Y_{\\text{GROSS}}(t)\\,[1 - \\Omega(t)]$$</p>
      <table class="calc-table">
        <thead>
          <tr><th>Quantity</th><th>Worked Evaluation at Year 2100</th><th>Result</th></tr>
        </thead>
        <tbody>
          <tr><td>Damage Coefficients</td><td>$a_1 = ${p.a1},\\quad a_2 = ${p.a2base},\\quad a_3 = ${p.a3}$</td><td class="num">Quadratic Baseline</td></tr>
          <tr><td>2100 Fractional Output Loss</td><td>$\\Omega(2100) = (${p.a1} \\times ${T2100.toFixed(2)}) + (${p.a2base} \\times ${T2100.toFixed(2)}^{${p.a3}})$</td><td class="num">${(dam2100 * 100).toFixed(2)}% of GDP</td></tr>
          <tr><td>2100 Gross Economic Damages</td><td>$Y_{\\text{GROSS}}(2100) \\times \\Omega(2100)$</td><td class="num">$${activeSim.DAMAGES[idx2100].toFixed(2)} Trillion</td></tr>
        </tbody>
      </table>
    </div>

    <div class="eq-card">
      <h3>3. DFAIR 4-Reservoir Carbon Cycle & 2-Box Thermal Model</h3>
      <p>Emitted carbon is partitioned into four decay reservoirs ($R_0, R_1, R_2, R_3$) scaled by a state-dependent decay factor $\\alpha(t)$ solved from the 100-year Impulse Response Function ($\\text{IRF}_{100}$):</p>
      <p>$$\\text{IRF}_{100}(t) = \\text{irf}_0 + \\text{irc}\\cdot C_{\\text{ACC}}(t) + \\text{irt}\\cdot T_{\\text{ATM}}(t), \\qquad F(t) = F_{2\\times} \\frac{\\ln(M_{\\text{AT}}(t)/M_{\\text{eq}})}{\\ln 2} + F_{\\text{misc}}(t) + F_{\\text{GHG,abate}}(t)$$</p>
      <table class="calc-table">
        <thead>
          <tr><th>Climate / Carbon Metric</th><th>Model Evaluation (Year 2100)</th><th>Result</th></tr>
        </thead>
        <tbody>
          <tr><td>Equilibrium Climate Sensitivity</td><td>$\\text{ECS} = F_{2\\times}(t_{\\text{eq},1} + t_{\\text{eq},2}) = ${p.fco22x}(${p.teq1} + ${p.teq2})$</td><td class="num">${ecsImplied.toFixed(2)} °C</td></tr>
          <tr><td>Atmospheric Carbon Mass</td><td>$M_{\\text{AT}}(2100)$ (${activeSim.ppm[idx2100].toFixed(0)} ppm)</td><td class="num">${mat2100.toFixed(1)} GtC</td></tr>
          <tr><td>Radiative Forcing & Warming</td><td>$F(2100) = ${forc2100.toFixed(2)}\\text{ W/m}^2$</td><td class="num">+${T2100.toFixed(2)} °C</td></tr>
        </tbody>
      </table>
    </div>

    <div class="eq-card">
      <h3>4. Abatement Cost, Carbon Price & Social Cost of Carbon (SCC)</h3>
      <p>Mitigation cost share and the optimal marginal carbon price are determined by backstop technology cost $P_{\\text{back}}(t)$ and control rate $\\mu(t)$:</p>
      <p>$$\\Lambda(t) = \\theta_1(t)\\,\\mu(t)^{\\theta_2}, \\qquad P_{\\text{carbon}}(t) = P_{\\text{back}}(t)\\,\\mu(t)^{\\theta_2 - 1}, \\qquad \\text{SCC}(t) = -1000 \\cdot \\frac{\\partial W / \\partial E_{\\text{CO2}}(t)}{\\partial W / \\partial C(t)}$$</p>
      <table class="calc-table">
        <thead>
          <tr><th>Policy / Valuation Metric</th><th>Calculation</th><th>Result</th></tr>
        </thead>
        <tbody>
          <tr><td>2050 Optimal Carbon Price</td><td>$${pb2050.toFixed(1)} \\times (${mu2050.toFixed(3)})^{${(p.expcost2 - 1).toFixed(2)}}$ ($\\mu_{2050} = ${(mu2050 * 100).toFixed(1)}\\%$)</td><td class="num">$${cp2050.toFixed(2)} / tCO₂</td></tr>
          <tr><td>2020 Social Cost of Carbon</td><td>Marginal welfare cost of $+1\\text{ GtCO}_2$ pulse at $t=2020$</td><td class="num">$${activeSim.scc2020.toFixed(2)} / tCO₂</td></tr>
        </tbody>
      </table>
    </div>
  `;

  if (window.MathJax && window.MathJax.typesetPromise) {
    window.MathJax.typesetPromise([container]);
  }
}

// Export Baseline vs Custom Time-Series Data as a CSV file
function downloadComparisonCSV() {
  if (!baselineResult) return alert("Baseline data not ready yet.");
  const b = baselineResult;
  const c = customResult || baselineResult;
  if (!b) return;

  const headers = [
    "Year",
    "Baseline_MIU", "Baseline_ECO2_GtCO2", "Baseline_CPRICE_USD", "Baseline_TATM_C", "Baseline_PPM", "Baseline_DAMFRAC", "Baseline_YGROSS_TUSD", "Baseline_CPC_kUSD",
    ...(c ? ["Custom_MIU", "Custom_ECO2_GtCO2", "Custom_CPRICE_USD", "Custom_TATM_C", "Custom_PPM", "Custom_DAMFRAC", "Custom_YGROSS_TUSD", "Custom_CPC_kUSD"] : [])
  ];

  const rows = b.years.map((yr, i) => {
    const baseCols = [
      yr,
      b.MIU[i].toFixed(4), b.ECO2[i].toFixed(3), b.CPRICE[i].toFixed(2),
      b.TATM[i].toFixed(3), b.ppm[i].toFixed(1), b.DAMFRAC[i].toFixed(5),
      b.YGROSS[i].toFixed(2), b.CPC[i].toFixed(3)
    ];
    if (!c) return baseCols.join(",");
    const custCols = [
      c.MIU[i].toFixed(4), c.ECO2[i].toFixed(3), c.CPRICE[i].toFixed(2),
      c.TATM[i].toFixed(3), c.ppm[i].toFixed(1), c.DAMFRAC[i].toFixed(5),
      c.YGROSS[i].toFixed(2), c.CPC[i].toFixed(3)
    ];
    return [...baseCols, ...custCols].join(",");
  });

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
  const link = document.createElement("a");
  link.setAttribute("href", encodeURI(csvContent));
  link.setAttribute("download", `DICE2023_Comparison_${currentScenario}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// 7. Parameter Encyclopedia Table
function initParameterGuideTable() {
  const tbody = document.getElementById("guideTableBody");
  tbody.innerHTML = PARAM_META.map(meta => `
    <tr>
      <td><strong>${meta.name}</strong><br/><code>${meta.id}</code></td>
      <td>${meta.group}</td>
      <td><strong>${formatNum(DICE2023_DEFAULTS[meta.id])}</strong></td>
      <td>${meta.unit || "—"}</td>
      <td>${meta.desc}</td>
    </tr>
  `).join("");
}

function formatNum(val) {
  if (Math.abs(val) >= 100) return val.toFixed(0);
  if (Math.abs(val) >= 1) return val.toFixed(2);
  if (Math.abs(val) >= 0.01) return val.toFixed(3);
  return val.toFixed(4);
}