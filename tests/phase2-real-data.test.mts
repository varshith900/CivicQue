import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { computeAccountabilityMetrics } from "@/lib/analytics";
import { filterResidentIssues, filterWorkerTasks } from "@/lib/auth/identity";

describe("Phase 2: Real Firestore data & zero dummy fallbacks", () => {
  it("CivicContext does not import or reference INITIAL_ISSUES or MOCK_WORKERS", () => {
    const contextSrc = fs.readFileSync(
      path.join(process.cwd(), "src/context/CivicContext.tsx"),
      "utf8"
    );
    assert.equal(contextSrc.includes("INITIAL_ISSUES"), false);
    assert.equal(contextSrc.includes("MOCK_WORKERS"), false);
    assert.equal(contextSrc.includes("mockIssues"), false);
  });

  it("types/civic.ts does not export hardcoded WARDS", () => {
    const typesSrc = fs.readFileSync(
      path.join(process.cwd(), "src/types/civic.ts"),
      "utf8"
    );
    assert.equal(/\bexport const WARDS\b/.test(typesSrc), false);
  });

  it("returns zeroed analytics and empty filtered lists when Firestore has 0 issues", () => {
    const metrics = computeAccountabilityMetrics([]);
    assert.equal(metrics.totalReported, 0);
    assert.equal(metrics.totalVerified, 0);
    assert.equal(metrics.wardDistribution.length, 0);
    assert.equal(filterResidentIssues([], "resident-1").length, 0);
    assert.equal(filterWorkerTasks([], "worker-1").length, 0);
  });
});
