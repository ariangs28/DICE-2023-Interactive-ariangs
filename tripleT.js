// welcome hungry child...
// this is version like 2(ish) of the triple-tiered discounting IAM,
// but rewritten in javascript to be integrated with the DICE interactive

// ------------------------------------
// 1. DEFAULT PARAMETERS & METADATA
// ------------------------------------
function makeTripleTParams(overrides = {}) {
  const p = {
    // --- time ---
    n_intervals: 20,  // 20 decade-intervals = 200 years simulated
    n_obs: 21,        // 21 observations including 2025
    dt: 10,
    start_year: 2025,

    // --- economy (PRG track) ---
    Y0: 105,          // world gross output at start of sim ($ trillions)
    g: 0.015,         // exogenous growth rate of output (1.5% per year)
    sigma0: 0.35,     // initial emissions output at start (GtCO2/$trillions)
    decarb: 0.010,    // exogenous decarbonization rate (1% per year)
    abate_c0: 0.07,   // initial abatement cost coefficient (share of output)
    abate_exp: 2.6,   // exponent for abatement cost function (DICE uses 2.6)
    abate_decline: 0.005, // decline in costs as tech progresses (per year)
    mu_max: 1.0,      // maximum abatement rate (1 = 100% emissions fully cut)

    // --- Carbon removal from atmosphere ---
    removal_max: 0.10, // max removal as share of potential emissions
    removal_c0: 0.15,  // initial carbon removal cost coefficient

    // --- carbon cycle ---
    M_pi: 588,        // pre-industrial carbon stock (GtC)
    M0: 905,          // initial atmospheric carbon stock (GtC)
    airborne: 0.45,   // % emissions that stay in atmosphere (DICE uses 0.45)
    uptake: 0.01,     // % carbon absorbed (oceans) per decade (DICE uses 0.01)

    // --- temperature ---
    T0: 1.2,          // initial temperature (deg C) relative to pre-industrial
    ecs: 3.0,         // climate sensitivity (deg C per doubling of CO2)
    temp_lag: 0.25,   // lag in temperature response to CO2 (DICE uses 0.25)

    // --- damages to output (PRG) ---
    dmg_a: 0.00236,   // DICE-like quadratic damage function
    dmg_b: 0,         // fat-tailed term (0 = no fat tail); Weitzman: 5.1e-6
    dmg_k: 6.754,     // exponent of fat-tailed term (DICE: 2.8, Weitzman: 6.754)

    // --- REG stock (forests, fisheries, wetlands) ---
    R0: 0.70,         // initial stock of REGs (1 = pristine)
    reg_rate: 0.30,   // natural regrowth rate per decade (logistic)
    reg_deg: 0.02,    // climate degradation per decade per deg C^2 (DICE-like)
    R_min: 0.02,      // finite floor REG stock (1 = pristine, 0 = fully degraded)

    // --- SEG stock ---
    tip_mid: 2.5,     // peak temp when half SEG is lost (deg C)
    tip_width: 0.5,   // how sharp tipping is (smaller = sharper/more abrupt)
    tip_sd: 0.8,      // uncertainty tip_mid (0 = no uncertainty, 1 = uncertain)
    tip_ndraws: 25,   // number draws for deterministic quantile sim
    S_min: 0.05,      // finite floor SEG stock (1 = pristine, 0 = fully degraded)

    // --- preference/elasticity of marginal utility of consumption ---
    eta_C: 1.45,      // risk aversion/inequality aversion for PRG (DICE uses 1.45)
    eta_R: 1.5,       // risk aversion/inequality aversion for REG (DICE uses 1.5)
    eta_S: 2.0,       // risk aversion/inequality aversion for SEG (DICE uses 2.0)
    w_R: 0.01,        // weight on REG (DICE uses 0.01)
    w_S: 0.01,        // weight on SEG (DICE uses 0.01)

    // --- Tiered & Gamma discounting slider defaults ---
    rhoP: 0.040,
    rhoR: 0.015,
    rhoS: 0.000,
    rho_decay: 0.005,
    gamma_mean: 0.040,
    gamma_sd: 0.030
  };
  return { ...p, ...overrides };
}

