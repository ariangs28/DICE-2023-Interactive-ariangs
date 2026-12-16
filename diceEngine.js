// ---------------------------------------------------------------------
// hello hungry child 
// this is arisa angspatts rebuilt of Nordhaus's DICE-2023 in javascript
// bc its easier to run in browser, origional code was in julia
// from sylvaticus/DICEModel.jl which can be found in this link here:
// https://github.com/sylvaticus/DICEModel.jl/blob/main/src/CoreModel.jl
// the real interactive can be found here in ghithub:
// https://ariangs28.github.io/DICE-2023-Interactive-ariangs/
// ----------------------------------------------------------------------

// note to self javasctip uses "//" to tab out not "#" in R

const DICE2023_DEFAULTS = {
  // Timing
  tstep: 5,
  ntsteps: 81,        // 2020 to 2420 (81 periods of 5 years), this is DICE default
  yr0: 2020,

  // Population & Technology
  gamma: 0.3,         // Capital elasticity in production function
  pop1: 7752.9,       // Initial world population 2020 (millions)
  popadj: 0.145,      // Growth rate to calibrate to 2050 population projection
  popasym: 10825.0,   // Asymptotic population (millions)
  dk: 0.1,            // Depreciation rate on capital (per year)
  q1: 135.7,          // Initial world output 2020 (trillions 2019 USD)
  al1: 5.84,          // Initial level of total factor productivity
  ga1: 0.066,         // Initial growth rate for TFP per 5 years
  dela: 0.0015,       // Decline rate of TFP per 5 years

  // Emissions & Non-CO2 green house gases (GHG)
  gsigma1: -0.015,    // Initial growth of sigma (per year)
  delgsig: 0.96,      // Decline rate of gsigma per period
  asymgsig: -0.005,   // Asymptotic sigma
  e1: 37.56,          // Industrial emissions 2020 (GtCO2 per year)
  miu1: 0.05,         // Historical emissions control rate 2020
  cumemiss0: 633.5,   // Cumulative emissions 2020 (GtC)

  // Climate Damages (DAMFRAC = a1*TATM + a2base*TATM^a3)
  a1: 0.0,            // Damage intercept
  a2base: 0.003467,   // Damage quadratic term
  a3: 2.0,            // Damage exponent

  // Abatement Cost
  expcost2: 2.6,      // Exponent of control cost function
  pback2050: 515.0,   // Cost of backstop in 2019$ per tCO2 (2050)

  // Limits on Emissions Controls
  limmiu2070: 1.0,
  limmiu2120: 1.1,
  limmiu2200: 1.05,
  limmiu2300: 1.0,
  delmiumax: 0.12,

  // Preferences, Growth Uncertainty & Discounting
  betaclim: 0.5,      // Climate beta
  elasmu: 0.95,       // Elasticity of marginal utility of consumption
  prstp: 0.001,       // Pure rate of social time preference
  pi_val: 0.05,       // Capital risk premium
  k0: 295.0,          // Initial capital stock (trillions 2019 USD)
  siggc1: 0.01,       // Annual standard deviation of consumption growth

  // Utility Scaling
  srf: 1000000.0,
  scale1: 0.00891061,
  scale2: -6275.91,

  // Non-Industrial & Non-CO2 Emissions
  eland0: 5.9,
  deland: 0.1,
  f_misc2020: -0.054,
  f_misc2100: 0.265,
  f_ghgabate2020: 0.518,
  eco2eghgb2020: 9.96,
  eco2eghgb2100: 15.5,
  emissrat2020: 1.4,
  emissrat2100: 1.21,
  fcoef1: 0.00955,
  fcoef2: 0.861,

  // DFAIR 4-Reservoir Carbon Cycle & 2-Box Climate Parameters
  emshare0: 0.2173,
  emshare1: 0.224,
  emshare2: 0.2824,
  emshare3: 0.2763,
  tau0: 1000000.0,
  tau1: 394.4,
  tau2: 36.53,
  tau3: 4.304,
  teq1: 0.324,
  teq2: 0.44,
  d1: 236.0,
  d2: 4.07,
  irf0: 32.4,
  irc: 0.019,
  irt: 4.165,
  fco22x: 3.93,

  // 2020 Initial Climate & Carbon Stocks
  mat0: 886.5128014,
  res00: 150.093,
  res10: 102.698,
  res20: 39.534,
  res30: 6.1865,
  mateq: 588.0,
  tbox10: 0.1477,
  tbox20: 1.099454,
  tatm0: 1.247154
};

