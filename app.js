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
  initTripleTTab();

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

// MARK: 1. Navigation Tabs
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

      //rezise for triple t
      if (btn.dataset.tab === "tab-sim" || btn.dataset.tab === "tab-triplet") {
        window.dispatchEvent(new Event("resize"));
      }

    });
  });
}

// MARK: 2. Official 11 Scenarios Dropdown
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

// MARK: 3. Collapsible Parameter Accordions & Sliders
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

// MARK:4. Run Custom Model & Reset Actions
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

// MARK:5. Render KPIs, Charts, Live Equations, and Solver Table
function renderAll() {
  renderKPICards();
  renderCharts();
  renderSolverTable();
  renderEquationsTab();
}

// if ts crashes this is fallback
function safeVal(arrOrVal, idx, digits, fallback) {
  const v = Array.isArray(arrOrVal) ? arrOrVal[idx] : arrOrVal;
  return (typeof v === "number" && !isNaN(v)) ? v.toFixed(digits) : fallback;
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

// MARK: 6. Live Equations & Step by Step Breakdown With Parameters
function renderEquationsTab() {
  const container = document.getElementById("equationsContainer");
  if (!container) return;

  const p = buildComputedParams(currentParams, currentScenario);
  const r = customResult || baselineResult;
  if (!r) return;

  const runName = customResult ? "Active Custom / Scenario Run" : "DICE-2023 Optimal Baseline";
  const irf2020 = (p.irf0 + p.irc * ((p.cumemiss0 || 633) - (p.mat0 - p.mateq)) + p.irt * r.TATM[0]).toFixed(2);

  container.innerHTML = `
    <div class="eq-card">
      <h3>1. Social Welfare Objective & Risk-Adjusted Discounting</h3>
      <p> DICE-2023 maximizes discounted per-capita consumption utility across 81 five-year observation periods. Unlike DICE-2016, DICE-2023 adds a climate-beta risk premium ($\\beta_{\\text{clim}}\\pi$) and a precautionary growth-uncertainty term ($\\sigma_g^2 t$) because climate damages are correlated with future economic output that can be desribed in this equation:</p>
      <p>$$W = \\Delta t \\cdot s_1 \\sum_{t=0}^{80} L(t) R(t) \\left[ \\frac{c(t)^{1-\\eta} - 1}{1-\\eta} - 1 \\right] + s_2, \\qquad R(t) = \\prod_{\\tau=0}^{t} \\left(1 + r_{\\text{artp}}(\\tau)\\right)^{-\\Delta t}$$</p>
      <table class="var-glossary">
        <thead><tr><th>Symbol / Number</th><th>Current Value</th><th>Meaning &amp; Role in Equation</th></tr></thead>
        <tbody>
          <tr><td class="var-sym">$W$</td><td class="num">${safeVal(r.UTILITY, 0, 2, "—")}</td><td><strong>Objective Cell (Social Welfare):</strong> Total discounted utility maximized by the optimizer (${runName}).</td></tr>
          <tr><td class="var-sym">$\\Delta t$ (<code>tstep</code>)</td><td class="num">${p.tstep} yrs</td><td>Length of each time step (5 years per period across $t = 0\\dots 80$, spanning 2020–2420).</td></tr>
          <tr><td class="var-sym">$L(t)$</td><td class="num">${safeVal(p.l, 0, 0, "7752")}M (2020)</td><td>Global population in millions (exogenous path converging toward ~10.8 billion).</td></tr>
          <tr><td class="var-sym">$c(t)$ (<code>CPC</code>)</td><td class="num">$${safeVal(r.CPC, 0, 2, "11.55")}k</td><td>Per-capita consumption in thousands of 2019 USD per person per year ($C(t) \\times 1000 / L(t)$).</td></tr>
          <tr><td class="var-sym">$\\eta$ (<code>elasmu</code>)</td><td class="num">${safeVal(p.elasmu, 0, 2, "0.95")}</td><td>Elasticity of marginal utility of consumption (curbs inequality across generations; higher $\\eta$ values poorer present generations more).</td></tr>
          <tr><td class="var-sym">$\\rho$ (<code>prstp</code>)</td><td class="num">${safeVal(p.prstp, 0, 4, "0.0010")}</td><td>Pure rate of social time preference (impatience rate on future utility).</td></tr>
          <tr><td class="var-sym">$\\beta_{\\text{clim}}, \\pi$</td><td class="num">${safeVal(p.betaclim, 0, 2, "0.50")}, ${safeVal(p.pi_val, 0, 3, "0.010")}</td><td>Climate beta ($\\beta_{\\text{clim}}$) multiplied by equity risk premium ($\\pi$), adjusting the discount rate for macroeconomic climate risk.</td></tr>
          <tr><td class="var-sym">$s_1, s_2$</td><td class="num">${p.scale1}, ${p.scale2}</td><td>Numerical scaling constants used so $W$ stays well-conditioned for nonlinear solvers without changing optimal choices.</td></tr>
        </tbody>
      </table>
    </div>

    <div class="eq-card">
      <h3>2. Macroeconomic Output, Climate Damages & Abatement Cost</h3>
      <p>Gross output or $Y_{\\text{gross}}(t)$ is produced via a Cobb-Douglas production function of capital and labor. Climate warming reduces output by fraction $\\Omega(t)$, while cutting emissions reduces output by abatement cost fraction $\\Lambda(t)$.</p>
      <p>$$Y_{\\text{gross}}(t) = A(t) K(t)^{\\gamma} \\left(\\frac{L(t)}{1000}\\right)^{1-\\gamma}, \\qquad \\Omega(t) = a_1 T_{\\text{ATM}}(t) + a_2 T_{\\text{ATM}}(t)^{a_3}, \\qquad \\Lambda(t) = \\theta_1(t)\\mu(t)^{\\theta_2}$$</p>
      <table class="var-glossary">
        <thead><tr><th>Symbol / Number</th><th>Current Value</th><th>Meaning &amp; Role in Equation</th></tr></thead>
        <tbody>
          <tr><td class="var-sym">$A(t)$</td><td class="num">${safeVal(p.al, 0, 2, "5.84")} (2020)</td><td>Total Factor Productivity (TFP), representing exogenous technological progress over time.</td></tr>
          <tr><td class="var-sym">$K(t)$</td><td class="num">$${safeVal(r.K, 0, 1, p.k0)}T</td><td>Global physical capital stock (trillions of 2019 USD), depreciating at $\\delta_K = ${p.dk}$ per year and replenished by investment $I(t) = S(t)Y(t)$.</td></tr>
          <tr><td class="var-sym">$\\gamma$ (<code>gama</code>)</td><td class="num">${safeVal(p.gama, 0, 2, "0.30")}</td><td>Capital elasticity of output (capital's share of gross world income; $1 - \\gamma = 0.70$ is labor's share).</td></tr>
          <tr><td class="var-sym">$\\Omega(t)$</td><td class="num">${(r.DAMFRAC[6]*100).toFixed(2)}% (2050)</td><td>Climate damage fraction of gross output lost at atmospheric temperature anomaly $T_{\\text{ATM}}(t)$.</td></tr>
          <tr><td class="var-sym">$a_1, a_2, a_3$</td><td class="num">${p.a1}, ${p.a2base}, ${p.a3}</td><td>Damage function parameters: linear term ($a_1 = 0$), quadratic coefficient ($a_2$), and damage exponent ($a_3 = 2$).</td></tr>
          <tr><td class="var-sym">$\\mu(t)$ (<code>MIU</code>)</td><td class="num">${(r.MIU[6]*100).toFixed(1)}% (2050)</td><td><strong>Decision Variable:</strong> Emissions control rate ($0$ = no abatement, $1$ = 100% decarbonization, $>1$ = net-negative emissions).</td></tr>
          <tr><td class="var-sym">$\\theta_1(t), \\theta_2$</td><td class="num">$\\theta_2 = ${p.expcost2}$</td><td>Abatement cost coefficient $\\theta_1(t) = \\frac{P_{\\text{back}}(t)\\sigma(t)}{1000\\theta_2}$ and convexity exponent $\\theta_2 = 2.6$ (making deep cuts increasingly expensive).</td></tr>
        </tbody>
      </table>
    </div>

    <div class="eq-card">
      <h3>3. DFAIR 4-Reservoir Carbon Cycle & 2-Layer Thermal Model</h3>
      <p>DICE-2023 replaces the older 3-box carbon cycle with something called "DFAIR" or DICE's Finite Amplitude Impulse-Response model. Atmospheric $\\text{CO}_2$ is split into four decay reservoirs ($R_0\\dots R_3$) whose decay timescales stretch by factor $\\alpha(t)$ as cumulative carbon uptake $C_{\\text{ACC}}(t)$ and warming $T_{\\text{ATM}}(t)$ weaken ocean and land carbon sinks.</p>
      <p>$$\\text{IRF}_{100}(t) = \\text{irf}_0 + \\text{irc}\\cdot C_{\\text{ACC}}(t) + \\text{irt}\\cdot T_{\\text{ATM}}(t), \\qquad M_{\\text{AT}}(t) = M_{\\text{eq}} + \\sum_{j=0}^{3} R_j(t)$$</p>
      <table class="var-glossary">
        <thead><tr><th>Symbol / Number</th><th>Current Value</th><th>Meaning &amp; Role in Equation</th></tr></thead>
        <tbody>
          <tr><td class="var-sym">$\\text{IRF}_{100}(t)$</td><td class="num">${irf2020} yrs</td><td>100-year integrated airborne fraction of a $\\text{CO}_2$ pulse; governs the state-dependent decay scaling factor $\\alpha(t)$.</td></tr>
          <tr><td class="var-sym">$\\text{irf}_0, \\text{irc}, \\text{irt}$</td><td class="num">${p.irf0}, ${p.irc}, ${p.irt}</td><td>DFAIR feedback coefficients linking baseline airborne retention ($\\text{irf}_0$), cumulative carbon uptake ($\\text{irc}$), and warming ($\\text{irt}$).</td></tr>
          <tr><td class="var-sym">$M_{\\text{AT}}(t), M_{\\text{eq}}$</td><td class="num">${safeVal(r.MAT, 0, 0, "884")}, ${p.mateq} GtC</td><td>Atmospheric carbon mass $M_{\\text{AT}}(t)$ and pre-industrial equilibrium stock $M_{\\text{eq}} = 588\\text{ GtC}$ ($\\approx 277\\text{ ppm}$).</td></tr>
          <tr><td class="var-sym">$F(t), F_{2\\times}$</td><td class="num">${p.fco22x} \\text{ W/m}^2</td><td>Total radiative forcing $F(t) = F_{2\\times}\\frac{\\ln(M_{\\text{AT}}(t)/M_{\\text{eq}})}{\\ln 2} + F_{\\text{ex}}(t)$, where $F_{2\\times}$ is forcing from doubled $\\text{CO}_2$.</td></tr>
          <tr><td class="var-sym">$T_{\\text{ATM}}(t)$</td><td class="num">+${safeVal(r.TATM, 0, 2, "1.18")} °C</td><td>Global mean surface temperature anomaly above pre-industrial levels, combining fast upper-ocean/atmosphere and slow deep-ocean thermal boxes.</td></tr>
        </tbody>
      </table>
    </div>

    <div class="eq-card">
      <h3>4. Applications to the Real World</h3>
      <p><strong>Key Parameters to Watch in the Real World:</strong></p>
      <ul style="padding-left:1.2rem; font-size:0.88rem;">
        <li><strong>Pure Time Preference (<code>prstp</code>) &amp; Climate Beta (<code>betaclim</code>):</strong> Both of these control how heavily future climate damages are discounted into today's dollars. The rate of pure time prefrance changes how much weight people or policymakers give to the present versus the future while Climate Beta captures how closely the risk profile of climate investments (so like abatement or clean energy) matches the overall economy's market risk. Higher values of both lower the 2020 Social Cost of Carbon.</li>
        <li><strong>Quadratic Damage Coefficient (<code>a2base</code>):</strong> Governs economic sensitivity to warming. Tripling it from <code>0.003467</code> to <code>0.01</code> (<em>Alternative High Damages</em>) reflects non-market and catastrophic climate risks.</li>
        <li><strong>Backstop Technology Cost (<code>pback2050</code>):</strong> Represents the real-world cost per ton of $\\text{CO}_2$ of zero-carbon replacement technologies (e.g., direct air capture, green hydrogen) needed to reach net zero.</li>
      </ul>
      <p style="margin-top:0.9rem;"><strong>Breakdown of Nordhaus's Preset DICE simulations:</strong></p>
      <ul style="padding-left:1.2rem; font-size:0.88rem;">
        <li><strong>C/B Optimal:</strong> Unconstrained welfare-maximizing path balancing marginal abatement costs against marginal climate damages.</li>
        <li><strong>Base (Current Policies):</strong> Simulates minimal climate action (carbon price starting at ~$6/tCO₂ and growing at 2.5%/yr).</li>
        <li><strong>Max 2.0°C &amp; Max 1.5°C:</strong> Cost-effectiveness runs capping peak warming strictly below Paris Agreement temperature thresholds.</li>
        <li><strong>Paris Extended:</strong> Constrains $\\mu(t)$ to follow extended international Paris Accord pledges.</li>
        <li><strong>Discount Rates r1–r5 (1%–5%):</strong> Replaces risk-adjusted discounting with fixed deterministic discount rates for policy sensitivity testing.</li>
      </ul>
      <p style="margin-top:0.9rem; margin-bottom:0.35rem;"><strong>la la la citations:</strong></p>
      <ol style="padding-left:1.25rem; font-size:0.84rem; color:var(--muted); margin-bottom:0;">
        <li>Barrage, L., &amp; Nordhaus, W. D. (2024). <em>Policies, projections, and the social cost of carbon: Results from the DICE-2023 model</em>. Proceedings of the National Academy of Sciences (PNAS), 121(13), e2312030121.</li>
        <li>Nordhaus, W. D., &amp; Barrage, L. (2023). <em>DICE-2023 User’s Manual</em>. Cowles Foundation / Yale University.</li>
        <li>Leach, N. J., et al. (2021). <em>FaIRv2.0.0: A generalized impulse response model for climate simulations</em>. Geoscientific Model Development, 14(5), 3007–3036.</li>
        <li>Dietz, S., Gollier, C., &amp; Kessler, L. (2018). <em>The climate beta</em>. Journal of Environmental Economics and Management, 87, 258–274.</li>
      </ol>
    </div>
  `;

  if (window.MathJax && window.MathJax.typesetPromise) {
    window.MathJax.typesetPromise([container]).catch(() => {});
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

// MARK:7. Parameter Encyclopedia Table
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

// MARK: 8. Tab 4: Excel-like Solver Output Table 
function renderSolverTable() {
  const strip = document.getElementById("solverSummaryStrip");
  const table = document.getElementById("solverDataTable");
  const label = document.getElementById("dataRunLabel");
  if (!strip || !table) return;

  const r = customResult || baselineResult;
  if (!r) return;

  if (label) {
    label.textContent = customResult
      ? `Active Custom / Scenario Run (${DICE_SCENARIOS[currentScenario].label})`
      : "DICE-2023 Optimal Baseline";
  }

  strip.innerHTML = `
    <div><span class="solver-cell-tag tag-obj">OBJECTIVE CELL (W)</span> <strong>${r.UTILITY.toFixed(2)}</strong></div>
    <div><span class="solver-cell-tag tag-dec">DECISION VARIABLES</span> <strong>μ(t)</strong> Abatement Rate &amp; <strong>S(t)</strong> Savings Rate</div>
    <div><span class="solver-cell-tag tag-state">HORIZON</span> <strong>81 Periods</strong> (2020–2420, Δt = 5 yrs)</div>
  `;

  let html = `
    <thead>
      <tr>
        <th>Period / Year</th>
        <th>μ(t) Abatement [Dec.]</th>
        <th>S(t) Savings [Dec.]</th>
        <th>Carbon Price ($/tCO₂)</th>
        <th>Total Emissions (GtCO₂/yr)</th>
        <th>Atm. Carbon M_AT (GtC)</th>
        <th>CO₂ Conc. (ppm)</th>
        <th>Atm. Temp T_ATM (°C)</th>
        <th>Damages (% GDP)</th>
        <th>Gross Output ($T)</th>
        <th>Per-Cap Cons. ($k)</th>
      </tr>
    </thead>
    <tbody>
  `;

  for (let i = 0; i < r.years.length; i++) {
    html += `
      <tr>
        <td>t=${i} (${r.years[i]})</td>
        <td class="col-decision">${(r.MIU[i] * 100).toFixed(2)}%</td>
        <td class="col-decision">${(((r.S || r.SAV || [])[i] ?? 0.258) * 100).toFixed(2)}%</td>
        <td>$${r.CPRICE[i].toFixed(2)}</td>
        <td>${r.ECO2[i].toFixed(2)}</td>
        <td>${r.MAT[i].toFixed(1)}</td>
        <td>${r.ppm[i].toFixed(1)}</td>
        <td>+${r.TATM[i].toFixed(3)}°C</td>
        <td>${(r.DAMFRAC[i] * 100).toFixed(3)}%</td>
        <td>$${r.YGROSS[i].toFixed(2)}T</td>
        <td>$${r.CPC[i].toFixed(2)}k</td>
      </tr>
    `;
  }

  html += `</tbody>`;
  table.innerHTML = html;
}


// MARK: 9. TAB 5: TRIPLE-T IAM CONTROLLER
let ttParams = makeTripleTParams();
let ttResults = null;

function initTripleTTab() {
  const container = document.getElementById("ttAccordionContainer");
  if (!container) return;

  const defaults = makeTripleTParams();

  TRIPLET_SLIDER_GROUPS.forEach((grp, idx) => {
    const details = document.createElement("details");
    details.className = "param-group";
    if (idx === 1) details.open = true; // Open Discounting parameters by default

    const summary = document.createElement("summary");
    summary.textContent = `${grp.group} (${grp.items.length})`;
    details.appendChild(summary);

    const listDiv = document.createElement("div");
    listDiv.className = "param-list";

    grp.items.forEach(item => {
      const defVal = defaults[item.id];
      const div = document.createElement("div");
      div.className = "slider-item";
      div.id = `tt-wrap-${item.id}`;

      div.innerHTML = `
        <div class="slider-header">
          <span>${item.label}</span>
          <span id="tt-val-${item.id}">${formatNum(defVal)} ${item.unit}</span>
        </div>
        <div class="dice-orig-badge">Default: ${formatNum(defVal)} ${item.unit}</div>
        <input type="range" id="tt-slider-${item.id}" min="${item.min}" max="${item.max}" step="${item.step}" value="${defVal}" />
      `;

      const slider = div.querySelector("input");
      slider.addEventListener("input", () => {
        const val = parseFloat(slider.value);
        ttParams[item.id] = val;
        document.getElementById(`tt-val-${item.id}`).textContent = `${formatNum(val)} ${item.unit}`;
        if (Math.abs(val - defVal) > 1e-9) div.classList.add("modified");
        else div.classList.remove("modified");
      });

      listDiv.appendChild(div);
    });

    details.appendChild(listDiv);
    container.appendChild(details);
  });

  document.getElementById("btnRunTripleT").addEventListener("click", runTripleTUI);
  document.getElementById("btnResetTripleT").addEventListener("click", resetTripleTUI);

  // Initial solve
  runTripleTUI();
}

function runTripleTUI() {
  const statusEl = document.getElementById("ttSolveStatus");
  const checks = document.querySelectorAll("#ttScenarioChecks input[type='checkbox']:checked");
  const selectedIds = Array.from(checks).map(c => c.value);

  if (selectedIds.length === 0) {
    alert("Please select at least one discounting scenario to compare.");
    return;
  }

  if (statusEl) statusEl.textContent = "Optimising Triple-T scenarios...";
  setTimeout(() => {
    ttResults = runAllTripleT(ttParams, selectedIds);
    renderTripleTResults();
    if (statusEl) statusEl.textContent = `Solved (${selectedIds.length} scenarios)`;
  }, 20);
}

function resetTripleTUI() {
  ttParams = makeTripleTParams();
  const defaults = makeTripleTParams();
  TRIPLET_SLIDER_GROUPS.forEach(grp => {
    grp.items.forEach(item => {
      const slider = document.getElementById(`tt-slider-${item.id}`);
      const valSpan = document.getElementById(`tt-val-${item.id}`);
      const wrap = document.getElementById(`tt-wrap-${item.id}`);
      if (slider) slider.value = defaults[item.id];
      if (valSpan) valSpan.textContent = `${formatNum(defaults[item.id])} ${item.unit}`;
      if (wrap) wrap.classList.remove("modified");
    });
  });
  runTripleTUI();
}

function renderTripleTResults() {
  if (!ttResults) return;
  const tbody = document.querySelector("#ttSummaryTable tbody");
  const diagBox = document.getElementById("ttDiagnosticsBox");

  const runs = Object.values(ttResults);

  // 1. Summary Table
  tbody.innerHTML = runs.map(r => {
    const s = r.summary;
    return `
      <tr>
        <td><strong style="color:${r.scen.color};">●</strong> <strong>${s.scenario}</strong></td>
        <td class="num">${s.abate_2050_pct}%</td>
        <td class="num">${s.abate_2100_pct}%</td>
        <td class="num">+${s.peak_temp_C}°C</td>
        <td class="num">+${s.temp_2050_C}°C</td>
        <td class="num">+${s.temp_2100_C}°C</td>
        <td class="num">${s.REG_final}</td>
        <td class="num">${s.SEG_final_mean}</td>
        <td class="num"><strong>$${s.SCC_usd_per_t}</strong></td>
        <td class="num">${s.eff_rate_PRG_pct}%</td>
        <td class="num">${s.eff_rate_REG_pct}%</td>
        <td class="num">${s.eff_rate_SEG_pct}%</td>
      </tr>
    `;
  }).join("");

  // 2. Diagnostics Box
  diagBox.textContent = runs.map(r =>
    `SCENARIO: ${r.scen.label} | Welfare: ${r.welfare.toFixed(3)} | SCC: $${Math.round(r.scc)}/tCO2 | Eff. Rates (PRG/REG/SEG): ${(r.eff.PRG*100).toFixed(2)}% / ${(r.eff.REG*100).toFixed(2)}% / ${(r.eff.SEG*100).toFixed(2)}%`
  ).join("\n");

  // 3. 4 Plotly Charts
  const years = runs[0].sim.year;
  const chartDefs = [
    {
      div: "tt-chart-mu",
      title: "Optimal Emissions Abatement μ(t)",
      yTitle: "Emissions Abated (%)",
      yRange: [0, 105],
      getY: r => r.sim.mu_obs.map(v => v * 100)
    },
    {
      div: "tt-chart-temp",
      title: "Global Temperature Anomaly",
      yTitle: "°C Above Pre-Industrial",
      yRange: null,
      getY: r => r.sim.Temp
    },
    {
      div: "tt-chart-reg",
      title: "Regeneratable Ecological Goods (REG)",
      yTitle: "REG Stock (Initial = 0.70)",
      yRange: [0, 1.05],
      getY: r => r.sim.R
    },
    {
      div: "tt-chart-seg",
      title: "Sovereign Ecological Goods (SEG)",
      yTitle: "Expected SEG Stock (Initial = 1.0)",
      yRange: [0, 1.05],
      getY: r => r.sim.S_mean
    }
  ];

  chartDefs.forEach(cfg => {
    const traces = runs.map(r => ({
      x: years,
      y: cfg.getY(r),
      name: r.scen.shortLabel,
      type: "scatter",
      mode: "lines",
      line: {
        color: r.scen.color,
        width: r.scen.id === "tiered_arisa" ? 3.2 : 2.3,
        dash: r.scen.id === "high_rho" ? "dot" : "solid"
      }
    }));

    const layout = {
      title: { text: cfg.title, font: { family: "Source Serif 4, Georgia, serif", size: 15, color: "#0f2942" } },
      font: { family: "Inter, sans-serif", color: "#162432" },
      margin: { t: 42, r: 20, b: 42, l: 58 },
      height: 300,
      xaxis: { title: "Year", gridcolor: "#e6eef0" },
      yaxis: { title: cfg.yTitle, gridcolor: "#e6eef0", ...(cfg.yRange ? { range: cfg.yRange } : {}) },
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

function formatNum(val) {
  if (Math.abs(val) >= 100) return val.toFixed(0);
  if (Math.abs(val) >= 1) return val.toFixed(2);
  if (Math.abs(val) >= 0.01) return val.toFixed(3);
  return val.toFixed(4);
}
