export type RunResult = "pass" | "fail";
export type Classification = "flaky" | "bug" | "ui_change" | "inconclusive";

export interface TestRun {
  run: number;
  branch: string;
  commit: string;
  result: RunResult;
  error?: string | null;
}

export interface ClassifyResponse {
  classification: Classification;
  confidence: number;
  rationale: string;
}
