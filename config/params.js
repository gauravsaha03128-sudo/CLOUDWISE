// ============================================================================
//  CLOUDWISE - ONE CONFIG FILE (system parameters + ABES Cloud rate card)
//  Change a value here and the whole app (UI, API, simulator) follows.
// ============================================================================

// ---- System parameters (problem statement, page 1) -------------------------
const SYSTEM = {
  targetUtilisation: 0.7, // 70% per instance
  minInstances: 1,        // at every hour
  scaleUpDelayHours: 1,   // a new instance serves traffic only from the next hour
  hoursPerMonth: 720,     // 30-day month x 24 h
  daysPerMonth: 30,
};

// ---- ABES Cloud rate card (fictional, all amounts in rupees) ---------------
const RATE_CARD = {
  iaasVm: [
    { id: "small",  name: "VM Small (2 vCPU, 4 GB)",   pricePerHour: 4,  capacity: 100 },
    { id: "medium", name: "VM Medium (4 vCPU, 8 GB)",  pricePerHour: 8,  capacity: 200 },
    { id: "large",  name: "VM Large (8 vCPU, 16 GB)",  pricePerHour: 16, capacity: 400 },
  ],
  reservedDiscount: 0.4,                      // 40% off, billed for all 720 hours
  paas: { name: "PaaS app instance", pricePerHour: 6, capacity: 150 },
  saas: { pricePerUserPerMonth: 150 },
  onPrem: {
    name: "On-premise server (= VM Large)",
    capex: 240000,        // one-time
    amortMonths: 36,      // spread over 36 months
    upkeepPerMonth: 3000, // power and upkeep
    capacity: 400,
  },
  storagePerGbMonth: 2,
  transferPerGbOut: 5,
};

// ---- Modelling choices (documented on the "How we decide" page) ------------
const ASSUMPTIONS = {
  // SaaS vendor hosts the data, so storage and transfer are inside the subscription
  saasIncludesStorageTransfer: true,
  // On-premise uses own disks and campus network: no per-GB cloud charges
  onPremChargesStorageTransfer: false,
  // At hour 0 the fleet is already warmed up (the day repeats every day)
  warmStartAtHour0: true,
  // Months on the break-even chart
  breakEvenHorizonMonths: 60,
};

module.exports = { SYSTEM, RATE_CARD, ASSUMPTIONS };
