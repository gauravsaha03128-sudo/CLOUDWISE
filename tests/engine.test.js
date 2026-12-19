const test = require("node:test");
const assert = require("node:assert");
const { instancesNeeded, estimate, validateWorkload } = require("../lib/engine");

test("instance formula: ceil(rps / (capacity x 0.7)), min 1", () => {
  assert.strictEqual(instancesNeeded(0, 100), 1);      // never below minimum
  assert.strictEqual(instancesNeeded(70, 100), 1);     // exactly 70 rps on one Small
  assert.strictEqual(instancesNeeded(71, 100), 2);     // just over -> 2
  assert.strictEqual(instancesNeeded(420, 400), 2);    // 420 / 280 = 1.5 -> 2
  assert.strictEqual(instancesNeeded(105, 150), 1);    // PaaS: 105/105 = 1
});

test("flat 120 rps workload gives hand-checked numbers", () => {
  const r = estimate({ users: 100, storageGb: 50, dataOutGb: 10, curve: Array(24).fill(120) });
  const [od, rs, paas, saas, onprem] = r.costs.options;
  // Large: ceil(120/280)=1 -> 16*24*30 = 11520 ; Medium: ceil(120/140)=1 -> 8*720 = 5760 ; Small: 2 -> 5760
  assert.strictEqual(od.compute, 5760);
  assert.strictEqual(rs.compute, 3456);
  assert.strictEqual(paas.compute, 8640);
  assert.strictEqual(saas.compute, 15000);
  assert.strictEqual(onprem.compute, 9666.67);
  assert.strictEqual(od.storage, 100);
  assert.strictEqual(od.transfer, 50);
});

test("flat traffic: zero waste, zero SLA breaches", () => {
  const r = estimate({ users: 10, storageGb: 0, dataOutGb: 0, curve: Array(24).fill(300) });
  assert.strictEqual(r.elasticity.wastePct, 0);
  assert.strictEqual(r.elasticity.breachCount, 0);
});

test("a jump in demand causes an SLA breach in that hour (1-hour scale-up delay)", () => {
  const curve = Array(24).fill(50); curve[10] = 500;
  const r = estimate({ users: 10, storageGb: 0, dataOutGb: 0, curve });
  assert.deepStrictEqual(r.elasticity.breachHours, [10]);
});

test("validation rejects bad input", () => {
  assert.ok(validateWorkload({ users: -1, curve: [1, 2] }).errors.length >= 2);
});

test("data on campus rules out SaaS and spiky traffic gives Hybrid", () => {
  const curve = Array(24).fill(20); curve[12] = 400;
  const r = estimate({ users: 500, storageGb: 10, dataOutGb: 5, curve, dataOnCampus: true, customApp: false });
  assert.notStrictEqual(r.recommendation.serviceModel, "SaaS");
  assert.strictEqual(r.recommendation.deploymentModel, "Hybrid");
});

test("mixed plan is never dearer than on-demand or reserved", () => {
  const r = estimate({ template: "college-erp", users: 800, storageGb: 100, dataOutGb: 50 });
  const m = r.costs.mixedPlan.compute;
  assert.ok(m <= r.costs.options[0].compute + 0.01 && m <= r.costs.options[1].compute + 0.01);
});