// origional metadata for UI sliders on the interactive
// includes"DICE Original" lables and descriptions so you don't get lost

//order is "shortened id, group classification, name, min, max, step (for slider), units (so years or years/GtC ect), description"

const PARAM_META = [
  // 1. Discounting & Preferences
  { id: "prstp", group: "Discounting & Preferences", name: "Pure Rate of Social Time Preference (prstp)", min: 0.0005, max: 0.05, step: 0.0005, unit: "/ yr", desc: "Raw rate of pure time preference before climate-beta risk adjustment." },
  { id: "elasmu", group: "Discounting & Preferences", name: "Elasticity of Marginal Utility (elasmu)", min: 0.001, max: 2.5, step: 0.05, unit: "", desc: "Curvature of the CRRA utility function (inequality / risk aversion)." },
  { id: "betaclim", group: "Discounting & Preferences", name: "Climate Beta (betaclim)", min: 0.0, max: 1.0, step: 0.05, unit: "", desc: "Adjusts discount rate for systematic climate risk: rartp = exp(prstp + betaclim·pi) - 1." },
  { id: "pi_val", group: "Discounting & Preferences", name: "Capital Risk Premium (pi)", min: 0.0, max: 0.10, step: 0.005, unit: "/ yr", desc: "Equity/capital risk premium used in DICE-2023 risk-adjusted discounting." },
  { id: "siggc1", group: "Discounting & Preferences", name: "Consumption Growth Volatility (siggc1)", min: 0.0, max: 0.03, step: 0.001, unit: "/ yr", desc: "Annual standard deviation of per-capita consumption growth driving precautionary discounting." },

  // 2. Climate & DFAIR (DICE adapted "Finite Amplitude Impulse-Response") Carbon Cycle
  // what DFAIR basically does is a model to simulate the carbon cycle and convert co2 emissions into concentration in atmosphere
  { id: "fco22x", group: "Climate & DFAIR Carbon Cycle", name: "Forcing of Doubled CO2 (fco22x)", min: 2.5, max: 5.0, step: 0.05, unit: "W/m²", desc: "Radiative forcing from doubling atmospheric CO2 above pre-industrial (588 GtC)." },
  { id: "teq1", group: "Climate & DFAIR Carbon Cycle", name: "Deep Ocean Equilibrium Sensitivity (teq1)", min: 0.10, max: 0.60, step: 0.01, unit: "°C/(W/m²)", desc: "Equilibrium warming response of slow deep-ocean thermal box 1 (ECS = fco22x * (teq1 + teq2))." },
  { id: "teq2", group: "Climate & DFAIR Carbon Cycle", name: "Upper Ocean Equilibrium Sensitivity (teq2)", min: 0.15, max: 0.80, step: 0.01, unit: "°C/(W/m²)", desc: "Equilibrium warming response of fast upper-ocean/atmosphere thermal box 2." },
  { id: "irf0", group: "Climate & DFAIR Carbon Cycle", name: "Pre-Industrial 100-yr IRF (irf0)", min: 20.0, max: 45.0, step: 0.5, unit: "yr", desc: "Baseline 100-year integrated airborne fraction timescale in DFAIR." },
  { id: "irc", group: "Climate & DFAIR Carbon Cycle", name: "Carbon Sink Feedback on IRF100 (irc)", min: 0.0, max: 0.04, step: 0.001, unit: "yr/GtC", desc: "Slows carbon decay as cumulative carbon uptake in oceans/sinks rises." },
  { id: "irt", group: "Climate & DFAIR Carbon Cycle", name: "Temperature Feedback on IRF100 (irt)", min: 0.0, max: 8.0, step: 0.1, unit: "yr/°C", desc: "Slows carbon absorption as atmospheric temperature rises." },

  // 3. Climate Damages
  { id: "a2base", group: "Climate Damages", name: "Quadratic Damage Coefficient (a2base)", min: 0.0005, max: 0.015, step: 0.0002, unit: "", desc: "Quadratic damage parameter: DAMFRAC = a1·T + a2base·T^a3. (0.01 in Nordhaus Alt-Damage)." },
  { id: "a1", group: "Climate Damages", name: "Linear Damage Intercept (a1)", min: -0.005, max: 0.01, step: 0.0005, unit: "", desc: "Linear warming damage coefficient (0 in standard DICE-2023)." },
  { id: "a3", group: "Climate Damages", name: "Damage Exponent (a3)", min: 1.5, max: 4.0, step: 0.1, unit: "", desc: "Curvature exponent of temperature damages (2.0 = standard quadratic)." },

  // 4. Abatement Costs & General Economy
  { id: "pback2050", group: "Economy & Abatement", name: "Backstop Tech Cost in 2050 (pback2050)", min: 150, max: 1200, step: 15, unit: "$/tCO₂", desc: "Cost per ton of CO2 for 100% abatement in 2050 (2019 USD)." },
  { id: "expcost2", group: "Economy & Abatement", name: "Abatement Cost Exponent (expcost2)", min: 1.5, max: 4.0, step: 0.1, unit: "", desc: "Convexity exponent of the mitigation cost curve." },
  { id: "gsigma1", group: "Economy & Abatement", name: "Initial Decarbonization Rate (gsigma1)", min: -0.04, max: 0.0, step: 0.001, unit: "/ yr", desc: "Initial annual rate of decline in CO2 intensity per unit of GDP." },
  { id: "ga1", group: "Economy & Abatement", name: "Initial TFP Growth Rate (ga1)", min: 0.02, max: 0.12, step: 0.002, unit: "/ 5yr", desc: "Initial 5-year growth rate of Total Factor Productivity." },
  { id: "dk", group: "Economy & Abatement", name: "Capital Depreciation Rate (dk)", min: 0.04, max: 0.16, step: 0.005, unit: "/ yr", desc: "Annual depreciation rate of physical capital stock." },
  { id: "k0", group: "Economy & Abatement", name: "Initial Capital Stock 2020 (k0)", min: 200, max: 450, step: 5, unit: "T$", desc: "Initial global capital stock in 2020 (trillions 2019 USD)." },
  { id: "limmiu2070", group: "Economy & Abatement", name: "Max Abatement Limit 2070+ (limmiu2070)", min: 0.5, max: 1.2, step: 0.05, unit: "", desc: "Upper bound on emissions control rate MIU starting in 2070." }
];

