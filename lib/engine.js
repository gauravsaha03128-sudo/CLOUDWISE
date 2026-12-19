// ============================================================================
//  CloudWise engine: validation, instance maths, cost options, elasticity
//  simulation, mixed plan, break-even and the recommendation rules.
//  Pure functions only (no database, no network) so it is easy to test.
// ============================================================================
const { SYSTEM, RATE_CARD, ASSUMPTIONS } = require("../config/params");
const { TEMPLATES } = require("./templates");

const round2 = (n) => Math.round(n * 100) / 100;

/** instances needed in one hour = ceil(rps / (capacity x target utilisation)), never below minimum */
function instancesNeeded(rps, capacity) {
  const raw = Math.ceil(rps / (capacity * SYSTEM.targetUtilisation) - 1e-9);
  return Math.max(SYSTEM.minInstances, raw);
}

/** Validate and normalise the workload. Returns { errors, value } */
function validateWorkload(body) {
  const errors = [];
  const b = body && typeof body === "object" ? body : {};
  let curve = b.curve;
  if (!curve && b.template) {
    if (!TEMPLATES[b.template]) errors.push(`Unknown template "${b.template}".`);
    else curve = TEMPLATES[b.template].curve;
  }
  if (!Array.isArray(curve) || curve.length !== 24) errors.push("Traffic curve must contain exactly 24 hourly values (requests per second).");
  else if (curve.some((v) => typeof v !== "number" || !isFinite(v) || v < 0 || v > 1e6)) errors.push("Every traffic value must be a number between 0 and 1,000,000.");
  const num = (key, label, min, max) => {
    const v = Number(b[key]);
    if (b[key] === undefined || b[key] === "" || !isFinite(v) || v < min || v > max) { errors.push(`${label} must be a number between ${min} and ${max}.`); return 0; }
    return v;
  };
  const users = num("users", "Users", 1, 10000000);
  const storageGb = num("storageGb", "Storage (GB)", 0, 1e7);
  const dataOutGb = num("dataOutGb", "Data out (GB)", 0, 1e7);
  if (users && !Number.isInteger(users)) errors.push("Users must be a whole number.");
  const flag = (k) => b[k] === true || b[k] === "true" || b[k] === "yes";
  return {
    errors,
    value: {
      name: typeof b.name === "string" ? b.name.slice(0, 80) : "",
      users, storageGb, dataOutGb, curve: curve || [],
      needsOsControl: flag("needsOsControl"),
      dataOnCampus: flag("dataOnCampus"),
      customApp: b.customApp === undefined ? true : flag("customApp"),
      sharedWithOthers: flag("sharedWithOthers"),
    },
  };
}

const neededSeries = (curve, capacity) => curve.map((r) => instancesNeeded(r, capacity));
const sum = (a) => a.reduce((x, y) => x + y, 0);

/** Elastic (pay-per-hour) cost of a fleet whose size follows `needed` each hour */
function elasticMonthly(needed, pricePerHour) {
  return sum(needed) * pricePerHour * SYSTEM.daysPerMonth;
}

function storageTransfer(w) {
  return {
    storage: round2(w.storageGb * RATE_CARD.storagePerGbMonth),
    transfer: round2(w.dataOutGb * RATE_CARD.transferPerGbOut),
  };
}