const TRIPLET_SLIDER_GROUPS = [
  {
    group: "Economic & Carbon Removal",
    items: [
      { id: "g", label: "Annual economic growth", min: 0, max: 0.04, step: 0.001, unit: "/yr" },
      { id: "decarb", label: "Annual tech decarbonisation", min: 0, max: 0.03, step: 0.001, unit: "/yr" },
      { id: "abate_c0", label: "Initial abatement cost", min: 0.01, max: 0.20, step: 0.005, unit: "share" },
      { id: "abate_decline", label: "Annual decline in abatement cost", min: 0, max: 0.02, step: 0.001, unit: "/yr" },
      { id: "removal_max", label: "Maximum carbon removal", min: 0, max: 0.50, step: 0.01, unit: "share" },
      { id: "removal_c0", label: "Carbon removal cost", min: 0.01, max: 0.50, step: 0.01, unit: "share" }
    ]
  },
  {
    group: "Discounting (Triple-T & Gamma)",
    items: [
      { id: "rhoP", label: "PRG pure time preference rate", min: 0, max: 0.08, step: 0.001, unit: "/yr" },
      { id: "rhoR", label: "REG pure time preference rate", min: 0, max: 0.08, step: 0.001, unit: "/yr" },
      { id: "rhoS", label: "SEG pure time preference rate", min: 0, max: 0.08, step: 0.001, unit: "/yr" },
      { id: "rho_decay", label: "Declining discount rate (λ)", min: 0.0001, max: 0.02, step: 0.0001, unit: "/yr" },
      { id: "gamma_mean", label: "Weitzman Gamma mean rate", min: 0, max: 0.10, step: 0.001, unit: "/yr" },
      { id: "gamma_sd", label: "Weitzman Gamma std dev", min: 0, max: 0.10, step: 0.001, unit: "/yr" }
    ]
  },
  {
    group: "Climate & SEG Tipping",
    items: [
      { id: "ecs", label: "Climate sensitivity (ECS)", min: 1.5, max: 5.0, step: 0.1, unit: "°C" },
      { id: "tip_mid", label: "SEG tipping midpoint", min: 1.5, max: 4.5, step: 0.1, unit: "°C" },
      { id: "tip_width", label: "SEG tipping width", min: 0.1, max: 1.5, step: 0.05, unit: "°C" },
      { id: "tip_sd", label: "SEG tipping uncertainty", min: 0, max: 1.5, step: 0.05, unit: "°C" }
    ]
  },
  {
    group: "Ecological & Utility Elasticities",
    items: [
      { id: "w_R", label: "REG welfare weight", min: 0, max: 0.10, step: 0.001, unit: "" },
      { id: "w_S", label: "SEG welfare weight", min: 0, max: 0.10, step: 0.001, unit: "" },
      { id: "reg_rate", label: "REG regeneration rate", min: 0, max: 0.60, step: 0.01, unit: "/dec" },
      { id: "reg_deg", label: "REG climate degradation rate", min: 0, max: 0.10, step: 0.005, unit: "/dec" },
      { id: "eta_C", label: "PRG consumption elasticity", min: 0.5, max: 3.0, step: 0.05, unit: "" },
      { id: "eta_R", label: "REG utility elasticity", min: 0.5, max: 3.0, step: 0.05, unit: "" },
      { id: "eta_S", label: "SEG utility elasticity", min: 0.5, max: 3.0, step: 0.05, unit: "" }
    ]
  }
];