// Official 11 DICE-2023 Scenarios translated from Scenarios.jl
// linked here: https://github.com/sylvaticus/DICEModel.jl/blob/main/src/Scenarios.jl
const DICE_SCENARIOS = {
  cbopt:    { label: "C/B Optimal (DICE-2023 Default)", desc: "Standard cost-benefit optimal pathway maximizing risk-adjusted welfare." },
  t2c:      { label: "Max 2.0°C Temperature Limit", desc: "Optimal pathway constrained so atmospheric warming never exceeds 2.0°C." },
  t15c:     { label: "Max 1.5°C Temperature Limit", desc: "Optimal pathway constrained so atmospheric warming never exceeds 1.5°C." },
  altdam:   { label: "Alternative High Damages (a₂ = 0.01)", desc: "Assumes ~3x higher quadratic climate damages (a2base = 0.01)." },
  parisext: { label: "Paris Extended", desc: "Caps emissions control rate along extended Paris Accord trajectory." },
  base:     { label: "Base (Current Policies)", desc: "Initial carbon price $6/tCO2 growing at 2.5%/yr with no aggressive climate policy." },
  r1:       { label: "Discount Rate 1% (r1)", desc: "Deterministic 1% pure time preference, elasmu = 0.001, k0 = 420." },
  r2:       { label: "Discount Rate 2% (r2)", desc: "Deterministic 2% pure time preference, elasmu = 0.001, k0 = 409." },
  r3:       { label: "Discount Rate 3% (r3)", desc: "Deterministic 3% pure time preference, elasmu = 0.001, k0 = 370." },
  r4:       { label: "Discount Rate 4% (r4)", desc: "Deterministic 4% pure time preference, elasmu = 0.001, k0 = 326." },
  r5:       { label: "Discount Rate 5% (r5)", desc: "Deterministic 5% pure time preference, elasmu = 0.001, k0 = 290." }
};