function buildOptions(w) {
  const st = storageTransfer(w);
  const peak = Math.max(...w.curve);
  const options = [];

  // --- On-demand IaaS: cheapest VM size, scaling every hour -----------------
  const od = RATE_CARD.iaasVm.map((vm) => {
    const needed = neededSeries(w.curve, vm.capacity);
    return { vm, needed, compute: elasticMonthly(needed, vm.pricePerHour) };
  });
  const bestOd = od.reduce((a, b) => (b.compute < a.compute ? b : a));
  options.push({
    id: "iaas-ondemand", label: "IaaS on-demand", model: "IaaS", detail: `${bestOd.vm.name}, scales hourly`,
    compute: round2(bestOd.compute), ...st, instancesPeak: Math.max(...bestOd.needed), instancesAvg: round2(sum(bestOd.needed) / 24),
  });

  // --- Reserved IaaS: fixed fleet for the peak, billed for all 720 hours ----
  const rs = RATE_CARD.iaasVm.map((vm) => {
    const n = Math.max(...neededSeries(w.curve, vm.capacity));
    return { vm, n, compute: n * vm.pricePerHour * (1 - RATE_CARD.reservedDiscount) * SYSTEM.hoursPerMonth };
  });
  const bestRs = rs.reduce((a, b) => (b.compute < a.compute ? b : a));
  options.push({
    id: "iaas-reserved", label: "IaaS reserved", model: "IaaS", detail: `${bestRs.n} x ${bestRs.vm.name}, 40% off, 720 h`,
    compute: round2(bestRs.compute), ...st, instancesPeak: bestRs.n, instancesAvg: bestRs.n,
  });

  // --- PaaS: one instance at a time ------------------------------------------
  const paasNeeded = neededSeries(w.curve, RATE_CARD.paas.capacity);
  options.push({
    id: "paas", label: "PaaS", model: "PaaS", detail: `${RATE_CARD.paas.name}, scales one instance at a time`,
    compute: round2(elasticMonthly(paasNeeded, RATE_CARD.paas.pricePerHour)), ...st,
    instancesPeak: Math.max(...paasNeeded), instancesAvg: round2(sum(paasNeeded) / 24),
  });

  // --- SaaS: per-user subscription -------------------------------------------
  const saasSt = ASSUMPTIONS.saasIncludesStorageTransfer ? { storage: 0, transfer: 0 } : st;
  options.push({
    id: "saas", label: "SaaS", model: "SaaS", detail: `${w.users} users x ₹${RATE_CARD.saas.pricePerUserPerMonth}`,
    compute: round2(w.users * RATE_CARD.saas.pricePerUserPerMonth), ...saasSt, instancesPeak: null, instancesAvg: null,
  });

  // --- On-premise: servers bought up-front, amortised over 36 months ----------
  const servers = instancesNeeded(peak, RATE_CARD.onPrem.capacity);
  const opSt = ASSUMPTIONS.onPremChargesStorageTransfer ? st : { storage: 0, transfer: 0 };
  options.push({
    id: "onprem", label: "On-premise", model: "On-prem", detail: `${servers} x server, ₹2,40,000 over 36 months + ₹3,000/month upkeep`,
    compute: round2(servers * (RATE_CARD.onPrem.capex / RATE_CARD.onPrem.amortMonths + RATE_CARD.onPrem.upkeepPerMonth)),
    ...opSt, instancesPeak: servers, instancesAvg: servers,
  });

  options.forEach((o) => (o.total = round2(o.compute + o.storage + o.transfer)));
  const cheapest = options.reduce((a, b) => (b.total < a.total ? b : a));
  options.forEach((o) => (o.cheapest = o.id === cheapest.id));
  return { options, bestOd, bestRs, servers };
}

/** Elasticity simulation with the 1-hour scale-up delay */
function simulateElasticity(w, vm) {
  const needed = neededSeries(w.curve, vm.capacity);
  const peakN = Math.max(...needed);
  const hours = needed.map((n, h) => {
    // Instances ordered in hour h-1 only serve from hour h. Scaling DOWN is instant.
    const prev = h === 0 ? (ASSUMPTIONS.warmStartAtHour0 ? n : SYSTEM.minInstances) : needed[h - 1];
    const running = Math.min(n, Math.max(SYSTEM.minInstances, prev));
    const breach = running < n;
    const rps = w.curve[h];
    return {
      hour: h, rps, needed: n, running, fixed: peakN, breach,
      shortfall: n - running,
      overload: rps > running * vm.capacity, // beyond 100% of raw capacity: requests dropped/slow
      utilisationPct: round2((rps / (running * vm.capacity)) * 100),
    };
  });
  const elasticHours = sum(needed);
  const fixedHours = peakN * 24;
  const fixedCost = fixedHours * vm.pricePerHour * SYSTEM.daysPerMonth;
  const elasticCost = elasticHours * vm.pricePerHour * SYSTEM.daysPerMonth;
  return {
    vm: vm.name, peakInstances: peakN, hours,
    wastePct: round2(((fixedHours - elasticHours) / fixedHours) * 100),
    fixedMonthlyCost: round2(fixedCost), elasticMonthlyCost: round2(elasticCost),
    moneySavedMonthly: round2(fixedCost - elasticCost),
    breachHours: hours.filter((h) => h.breach).map((h) => h.hour),
    breachCount: hours.filter((h) => h.breach).length,
  };
}

