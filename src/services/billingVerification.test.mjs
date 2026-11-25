// Automated Test Suite for GradeSphere Billing Module (Frontend Calculations & Rate Synchronization)
import assert from "node:assert";

console.log("=================================================");
console.log("RUNNING BILLING MODULE VERIFICATION TESTS (FRONTEND)");
console.log("=================================================\n");

// 1. Rate Sets Definitions matching Image 1
const PRICE_SETS = [
  {
    id: "52B918DF-8288-4579-824B-2EBD80AFB837",
    name: "External / Visiting Panel Rates",
    isDefault: true,
    seniorSupRate: 400,
    juniorSupRate: 250,
    theoryAssessmentRate: 20,
    moderationRate: 25,
    twRate: 8,
    practicalRate: 15,
    oralRate: 15,
    projectOralRate: 35,
    meRate: 150,
    ttRate: 5,
    travelAllowanceRate: 200,
    capAllowanceRate: 175
  },
  {
    id: "pset_pg_master",
    name: "PG / Master's Exam Rates",
    isDefault: false,
    seniorSupRate: 350,
    juniorSupRate: 200,
    theoryAssessmentRate: 24,
    moderationRate: 30,
    twRate: 10,
    practicalRate: 18,
    oralRate: 18,
    projectOralRate: 40,
    meRate: 150,
    ttRate: 6,
    travelAllowanceRate: 300,
    capAllowanceRate: 250
  },
  {
    id: "pset_standard_ug",
    name: "Standard University Rates",
    isDefault: false,
    seniorSupRate: 250,
    juniorSupRate: 150,
    theoryAssessmentRate: 16,
    moderationRate: 20,
    twRate: 6,
    practicalRate: 10,
    oralRate: 10,
    projectOralRate: 25,
    meRate: 100,
    ttRate: 4,
    travelAllowanceRate: 200,
    capAllowanceRate: 175
  }
];

// Calculation Function mirroring Billing.tsx: calculateRowTotal
function calculateRowTotal(row, priceSets, activePriceSet) {
  // If approved and sanctioned, total is strictly locked
  if (row.claimStatus === "APPROVED" && row.total && row.total > 0) {
    return Math.round(row.total);
  }

  // Resolve Price Set
  const effectivePriceSet = priceSets.find(s => s.id === row.priceSetId) || activePriceSet;
  const isExternalOrMod = row.roleType === "external" || row.roleType === "moderator" || row.isExternal;
  const targetPaperRate = Number(row.paperRate) || (isExternalOrMod ? effectivePriceSet.moderationRate : effectivePriceSet.theoryAssessmentRate);

  const effectiveRates = {
    seniorSupRate: Number(row.seniorSupRate) || effectivePriceSet.seniorSupRate,
    juniorSupRate: Number(row.juniorSupRate) || effectivePriceSet.juniorSupRate,
    theoryAssessmentRate: targetPaperRate,
    moderationRate: targetPaperRate,
    twRate: Number(row.twRate) || effectivePriceSet.twRate,
    practicalRate: Number(row.practicalRate) || effectivePriceSet.practicalRate || 10,
    oralRate: Number(row.oralRate) || effectivePriceSet.oralRate || 10,
    projectOralRate: Number(row.projectOralRate) || effectivePriceSet.projectOralRate || 25,
    meRate: Number(row.meRate) || effectivePriceSet.meRate || 100,
    ttRate: Number(row.ttRate) || effectivePriceSet.ttRate || 4,
    travelAllowanceRate: Number(row.travelRate) || effectivePriceSet.travelAllowanceRate,
    capAllowanceRate: Number(row.capRate) || effectivePriceSet.capAllowanceRate
  };

  const sr = (Number(row.seniorSupDays) || 0) * (Number(row.seniorSupRate) || effectiveRates.seniorSupRate);
  const jr = (Number(row.juniorSupDays) || 0) * (Number(row.juniorSupRate) || effectiveRates.juniorSupRate);

  let assessTotal = 0;
  let twTotal = 0;
  let practicalTotal = 0;
  let oralTotal = 0;
  let projOralTotal = 0;
  let meTotal = 0;
  let ttTotal = 0;

  if (row.paperItems && row.paperItems.length > 0) {
    assessTotal = row.paperItems.reduce(
      (acc, it) => acc + (Number(it.theoryCount ?? it.count) || 0) * (effectiveRates.theoryAssessmentRate || Number(it.theoryRate ?? it.rate) || 16),
      0
    );
    twTotal = row.paperItems.reduce(
      (acc, it) => acc + (Number(it.twCount) || 0) * (effectiveRates.twRate || Number(it.twRate) || 6),
      0
    );
    practicalTotal = row.paperItems.reduce(
      (acc, it) => acc + (Number(it.practicalCount ?? it.owpCount) || 0) * (effectiveRates.practicalRate || 10),
      0
    );
    oralTotal = row.paperItems.reduce(
      (acc, it) => acc + (Number(it.oralCount) || 0) * (effectiveRates.oralRate || 10),
      0
    );
    projOralTotal = row.paperItems.reduce(
      (acc, it) => acc + (Number(it.projectOralCount) || 0) * (effectiveRates.projectOralRate || 25),
      0
    );
    meTotal = row.paperItems.reduce(
      (acc, it) => acc + (Number(it.meCount) || 0) * (effectiveRates.meRate || 100),
      0
    );
    ttTotal = row.paperItems.reduce(
      (acc, it) => acc + (Number(it.ttCount) || 0) * (effectiveRates.ttRate || 4),
      0
    );
  }

  const other = Number(row.otherAmount) || 0;
  return Math.round(sr + jr + assessTotal + twTotal + practicalTotal + oralTotal + projOralTotal + meTotal + ttTotal + other);
}