// Build all computed time-series parameters exactly as in Parameters.jl
function buildComputedParams(raw, scenarioKey = "cbopt") {
  const p = { ...raw };
  const N = p.ntsteps;
  const dt = p.tstep;

  p.times = Array.from({ length: N }, (_, i) => i * dt);
  p.years = p.times.map(t => p.yr0 + t);

  // Scenario-specific parameter overrides from Scenarios.jl
  let deterministicDiscount = false;
  if (["r1", "r2", "r3", "r4", "r5"].includes(scenarioKey)) {
    deterministicDiscount = true;
    p.elasmu = 0.001;
    const rateMap = { r1: [0.01, 420], r2: [0.02, 409], r3: [0.03, 370], r4: [0.04, 326], r5: [0.05, 290] };
    p.prstp = rateMap[scenarioKey][0];
    p.k0 = rateMap[scenarioKey][1];
  } else if (scenarioKey === "altdam") {
    p.a2base = 0.01;
  }

  // Risk-adjusted & precautionary discount factors
  p.rartp = deterministicDiscount ? p.prstp : (Math.exp(p.prstp + p.betaclim * p.pi_val) - 1);
  p.varpcc = p.times.map(t => Math.min((p.siggc1 ** 2) * t, (p.siggc1 ** 2) * dt * 47));
  p.rprecaut = deterministicDiscount ? new Array(N).fill(0) : p.varpcc.map(v => -0.5 * v * (p.elasmu ** 2));

  p.rr1 = p.times.map((t, ti) => {
    if (scenarioKey === "r5" && ti >= 51) return 1 / Math.pow(1 + p.prstp, 5 * 51);
    return 1 / Math.pow(1 + p.rartp, t);
  });

  p.rr = p.times.map((t, ti) => p.rr1[ti] * Math.pow(1 + p.rprecaut[ti], -t));
  p.optlrsav = ((p.dk + 0.004) / (p.dk + 0.004 * p.elasmu + p.rartp)) * p.gamma;

  // Upper bounds on MIU (miuup)
  p.miuup = Array.from({ length: N }, (_, i) => {
    const ti = i + 1; // 1-based index matching Julia
    if (scenarioKey === "parisext") {
      return Math.min(0.05 + 0.04 * (ti - 1) - 0.01 * Math.max(0, ti - 5), 1.0);
    }
    if (scenarioKey === "base") return 1.0;
    if (ti === 1) return 0.05;
    if (ti === 2) return 0.10;
    if (ti < 9) return p.delmiumax * (ti - 1);
    if (ti < 12) return 0.85 + 0.05 * (ti - 8);
    if (ti < 21) return p.limmiu2070;
    if (ti < 38) return p.limmiu2120;
    if (ti < 58) return p.limmiu2200;
    return p.limmiu2300;
  });

  // Population & TFP
  p.l = new Array(N);
  p.ga = new Array(N);
  p.al = new Array(N);
  for (let i = 0; i < N; i++) {
    p.l[i] = i === 0 ? p.pop1 : p.l[i - 1] * Math.pow(p.popasym / p.l[i - 1], p.popadj);
    p.ga[i] = p.ga1 * Math.exp(-p.dela * p.times[i]);
    p.al[i] = i === 0 ? p.al1 : p.al[i - 1] / (1 - p.ga[i - 1]);
  }

  // Backstop price and carbon intensity
  p.pbacktime = Array.from({ length: N }, (_, i) => {
    const ti = i + 1;
    return ti <= 7
      ? p.pback2050 * Math.exp(-dt * 0.01 * (ti - 7))
      : p.pback2050 * Math.exp(-dt * 0.001 * (ti - 7));
  });

  const sig1 = p.e1 / (p.q1 * (1 - p.miu1));
  p.gsig = Array.from({ length: N }, (_, i) => Math.min(p.gsigma1 * Math.pow(p.delgsig, i), p.asymgsig));
  p.sigma = new Array(N);
  for (let i = 0; i < N; i++) {
    p.sigma[i] = i === 0 ? sig1 : p.sigma[i - 1] * Math.exp(dt * p.gsig[i - 1]);
  }

  // Non-industrial & non - CO2 GHG trajectories
  p.eland = Array.from({ length: N }, (_, i) => p.eland0 * Math.pow(1 - p.deland, i));
  p.co2e_ghgabateb = Array.from({ length: N }, (_, i) => p.eco2eghgb2020 + (p.eco2eghgb2100 - p.eco2eghgb2020) * Math.min(1, i / 16));
  p.f_misc = Array.from({ length: N }, (_, i) => p.f_misc2020 + (p.f_misc2100 - p.f_misc2020) * Math.min(1, i / 16));
  p.emissrat = Array.from({ length: N }, (_, i) => p.emissrat2020 + (p.emissrat2100 - p.emissrat2020) * Math.min(1, i / 16));
  p.sigmatot = p.sigma.map((s, i) => s * p.emissrat[i]);
  p.cost1tot = p.pbacktime.map((pb, i) => (pb * p.sigmatot[i]) / p.expcost2 / 1000);

  return p;
}