// --------------------------------------------------
// 2. 4 DISCOUNTING SCENARIOS
// --------------------------------------------------
function defaultTripleTScenarios(p) {
  return {
    low_rho: {
      id: "low_rho",
      label: "Stern (0.1% Pure Time Preference)",
      shortLabel: "Stern",
      color: "#bf3f3f",
      type: "constant",
      rhoP: 0.001,
      rhoR: 0.001,
      rhoS: 0.001,
      nature: 1
    },
    high_rho: {
      id: "high_rho",
      label: "Nordhaus (1.5% DICE-like)",
      shortLabel: "Nordhaus (DICE-like)",
      color: "#64748b",
      type: "constant",
      rhoP: 0.015,
      rhoR: 0.015,
      rhoS: 0.015,
      nature: 1
    },
    tiered_arisa: {
      id: "tiered_arisa",
      label: "AA Proposed 3-Tiered (Triple-T)",
      shortLabel: "Triple-T (Arisa)",
      color: "#0d7377",
      type: "declining",
      rhoP: p.rhoP,
      rhoR: p.rhoR,
      rhoS: p.rhoS,
      rho_decay: p.rho_decay,
      nature: 1
    },
    weitzman_gamma: {
      id: "weitzman_gamma",
      label: "Weitzman Gamma Discounting",
      shortLabel: "Weitzman Gamma",
      color: "#1d63b8",
      type: "gamma",
      gamma_mean: p.gamma_mean,
      gamma_sd: p.gamma_sd,
      nature: 1
    }
  };
}

// --------------------------------------------
// 3. HELPER & DISCOUNTING FUNCTIONS
// --------------------------------------------
function crraScalar(x, eta) {
  const safeX = Math.max(x, 1e-12);
  if (Math.abs(eta - 1) < 1e-9) return Math.log(safeX);
  return (Math.pow(safeX, 1 - eta) - 1) / (1 - eta);
}

// Inverse standard normal CDF (Acklam's rational approximation) for qnorm()
function qnorm(prob) {
  const p = Math.min(Math.max(prob, 1e-12), 1 - 1e-12);
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0, -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0, 3.754408661907416e0];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q, r;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
           ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
           (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
}

// Standard normal CDF (pnorm)
function pnorm(x, mean = 0, sd = 1) {
  const z = (x - mean) / sd;
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const prob = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - prob : prob;
}

function scenarioDiscountFactors(scen, account, yearsArr) {
  if (scen.type === "gamma") {
    const v = scen.gamma_sd * scen.gamma_sd;
    if (v === 0) return yearsArr.map(y => Math.exp(-scen.gamma_mean * y));
    return yearsArr.map(y => Math.pow(1 + (y * v) / scen.gamma_mean, -(scen.gamma_mean * scen.gamma_mean) / v));
  }
  const rhoInit = scen["rho" + account];
  if (scen.type === "constant") {
    return yearsArr.map(y => Math.exp(-rhoInit * y));
  }
  if (scen.type === "declining") {
    const lam = scen.rho_decay;
    return yearsArr.map(y => Math.exp(-(rhoInit / lam) * (1 - Math.exp(-lam * y))));
  }
  return yearsArr.map(() => 1);
}