/** Mixed plan: reserved for the base, on-demand for the peaks. Tries every size and every base count. */
function mixedPlan(w) {
  let best = null;
  for (const vm of RATE_CARD.iaasVm) {
    const needed = neededSeries(w.curve, vm.capacity);
    const peakN = Math.max(...needed);
    for (let r = 0; r <= peakN; r++) {
      const reserved = r * vm.pricePerHour * (1 - RATE_CARD.reservedDiscount) * SYSTEM.hoursPerMonth;
      const onDemandHours = sum(needed.map((n) => Math.max(0, n - r)));
      const onDemand = onDemandHours * vm.pricePerHour * SYSTEM.daysPerMonth;
      const total = reserved + onDemand;
      if (!best || total < best.compute - 1e-9) best = { vm: vm.name, reservedCount: r, peakInstances: peakN, reservedCost: round2(reserved), onDemandCost: round2(onDemand), compute: round2(total) };
    }
  }
  return best;
}

/** Cumulative cost per month: on-premise (capex up-front) vs best cloud option */
function breakEven(w, cloudMonthly, servers) {
  const st = ASSUMPTIONS.onPremChargesStorageTransfer ? storageTransfer(w) : { storage: 0, transfer: 0 };
  const opMonthly = servers * RATE_CARD.onPrem.upkeepPerMonth + st.storage + st.transfer;
  const capex = servers * RATE_CARD.onPrem.capex;
  const series = [];
  let crossover = null;
  for (let m = 0; m <= ASSUMPTIONS.breakEvenHorizonMonths; m++) {
    const cloud = round2(cloudMonthly * m);
    const onprem = round2(capex + opMonthly * m);
    series.push({ month: m, cloud, onprem });
    if (crossover === null && m > 0 && onprem < cloud) crossover = m;
  }
  return { series, crossoverMonth: crossover, capex, onPremMonthlyRunning: round2(opMonthly), cloudMonthly: round2(cloudMonthly) };
}

/** Recommendation rules. Every rule here is listed on the "How we decide" page (RULES below). */
const RULES = [
  { id: "S1", kind: "Service model", text: "Data must stay on campus -> SaaS is ruled out (a SaaS vendor hosts your data). Choose IaaS or PaaS." },
  { id: "S2", kind: "Service model", text: "OS-level control needed (custom kernel, drivers, agents, full config) -> IaaS." },
  { id: "S3", kind: "Service model", text: "No custom code (you want ready-made software) and data may leave campus -> SaaS." },
  { id: "S4", kind: "Service model", text: "Custom app, no OS control -> PaaS, unless the cheapest IaaS option costs less than 80% of PaaS, then IaaS." },
  { id: "D1", kind: "Deployment model", text: "Data must stay on campus and traffic is spiky (peak is 2x the average or more) -> Hybrid: keep data private, burst to public cloud." },
  { id: "D2", kind: "Deployment model", text: "Data must stay on campus and traffic is steady -> Private cloud." },
  { id: "D3", kind: "Deployment model", text: "Infrastructure is shared with other startups or institutions with common needs -> Community cloud." },
  { id: "D4", kind: "Deployment model", text: "Otherwise -> Public cloud (pay-as-you-go, elastic, no capex)." },
];