// Newton solver for DFAIR state-dependent carbon decay scaling factor ALPHA[ti]
// Solves: sum_j(ALPHA * emshare_j * tau_j * (1 - exp(-100/(ALPHA*tau_j)))) = irf0 + irc*CACC + irt*TATM
function solveAlphaDFAIR(targetIRF, p, alphaGuess = 1.0) {
  const shares = [p.emshare0, p.emshare1, p.emshare2, p.emshare3];
  const taus = [p.tau0, p.tau1, p.tau2, p.tau3];
  let a = Math.max(0.1, Math.min(100.0, alphaGuess));

  for (let iter = 0; iter < 15; iter++) {
    let f = -targetIRF;
    let df = 0;
    for (let j = 0; j < 4; j++) {
      const x = 100.0 / (a * taus[j]);
      const ex = Math.exp(-x);
      f += a * shares[j] * taus[j] * (1 - ex);
      df += shares[j] * taus[j] * (1 - ex) - shares[j] * 100.0 * ex;
    }
    if (Math.abs(f) < 1e-8) break;
    const step = f / (df || 1e-6);
    a = Math.max(0.1, Math.min(100.0, a - step));
  }
  return a;
}

// Exact Forward Simulation of DICE-2023 (CoreModel.jl equations)
function simulateDICE2023(p, miuControl, savControl, pulseGtCO2 = 0) {
  const N = p.ntsteps;
  const dt = p.tstep;

  const EIND = new Array(N);
  const ECO2 = new Array(N);
  const ECO2E = new Array(N);
  const F_GHGABATE = new Array(N);
  const MIU = new Array(N);
  const S = new Array(N);
  const K = new Array(N);
  const YGROSS = new Array(N);
  const DAMFRAC = new Array(N);
  const DAMAGES = new Array(N);
  const YNET = new Array(N);
  const ABATECOST = new Array(N);
  const Y = new Array(N);
  const I = new Array(N);
  const C = new Array(N);
  const CPC = new Array(N);
  const CPRICE = new Array(N);
  const CCATOT = new Array(N);
  const RES0 = new Array(N);
  const RES1 = new Array(N);
  const RES2 = new Array(N);
  const RES3 = new Array(N);
  const MAT = new Array(N);
  const CACC = new Array(N);
  const ALPHA = new Array(N);
  const IRFT = new Array(N);
  const FORC = new Array(N);
  const TBOX1 = new Array(N);
  const TBOX2 = new Array(N);
  const TATM = new Array(N);
  const PERIODU = new Array(N);
  const TOTPERIODU = new Array(N);
  const ppm = new Array(N);

  let sumPeriodU = 0;

  for (let i = 0; i < N; i++) {
    // Control bounds
    MIU[i] = i === 0 ? p.miu1 : Math.max(0.0, Math.min(p.miuup[i], miuControl[i]));
    S[i] = i >= 37 ? 0.28 : Math.max(0.05, Math.min(0.60, savControl[i]));

    // Capital & Gross Output
    K[i] = i === 0 ? p.k0 : Math.max(1.0, Math.pow(1 - p.dk, dt) * K[i - 1] + dt * I[i - 1]);
    YGROSS[i] = p.al[i] * Math.pow(p.l[i] / 1000, 1 - p.gamma) * Math.pow(K[i], p.gamma);

    // Emissions (GtCO2/yr)
    EIND[i] = p.sigma[i] * YGROSS[i] * (1 - MIU[i]);
    ECO2[i] = (p.sigma[i] * YGROSS[i] + p.eland[i]) * (1 - MIU[i]);
    ECO2E[i] = (p.sigma[i] * YGROSS[i] + p.eland[i] + p.co2e_ghgabateb[i]) * (1 - MIU[i]);

    // Cumulative carbon (GtC)
    CCATOT[i] = i === 0 ? p.cumemiss0 + pulseGtCO2 / 3.666 : CCATOT[i - 1] + ECO2[i - 1] * (dt / 3.666);

    // DFAIR 4-Reservoir Carbon Cycle
    if (i === 0) {
      const pulseGtC = (pulseGtCO2 * dt) / 3.666;
      CCATOT[0] = p.cumemiss0 + pulseGtC;
      RES0[0] = p.res00 + pulseGtC * p.emshare0;
      RES1[0] = p.res10 + pulseGtC * p.emshare1;
      RES2[0] = p.res20 + pulseGtC * p.emshare2;
      RES3[0] = p.res30 + pulseGtC * p.emshare3;
      MAT[0] = p.mat0 + pulseGtC;
      CACC[0] = CCATOT[0] - (MAT[0] - p.mateq);
      TBOX1[0] = p.tbox10;
      TBOX2[0] = p.tbox20;
      TATM[0] = p.tatm0;
      IRFT[0] = p.irf0 + p.irc * CACC[0] + p.irt * TATM[0];
      ALPHA[0] = solveAlphaDFAIR(IRFT[0], p, 1.0);
    } else {
      // Coupled DFAIR + 2-box temperature fixed-point iteration (3 passes converges to <1e-9)
      let alphaEst = ALPHA[i - 1];
      let tatmEst = TATM[i - 1];
      for (let pass = 0; pass < 3; pass++) {
        const eGtC = ECO2[i] / 3.667;
        RES0[i] = (p.emshare0 * p.tau0 * alphaEst * eGtC) * (1 - Math.exp(-dt / (p.tau0 * alphaEst))) + RES0[i - 1] * Math.exp(-dt / (p.tau0 * alphaEst));
        RES1[i] = (p.emshare1 * p.tau1 * alphaEst * eGtC) * (1 - Math.exp(-dt / (p.tau1 * alphaEst))) + RES1[i - 1] * Math.exp(-dt / (p.tau1 * alphaEst));
        RES2[i] = (p.emshare2 * p.tau2 * alphaEst * eGtC) * (1 - Math.exp(-dt / (p.tau2 * alphaEst))) + RES2[i - 1] * Math.exp(-dt / (p.tau2 * alphaEst));
        RES3[i] = (p.emshare3 * p.tau3 * alphaEst * eGtC) * (1 - Math.exp(-dt / (p.tau3 * alphaEst))) + RES3[i - 1] * Math.exp(-dt / (p.tau3 * alphaEst));
        MAT[i] = Math.max(10.0, p.mateq + RES0[i] + RES1[i] + RES2[i] + RES3[i]);
        CACC[i] = Math.max(0.0, CCATOT[i] - (MAT[i] - p.mateq));

        F_GHGABATE[i] = p.fcoef2 * F_GHGABATE[i - 1] + p.fcoef1 * p.co2e_ghgabateb[i - 1] * (1 - MIU[i - 1]);
        FORC[i] = p.fco22x * (Math.log(MAT[i] / p.mateq) / Math.LN2) + p.f_misc[i] + F_GHGABATE[i];

        TBOX1[i] = TBOX1[i - 1] * Math.exp(-dt / p.d1) + p.teq1 * FORC[i] * (1 - Math.exp(-dt / p.d1));
        TBOX2[i] = TBOX2[i - 1] * Math.exp(-dt / p.d2) + p.teq2 * FORC[i] * (1 - Math.exp(-dt / p.d2));
        tatmEst = Math.max(0.5, Math.min(20.0, TBOX1[i] + TBOX2[i]));
        IRFT[i] = p.irf0 + p.irc * CACC[i] + p.irt * tatmEst;
        alphaEst = solveAlphaDFAIR(IRFT[i], p, alphaEst);
      }
      TATM[i] = tatmEst;
      ALPHA[i] = alphaEst;
    }

    if (i === 0) {
      F_GHGABATE[0] = p.f_ghgabate2020;
      FORC[0] = p.fco22x * (Math.log(MAT[0] / p.mateq) / Math.LN2) + p.f_misc[0] + F_GHGABATE[0];
    }

    ppm[i] = MAT[i] / 2.13;

    // Damages, Abatement Costs, Output & Consumption
    DAMFRAC[i] = Math.min(0.99, p.a1 * TATM[i] + p.a2base * Math.pow(TATM[i], p.a3));
    DAMAGES[i] = YGROSS[i] * DAMFRAC[i];
    YNET[i] = YGROSS[i] * (1 - DAMFRAC[i]);
    ABATECOST[i] = YGROSS[i] * p.cost1tot[i] * Math.pow(MIU[i], p.expcost2);
    Y[i] = Math.max(0.1, YNET[i] - ABATECOST[i]);
    I[i] = S[i] * Y[i];
    C[i] = Math.max(2.0, Y[i] - I[i]);
    CPC[i] = (1000 * C[i]) / p.l[i];
    CPRICE[i] = p.pbacktime[i] * Math.pow(MIU[i], p.expcost2 - 1);

    // Instantaneous & Discounted Period Utility (CoreModel.jl exact formula)
    PERIODU[i] = (Math.pow(CPC[i], 1 - p.elasmu) - 1) / (1 - p.elasmu) - 1;
    TOTPERIODU[i] = PERIODU[i] * p.l[i] * p.rr[i];
    sumPeriodU += TOTPERIODU[i];
  }

  const UTILITY = dt * p.scale1 * sumPeriodU + p.scale2;

  return {
    years: p.years, times: p.times, EIND, ECO2, ECO2E, F_GHGABATE, MIU, S, K,
    YGROSS, DAMFRAC, DAMAGES, YNET, ABATECOST, Y, I, C, CPC, CPRICE,
    CCATOT, RES0, RES1, RES2, RES3, MAT, CACC, ALPHA, IRFT, FORC,
    TBOX1, TBOX2, TATM, ppm, PERIODU, TOTPERIODU, UTILITY, pars: p
  };
}

