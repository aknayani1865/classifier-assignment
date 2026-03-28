/*
 classifier.ts — Pure rule-based classification logic (no ML libraries)
 
 Classification logic (each rule explainable in one sentence):
 
 1. FLAKY      – Same commit produces both pass and fail results → non-deterministic test.
 2. BUG        – Every run on a commit fails with similar errors → real regression.
 3. UI_CHANGE  – Failures contain visual/screenshot keywords → render change.
 4. INCONCLUSIVE – Fewer than 3 runs, or signals strongly contradict each other.
 
 Confidence formula:
  Base 75 + corroborating runs (+5 each, max +15) − mixed error penalty (−20 each)
   − low run penalty (−30 if < 3 runs). Clamped: 0–100.
 */

import {
  TestRun,
  ClassifyResponse,
  Classification,
  ErrorCategory,
} from "./types";

const UI_KEYWORDS = ["screenshot", "visual", "pixel", "diff", "snapshot", "ui", "render", "layout", "image", "viewport", "style"];
const NETWORK_KEYWORDS = ["connection", "net::", "econnrefused", "econnreset", "err_connection", "socket", "etimedout", "network"];
const TIMEOUT_KEYWORDS = ["timeout", "locator not visible", "element not found", "waitfor", "exceeded", "timed out", "time out"];

function normalise(str: string | null | undefined): string {
  return (str ?? "").toLowerCase();
}

function getErrorCategory(error: string | null | undefined): ErrorCategory {
  const e = normalise(error);
  if (!e) return null;
  if (UI_KEYWORDS.some((k) => e.includes(k))) return "ui";
  if (NETWORK_KEYWORDS.some((k) => e.includes(k))) return "network";
  if (TIMEOUT_KEYWORDS.some((k) => e.includes(k))) return "timeout";
  return "other";
}

export function classify(runs: TestRun[]): ClassifyResponse {
  if (!runs || runs.length === 0) {
    return {
      classification: "inconclusive",
      confidence: 10,
      rationale: "No run data provided.",
    };
  }

  const totalRuns = runs.length;

  const byCommit = new Map<string, TestRun[]>();
  for (const run of runs) {
    const key = run.commit || "unknown";
    if (!byCommit.has(key)) byCommit.set(key, []);
    byCommit.get(key)!.push(run);
  }

  let flakySignal = 0;
  let bugSignal = 0;
  let uiSignal = 0;
  let mixedErrorPenalty = 0;

  for (const commitRuns of byCommit.values()) {
    const hasFail = commitRuns.some((r) => normalise(r.result) === "fail");
    const hasPass = commitRuns.some((r) => normalise(r.result) === "pass");

    if (hasFail && hasPass) flakySignal++;
    if (hasFail && !hasPass) bugSignal++;

    const errorCats = new Set<ErrorCategory>(
      commitRuns
        .filter((r) => normalise(r.result) === "fail")
        .map((r) => getErrorCategory(r.error))
        .filter((c): c is NonNullable<ErrorCategory> => c !== null),
    );
    if (errorCats.size >= 2) {
      mixedErrorPenalty += (errorCats.size - 1);
    }

    if (commitRuns.some((r) => getErrorCategory(r.error) === "ui")) uiSignal++;
  }

  let classification: Classification;
  let baseConfidence = 75;
  let rationale: string;

  if (uiSignal > 0 && bugSignal > 0 && flakySignal === 0) {
    classification = "ui_change";
    baseConfidence += bugSignal * 8;
    rationale = `Consistent failures with visual/screenshot errors detected across ${bugSignal} commit(s). Likely an intentional or accidental UI render change.`;
  } else if (flakySignal > 0 && bugSignal === 0) {
    classification = "flaky";
    baseConfidence += flakySignal * 8;
    rationale = `Same commit(s) produced both pass and fail results (${flakySignal} commit(s) affected), indicating non-deterministic test behaviour.`;
  } else if (bugSignal > 0 && flakySignal === 0) {
    classification = "bug";
    baseConfidence += bugSignal * 8;
    rationale = `All runs on ${bugSignal} commit(s) failed consistently, pointing to a real code regression without any flakiness.`;
  } else if (flakySignal > 0 && bugSignal > 0) {
    classification = "flaky";
    baseConfidence -= 10;
    rationale = `Mixed signals: some commits show non-deterministic (flaky) behaviour while others show consistent failures. Flaky classification takes precedence until the environment is stabilised.`;
  } else {
    classification = "inconclusive";
    baseConfidence = 40;
    rationale = "Insufficient failure data to determine a classification.";
  }

  const corroborating = classification === "bug" ? bugSignal : flakySignal;
  baseConfidence += Math.min(corroborating * 5, 15);

  if (mixedErrorPenalty > 0) {
    baseConfidence -= mixedErrorPenalty * 20;
    rationale += "Multiple different error types detected on the same commit — confidence reduced due to environment instability.";
  }

  if (totalRuns < 3) {
    baseConfidence -= 30;
    if (classification !== "inconclusive") {
      classification = "inconclusive";
      rationale += "Fewer than 3 runs — insufficient data for a reliable classification.";
    }
  }

  const confidence = Math.min(100, Math.max(0, Math.round(baseConfidence)));

  return { classification, confidence, rationale };
}

/* Core Logic Rationale:-
 1. Commit-centric grouping is the foundation because the commit hash is the
    only stable identity that ties a test result to specific code — it allows
    the classifier to distinguish between code regressions and environmental noise.
 
 2. Flakiness is prioritized as the default assumption because in CI environments,
    non-determinism is far more common than genuine regressions, and misclassifying
    a flaky test as a bug carries a higher operational cost.
 
 3. Mixed error types trigger a cumulative confidence penalty because they
    signal an unreliable or shifting environment rather than a specific code
    flaw, requiring human review for safety.
 
 4. The < 3 run threshold forces an inconclusive label to prevent overfitting
    on insufficient data, ensuring the tool remains trustworthy by being
    transparent about its statistical limitations.
 */