// --------------------------------------------------------------------------
// 4. PHYSICAL + ECONOMIC MODEL --> this is the real meat of the model
// --------------------------------------------------------------------------
function simulateTripleT(mu, p, pulse = 0) {
  const n = p.n_intervals;
  const n_obs = p.n_obs;

  const year = [];
  for (let i = 0; i < n_obs; i++) year.push(p.start_year + p.dt * i);

  const y_gross = [];
  const sigma = [];
  const emissions = [];
  const abate_c = [];
  const removal_c = [];

  for (let t = 0; t < n; t++) {
    const yg = p.Y0 * Math.pow(1 + p.g, p.dt * t);
    const sig = p.sigma0 * Math.exp(-p.decarb * p.dt * t);
    const grossEm = sig * yg;
    const removal = grossEm * p.removal_max;
    const netEm = grossEm * (1 - mu[t]) - removal;

    const theta1 = p.abate_c0 * Math.exp(-p.abate_decline * p.dt * t);
    const abCost = theta1 * Math.pow(mu[t], p.abate_exp);

    const remTheta = p.removal_c0 * Math.exp(-p.abate_decline * p.dt * t);
    const remCost = remTheta * Math.pow(p.removal_max, p.abate_exp);

    y_gross.push(yg);
    sigma.push(sig);
    emissions.push(netEm);
    abate_c.push(abCost);
    removal_c.push(remCost);
  }

  // --- CARBON AND TEMP ---
  const carbon_stock = new Array(n_obs);
  const temperature = new Array(n_obs);
  carbon_stock[0] = p.M0 + pulse / 3.667;
  temperature[0] = p.T0;

  for (let t = 0; t < n; t++) {
    const emissions_gtc = (emissions[t] * p.dt) / 3.667;
    carbon_stock[t + 1] =
      p.M_pi +
      (carbon_stock[t] - p.M_pi) * (1 - p.uptake) +
      p.airborne * emissions_gtc;

    const eqTemp = p.ecs * Math.log2(carbon_stock[t + 1] / p.M_pi);
    temperature[t + 1] = temperature[t] + p.temp_lag * (eqTemp - temperature[t]);
  }

  // --- INTERVAL MIDPOINT TEMP & CONSUMPTION ---
  const consumption = [];
  const omegaArr = [];
  for (let t = 0; t < n; t++) {
    const temp_mid = (temperature[t] + temperature[t + 1]) / 2;
    let omega = 1 - 1 / (1 + p.dmg_a * Math.pow(temp_mid, 2) + p.dmg_b * Math.pow(temp_mid, p.dmg_k));
    omega = Math.min(omega, 0.95);
    omegaArr.push(omega);
    const c = y_gross[t] * (1 - omega) * Math.max(1 - abate_c[t] - removal_c[t], 0.01);
    consumption.push(c);
  }

  const mu_obs = [...mu, mu[mu.length - 1]];

  // --- REG modeling code ---
  const reg_stock = new Array(n_obs);
  reg_stock[0] = p.R0;
  for (let t = 0; t < n; t++) {
    const r_curr = reg_stock[t];
    const regen = p.reg_rate * r_curr * (1 - r_curr);
    const deg = p.reg_deg * Math.pow(temperature[t], 2) * r_curr;
    reg_stock[t + 1] = Math.min(Math.max(r_curr + regen - deg, p.R_min), 1);
  }

  // --- SEG modeling code ---
  const max_temp = new Array(n_obs);
  max_temp[0] = temperature[0];
  for (let i = 1; i < n_obs; i++) {
    max_temp[i] = Math.max(max_temp[i - 1], temperature[i]);
  }

  let mids = [];
  if (p.tip_ndraws > 1 && p.tip_sd > 0) {
    const lowerProb = pnorm(p.T0, p.tip_mid, p.tip_sd);
    for (let j = 1; j <= p.tip_ndraws; j++) {
      const q = (j - 0.5) / p.tip_ndraws;
      const threshProb = lowerProb + q * (1 - lowerProb);
      mids.push(qnorm(threshProb) * p.tip_sd + p.tip_mid);
    }
  } else {
    mids = [p.tip_mid];
  }

  // seg_stock_draws[t][j]
  const seg_stock_draws = Array.from({ length: n_obs }, () => new Array(mids.length));
  const seg_stock_mean = new Array(n_obs);

  for (let j = 0; j < mids.length; j++) {
    const loss0 = 1 / (1 + Math.exp(-(max_temp[0] - mids[j]) / p.tip_width));
    const initSurv = Math.max(1 - loss0, 1e-10);
    for (let t = 0; t < n_obs; t++) {
      const loss = 1 / (1 + Math.exp(-(max_temp[t] - mids[j]) / p.tip_width));
      const surv = (1 - loss) / initSurv;
      seg_stock_draws[t][j] = Math.min(Math.max(surv, p.S_min), 1);
    }
  }

  for (let t = 0; t < n_obs; t++) {
    let sum = 0;
    for (let j = 0; j < mids.length; j++) sum += seg_stock_draws[t][j];
    seg_stock_mean[t] = sum / mids.length;
  }

  return {
    year,
    mu,
    mu_obs,
    emissions,
    M: carbon_stock,
    Temp: temperature,
    omega: omegaArr,
    abate_cost: abate_c,
    C: consumption,
    R: reg_stock,
    S: seg_stock_draws,
    S_mean: seg_stock_mean
  };
}