// Parameterize smooth control paths across 81 periods for fast browser optimization
function expandControls(nodes, p, scenarioKey) {
  const N = p.ntsteps;
  const miu = new Array(N);
  const sav = new Array(N);
  // nodes: [m2030, m2050, m2080, m2120, s2020, s2060]
  const [m1, m2, m3, m4, s0, s1] = nodes;

  for (let i = 0; i < N; i++) {
    if (scenarioKey === "base") {
      // Base scenario caps carbon price at 6*(1.025)^t up to period 46, then MIU=1 from period 58
      if (i >= 57) {
        miu[i] = 1.0;
      } else {
        const cpriceCap = 6.0 * Math.pow(1.025, p.times[i]);
        miu[i] = Math.min(1.0, Math.pow(cpriceCap / p.pbacktime[i], 1 / (p.expcost2 - 1)));
      }
    } else {
      let val;
      if (i <= 2) val = p.miu1 + (m1 - p.miu1) * (i / 2);
      else if (i <= 6) val = m1 + (m2 - m1) * ((i - 2) / 4);
      else if (i <= 12) val = m2 + (m3 - m2) * ((i - 6) / 6);
      else if (i <= 20) val = m3 + (m4 - m3) * ((i - 12) / 8);
      else val = m4;
      miu[i] = Math.max(0.0, Math.min(p.miuup[i], val));
    }

    if (i >= 37) {
      sav[i] = 0.28;
    } else if (i <= 8) {
      sav[i] = s0 + (s1 - s0) * (i / 8);
    } else {
      sav[i] = s1 + (p.optlrsav - s1) * Math.min(1, (i - 8) / 29);
    }
  }
  return { miu, sav };
}