function recommend(w, calc) {
  const byId = Object.fromEntries(calc.options.map((o) => [o.id, o]));
  const cheapestIaas = Math.min(byId["iaas-ondemand"].total, byId["iaas-reserved"].total);
  const reasons = [];
  let service, rule;
  if (w.needsOsControl) { service = "IaaS"; rule = "S2"; reasons.push("You need OS-level control, which only IaaS gives (you manage the OS, runtime and app)."); if (w.dataOnCampus) reasons.push("Data on campus also rules out SaaS (rule S1)."); }
  else if (w.dataOnCampus) {
    // S1 applies, then choose between IaaS and PaaS using S4
    reasons.push("Data must stay on campus, so SaaS is ruled out because the vendor would hold your data (rule S1).");
    if (cheapestIaas < 0.8 * byId.paas.total) { service = "IaaS"; rule = "S4"; reasons.push(`IaaS (₹${cheapestIaas.toLocaleString("en-IN")}) is below 80% of PaaS (₹${byId.paas.total.toLocaleString("en-IN")}), so IaaS is better value.`); }
    else { service = "PaaS"; rule = "S4"; reasons.push("No OS control is needed, so PaaS saves you from managing servers."); }
  } else if (!w.customApp) { service = "SaaS"; rule = "S3"; reasons.push("You do not have custom code and data may leave campus, so ready-made SaaS is fastest and needs no operations."); }
  else if (cheapestIaas < 0.8 * byId.paas.total) { service = "IaaS"; rule = "S4"; reasons.push(`Cheapest IaaS (₹${cheapestIaas.toLocaleString("en-IN")}/month) is below 80% of PaaS (₹${byId.paas.total.toLocaleString("en-IN")}/month).`); }
  else { service = "PaaS"; rule = "S4"; reasons.push("You have custom code and no need for OS control, so PaaS removes server management at a similar price."); }

  const peak = Math.max(...w.curve);
  const avg = sum(w.curve) / 24;
  const spiky = avg > 0 ? peak / avg >= 2 : false;
  let deployment, drule;
  if (w.dataOnCampus && spiky) { deployment = "Hybrid"; drule = "D1"; reasons.push(`Data stays on campus but traffic is spiky (peak ${round2(peak)} vs average ${round2(avg)} req/s), so keep data private and burst to public cloud.`); }
  else if (w.dataOnCampus) { deployment = "Private"; drule = "D2"; reasons.push("Data stays on campus and traffic is steady, so a private cloud fits."); }
  else if (w.sharedWithOthers) { deployment = "Community"; drule = "D3"; reasons.push("The platform is shared with other startups or institutions with common needs, so a community cloud fits."); }
  else { deployment = "Public"; drule = "D4"; reasons.push("No data-residency limit and no sharing partners, so public cloud gives pay-as-you-go elasticity with no capex."); }
  return { serviceModel: service, deploymentModel: deployment, rulesApplied: [rule, drule], reasons };
}

/** Full estimate used by POST /api/estimate */
function estimate(input) {
  const { errors, value: w } = validateWorkload(input);
  if (errors.length) return { errors };
  const calc = buildOptions(w);
  const cloudOptions = calc.options.filter((o) => o.id !== "onprem");
  const bestCloud = cloudOptions.reduce((a, b) => (b.total < a.total ? b : a));
  const mixed = mixedPlan(w);
  const mixedTotal = round2(mixed.compute + storageTransfer(w).storage + storageTransfer(w).transfer);
  const cheapestId = calc.options.find((o) => o.cheapest).id;
  const elasticity = simulateElasticity(w, calc.bestOd.vm);
  const be = breakEven(w, bestCloud.total, calc.servers);
  return {
    input: w,
    parameters: { ...SYSTEM, ...{ rateCardCurrency: "INR" } },
    recommendation: recommend(w, calc),
    costs: {
      currency: "INR", options: calc.options, cheapestOptionId: cheapestId,
      mixedPlan: { ...mixed, ...storageTransfer(w), total: mixedTotal, savingVsOnDemand: round2(calc.options[0].total - mixedTotal) },
    },
    elasticity,
    breakEven: be,
  };
}

module.exports = { instancesNeeded, validateWorkload, estimate, RULES, simulateElasticity, mixedPlan };