// ----------------------------------
// 5. WELFARE AND OPTIMISATION
// ----------------------------------
function welfareTripleT(sim, p, scen) {
  const n = p.n_intervals;
  const years_mid = [];
  for (let i = 1; i <= n; i++) years_mid.push(p.dt * (i - 0.5));

  const df_prg = scenarioDiscountFactors(scen, "P", years_mid);
  const df_reg = scenarioDiscountFactors(scen, "R", years_mid);
  const df_seg = scenarioDiscountFactors(scen, "S", years_mid);

  let total = 0;
  const nDraws = sim.S[0].length;

  for (let t = 0; t < n; t++) {
    const reg_mid = (sim.R[t] + sim.R[t + 1]) / 2;
    const u_c = crraScalar(sim.C[t] / p.Y0, p.eta_C);
    const u_r = crraScalar(reg_mid / p.R0, p.eta_R);

    let u_s_sum = 0;
    for (let j = 0; j < nDraws; j++) {
      const seg_mid = (sim.S[t][j] + sim.S[t + 1][j]) / 2;
      u_s_sum += crraScalar(seg_mid, p.eta_S);
    }
    const u_s = u_s_sum / nDraws;

    total +=
      df_prg[t] * u_c +
      scen.nature * p.w_R * df_reg[t] * u_r +
      scen.nature * p.w_S * df_seg[t] * u_s;
  }

  return p.dt * total;
}

// Fast Coordinate + Gradient Ascent Optimizer for Triple-T mu[0..19]
function optimizeTripleTPolicy(p, scen) {
  const n = p.n_intervals;
  const mu = new Array(n).fill(0.25);

  const evalObj = (arr) => welfareTripleT(simulateTripleT(arr, p), p, scen);
  let bestVal = evalObj(mu);

  const steps = [0.15, 0.05, 0.015, 0.004, 0.001];
  for (const step of steps) {
    let improved = true;
    let iter = 0;
    while (improved && iter < 25) {
      improved = false;
      iter++;
      for (let i = 0; i < n; i++) {
        const orig = mu[i];

        // Try increasing mu[i]
        if (orig < p.mu_max) {
          mu[i] = Math.min(p.mu_max, orig + step);
          const upVal = evalObj(mu);
          if (upVal > bestVal + 1e-8) {
            bestVal = upVal;
            improved = true;
            continue;
          }
        }

        // Try decreasing mu[i]
        if (orig > 0) {
          mu[i] = Math.max(0, orig - step);
          const downVal = evalObj(mu);
          if (downVal > bestVal + 1e-8) {
            bestVal = downVal;
            improved = true;
            continue;
          }
        }

        mu[i] = orig;
      }
    }
  }

  return { mu, welfare: bestVal, converged: true };
}

// ------------------------------------------------------------
// 6. SOCIAL COST OF CARBON AND EFFECTIVE DISCOUNT RATES
// ------------------------------------------------------------
function sccTripleT(mu, p, scen, pulse = 5) {
  const base = simulateTripleT(mu, p, 0);
  const pul = simulateTripleT(mu, p, pulse);
  const delta_welfare = welfareTripleT(base, p, scen) - welfareTripleT(pul, p, scen);
  const mu_c = (p.dt * Math.pow(base.C[0] / p.Y0, -p.eta_C)) / p.Y0;
  return (delta_welfare / mu_c / pulse) * 1000;
}