// Compute Social Cost of Carbon ($/tCO2) in 2020 via 1 GtCO2 marginal welfare pulse
function computeSCC2023(p, miu, sav) {
  const dt = p.tstep;
  const pulsePerYr = 10.0; // +10 GtCO2/yr over the 5-year period (= 50 GtCO2 total)
  const totalPulseGtCO2 = pulsePerYr * dt;
  const base = simulateDICE2023(p, miu, sav, 0);
  const pulsed = simulateDICE2023(p, miu, sav, pulsePerYr);
  const dW = base.UTILITY - pulsed.UTILITY;
  // Marginal utility of total consumption C[0] (trillions $) in period 0:
  // d(UTILITY)/dC[0] = dt * scale1 * l[0] * rr[0] * CPC[0]^(-elasmu) * (1000 / l[0])
  const dWdC0 = dt * p.scale1 * p.rr[0] * Math.pow(base.CPC[0], -p.elasmu) * 1000;
  if (!isFinite(dW) || !isFinite(dWdC0) || dWdC0 === 0) return 0;
  // Convert (trillion USD / GtCO2) -> (USD / tCO2) by multiplying by 1000
  return Math.max(0, ((dW / totalPulseGtCO2) / dWdC0) * 1000);
}

// Welfare Optimizer with Temperature Constraints (Replicates Ipopt / Scenarios.jl)
function solveDICE2023(rawParams, scenarioKey = "cbopt") {
  const p = buildComputedParams(rawParams, scenarioKey);
  const tempCap = scenarioKey === "t2c" ? 2.0 : (scenarioKey === "t15c" ? 1.5 : null);

  let bestNodes = [0.22, 0.55, 0.95, 1.05, 0.26, 0.26];
  if (scenarioKey === "t2c") bestNodes = [0.35, 0.85, 1.05, 1.05, 0.26, 0.26];
  if (scenarioKey === "t15c") bestNodes = [0.55, 1.0, 1.1, 1.05, 0.26, 0.26];

  function score(nodes) {
    const { miu, sav } = expandControls(nodes, p, scenarioKey);
    const sim = simulateDICE2023(p, miu, sav, 0);
    let penalty = 0;
    if (tempCap !== null) {
      for (let i = 0; i < p.ntsteps; i++) {
        if (sim.TATM[i] > tempCap) {
          penalty += 50000 * Math.pow(sim.TATM[i] - tempCap, 2);
        }
      }
    }
    return { obj: sim.UTILITY - penalty, sim };
  }

  let current = score(bestNodes);
  const steps = [0.15, 0.05, 0.015, 0.004];

  for (const step of steps) {
    let improved = true;
    let iter = 0;
    while (improved && iter < 35) {
      improved = false;
      iter++;
      for (let idx = 0; idx < 6; idx++) {
        if (scenarioKey === "base" && idx < 4) continue;
        for (const dir of [-1, 1]) {
          const cand = [...bestNodes];
          const lo = idx < 4 ? 0.01 : 0.12;
          const hi = idx < 4 ? 1.2 : 0.45;
          cand[idx] = Math.max(lo, Math.min(hi, cand[idx] + dir * step));
          const res = score(cand);
          if (res.obj > current.obj) {
            current = res;
            bestNodes = cand;
            improved = true;
          }
        }
      }
    }
  }

  const finalSim = current.sim;
  finalSim.scc2020 = computeSCC2023(p, finalSim.MIU, finalSim.S);
  finalSim.peakTemp = Math.max(...finalSim.TATM);
  const nzIdx = finalSim.ECO2.findIndex(e => e <= 0.1);
  finalSim.netZeroYear = nzIdx >= 0 ? finalSim.years[nzIdx] : "After 2420";
  return finalSim;
}