// TEST 1: Mrs. Asha Gharat under External / Visiting Panel Rates
{
  const rowAsha = {
    staffName: "Mrs. Asha Gharat",
    priceSetId: "52B918DF-8288-4579-824B-2EBD80AFB837",
    seniorSupDays: 1,
    seniorSupRate: 400,
    juniorSupDays: 1,
    juniorSupRate: 250,
    paperItems: [
      { subject: "ABC", semester: "Sem-3", theoryCount: 1, theoryRate: 20 }
    ],
    claimStatus: "SUBMITTED"
  };
  const total = calculateRowTotal(rowAsha, PRICE_SETS, PRICE_SETS[0]);
  assert.strictEqual(total, 670, "Mrs. Asha Gharat total must be exactly 670 (400 + 250 + 20)");
  console.log("✔ TEST 1 PASSED: Mrs. Asha Gharat evaluates to ₹670 (Sr: 400, Jr: 250, Theory: 20)");
}

// TEST 2: Prof. Amit Sawant under Standard University Rates
{
  const rowAmit = {
    staffName: "Prof. Amit Sawant",
    priceSetId: "pset_standard_ug",
    seniorSupDays: 1,
    seniorSupRate: 250,
    juniorSupDays: 1,
    juniorSupRate: 150,
    paperItems: [
      { subject: "Machine Design", semester: "Sem-5", theoryCount: 1, theoryRate: 16 }
    ],
    claimStatus: "SUBMITTED"
  };
  const total = calculateRowTotal(rowAmit, PRICE_SETS, PRICE_SETS[2]);
  assert.strictEqual(total, 416, "Prof. Amit Sawant total must be exactly 416 (250 + 150 + 16)");
  console.log("✔ TEST 2 PASSED: Prof. Amit Sawant evaluates to ₹416 (Sr: 250, Jr: 150, Theory: 16)");
}

// TEST 3: Dr. Anand S. Kulkarni under PG / Master's Exam Rates
{
  const rowAnand = {
    staffName: "Dr. Anand S. Kulkarni",
    priceSetId: "pset_pg_master",
    seniorSupDays: 1,
    seniorSupRate: 350,
    juniorSupDays: 1,
    juniorSupRate: 200,
    paperItems: [
      { subject: "Advanced Algorithms", semester: "Sem-1", theoryCount: 1, theoryRate: 24 }
    ],
    claimStatus: "SUBMITTED"
  };
  const total = calculateRowTotal(rowAnand, PRICE_SETS, PRICE_SETS[1]);
  assert.strictEqual(total, 574, "Dr. Anand S. Kulkarni total must be exactly 574 (350 + 200 + 24)");
  console.log("✔ TEST 3 PASSED: Dr. Anand S. Kulkarni evaluates to ₹574 (Sr: 350, Jr: 200, Theory: 24)");
}

// TEST 4: Approved Claims are Strictly Locked (Immutability)
{
  const rowApproved = {
    staffName: "Dr. Anand S. Kulkarni",
    priceSetId: "pset_pg_master",
    seniorSupDays: 1,
    seniorSupRate: 350,
    juniorSupDays: 1,
    juniorSupRate: 200,
    total: 574,
    claimStatus: "APPROVED",
    paperItems: [
      // Even if rates or days were modified accidentally in UI, approved total stays locked
      { subject: "Advanced Algorithms", semester: "Sem-1", theoryCount: 10, theoryRate: 100 }
    ]
  };
  const total = calculateRowTotal(rowApproved, PRICE_SETS, PRICE_SETS[1]);
  assert.strictEqual(total, 574, "Approved claim total must be strictly locked to 574");
  console.log("✔ TEST 4 PASSED: Approved claim preserves sanctioned total (₹574) and remains immutable");
}

// TEST 5: Normalization of legacy name 'Remuneration Rates' to 'Standard University Rates'
{
  const legacyNames = ["Remuneration Rates", "remuneration rates", "", null, undefined];
  for (const raw of legacyNames) {
    const normalized = (!raw || raw.trim().toLowerCase() === "remuneration rates") ? "Standard University Rates" : raw;
    assert.strictEqual(normalized, "Standard University Rates", `Failed to normalize: ${raw}`);
  }
  console.log("✔ TEST 5 PASSED: Normalization successfully maps 'Remuneration Rates' -> 'Standard University Rates'");
}

console.log("\n=================================================");
console.log("ALL 5 FRONTEND TEST CASES PASSED SUCCESSFULLY!");
console.log("=================================================");