function effectiveRatesTripleT(sim, p, scen) {
  const n = p.n_intervals;
  const years_mid = [];
  for (let i = 1; i <= n; i++) years_mid.push(p.dt * (i - 0.5));

  const df_prg = scenarioDiscountFactors(scen, "P", years_mid);
  const df_reg = scenarioDiscountFactors(scen, "R", years_mid);
  const df_seg = scenarioDiscountFactors(scen, "S", years_mid);

  const nDraws = sim.S[0].length;
  const r_mid0 = (sim.R[0] + sim.R[1]) / 2;
  let mu_s0 = 0;
  for (let j = 0; j < nDraws; j++) {
    mu_s0 += Math.pow((sim.S[0][j] + sim.S[1][j]) / 2, -p.eta_S);
  }
  mu_s0 /= nDraws;

  const val_prg = [];
  const val_reg = [];
  const val_seg = [];

  for (let t = 0; t < n; t++) {
    const r_mid = (sim.R[t] + sim.R[t + 1]) / 2;
    const mu_p = Math.pow(sim.C[t] / sim.C[0], -p.eta_C);
    const mu_r = Math.pow(r_mid / r_mid0, -p.eta_R);

    let mu_s = 0;
    for (let j = 0; j < nDraws; j++) {
      mu_s += Math.pow((sim.S[t][j] + sim.S[t + 1][j]) / 2, -p.eta_S);
    }
    mu_s = (mu_s / nDraws) / mu_s0;

    val_prg.push(df_prg[t] * mu_p);
    val_reg.push(df_reg[t] * mu_r);
    val_seg.push(df_seg[t] * mu_s);
  }

  const avgRate = (v) => -Math.log(v[v.length - 1] / v[0]) / (years_mid[years_mid.length - 1] - years_mid[0]);

  return {
    PRG: avgRate(val_prg),
    REG: avgRate(val_reg),
    SEG: avgRate(val_seg)
  };
}

// ----------------------------------------------
// 7. RUN ALL SELECTED SCENARIOS
// ----------------------------------------------
function runAllTripleT(p, selectedIds) {
  const allScens = defaultTripleTScenarios(p);
  const results = {};

  for (const id of selectedIds) {
    const sc = allScens[id];
    if (!sc) continue;
    const opt = optimizeTripleTPolicy(p, sc);
    const sim = simulateTripleT(opt.mu, p);
    const sccVal = sccTripleT(opt.mu, p, sc);
    const eff = effectiveRatesTripleT(sim, p, sc);

    // Midpoint temperatures for 2050 (interval index 2 -> midyear 2050) and 2100 (index 7 -> midyear 2100)
    const tempMid2050 = (sim.Temp[2] + sim.Temp[3]) / 2;
    const tempMid2100 = (sim.Temp[7] + sim.Temp[8]) / 2;

    results[id] = {
      scen: sc,
      mu: opt.mu,
      sim,
      welfare: opt.welfare,
      scc: sccVal,
      eff,
      summary: {
        scenario: sc.label,
        abate_2050_pct: Math.round(100 * opt.mu[2]),
        abate_2100_pct: Math.round(100 * opt.mu[7]),
        peak_temp_C: Math.max(...sim.Temp).toFixed(2),
        temp_2050_C: tempMid2050.toFixed(2),
        temp_2100_C: tempMid2100.toFixed(2),
        REG_final: sim.R[sim.R.length - 1].toFixed(2),
        SEG_final_mean: sim.S_mean[sim.S_mean.length - 1].toFixed(2),
        SCC_usd_per_t: Math.round(sccVal),
        eff_rate_PRG_pct: (100 * eff.PRG).toFixed(2),
        eff_rate_REG_pct: (100 * eff.REG).toFixed(2),
        eff_rate_SEG_pct: (100 * eff.SEG).toFixed(2)
      }
    };
  }
  return results;
}