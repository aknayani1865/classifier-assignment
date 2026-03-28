import { useState } from "react";
import { TestRun, ClassifyResponse } from "./types";

const PRESETS = {
  original: {
    runs: [
      { run: 1, branch: "main", commit: "a1b2", result: "fail", error: "TimeoutError: locator not visible" },
      { run: 2, branch: "main", commit: "a1b2", result: "pass", error: null },
      { run: 3, branch: "feat/login", commit: "c3d4", result: "fail", error: "TimeoutError: locator not visible" },
      { run: 4, branch: "feat/login", commit: "c3d4", result: "fail", error: "Net::ERR_CONNECTION_RESET" },
      { run: 5, branch: "main", commit: "a1b2", result: "pass", error: null }
    ]
  },
  allFail: {
    runs: [
      { run: 1, branch: "main", commit: "ff00", result: "fail", error: "AssertionError: expected 200, got 500" },
      { run: 2, branch: "main", commit: "ff00", result: "fail", error: "AssertionError: expected 200, got 500" },
      { run: 3, branch: "main", commit: "ff00", result: "fail", error: "AssertionError: expected 200, got 500" }
    ]
  },
  fewRuns: {
    runs: [
      { run: 1, branch: "main", commit: "aa11", result: "fail", error: "TimeoutError: locator not visible" },
      { run: 2, branch: "main", commit: "aa11", result: "pass", error: null }
    ]
  },
  uiChange: {
    runs: [
      { run: 1, branch: "feat/dark-mode", commit: "bb22", result: "fail", error: "Screenshot diff: pixel mismatch detected" },
      { run: 2, branch: "feat/dark-mode", commit: "bb22", result: "fail", error: "Visual snapshot mismatch on login page" },
      { run: 3, branch: "feat/dark-mode", commit: "bb22", result: "fail", error: "Screenshot diff: pixel mismatch detected" }
    ]
  }
};

const BADGE_CONFIG = {
  flaky: { color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', icon: '⚡', label: 'Flaky' },
  bug: { color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', icon: '🐛', label: 'Real Bug' },
  ui_change: { color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200', icon: '🎨', label: 'UI Change' },
  inconclusive: { color: 'text-slate-600', bg: 'bg-slate-50', border: 'border-slate-200', icon: '❓', label: 'Inconclusive' },
};

function App() {
  const [inputJSON, setInputJSON] = useState(JSON.stringify(PRESETS.original, null, 2));
  const [result, setResult] = useState<ClassifyResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewRuns, setPreviewRuns] = useState<TestRun[]>(PRESETS.original.runs as TestRun[]);

  const handleClassify = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = JSON.parse(inputJSON);
      if (payload.runs) setPreviewRuns(payload.runs);

      const response = await fetch("/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: inputJSON,
      });

      if (!response.ok) throw new Error("API call failed");
      const data = await response.json();
      setResult(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const loadPreset = (name: keyof typeof PRESETS) => {
    const preset = PRESETS[name];
    const json = JSON.stringify(preset, null, 2);
    setInputJSON(json);
    setPreviewRuns(preset.runs as TestRun[]);
    setResult(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-100">
      <header className="border-b border-slate-200 py-8 text-center bg-white/80 backdrop-blur-md sticky top-0 z-10 shadow-sm">
        <div className="container mx-auto px-4">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            <span className="text-indigo-600">TestDino</span>
          </h1>
          <p className="mt-2 text-slate-500 text-sm sm:text-base font-medium">
            Classifier Pro
          </p>
        </div>
      </header>

      <main className="container mx-auto p-4 sm:p-6 lg:p-8 max-w-6xl">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xl space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">Failure Analysis</h2>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest px-1">
                JSON Payload Input
              </label>
              <textarea
                value={inputJSON}
                onChange={(e) => setInputJSON(e.target.value)}
                spellCheck="false"
                className="w-full h-80 bg-slate-50 border border-slate-200 rounded-xl p-4 font-mono text-sm text-indigo-700 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-inner"
              />
              <button
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-50 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 group"
                onClick={handleClassify}
                disabled={loading}
              >
                {loading ? (
                  <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : "Analyze Failures"}
              </button>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <span className="text-xs text-slate-400 font-bold mr-1 uppercase">Presets:</span>
                {(Object.keys(PRESETS) as Array<keyof typeof PRESETS>).map((p) => (
                  <button
                    key={p}
                    className="px-3 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition-all"
                    onClick={() => loadPreset(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col h-full">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest px-1 mb-4">
                Classification Result
              </label>
              <div className="flex-grow bg-slate-50 border border-slate-200 rounded-xl p-6 relative overflow-hidden flex flex-col items-center justify-center min-h-[300px] lg:min-h-0 shadow-inner">
                {!result && !loading && !error && (
                  <div className="text-slate-400 text-center space-y-4 max-w-[200px]">
                    <div className="mx-auto w-12 h-12 rounded-full border border-dashed border-slate-300 flex items-center justify-center">
                      <span className="text-2xl opacity-50">?</span>
                    </div>
                    <p className="text-sm font-medium">Analyze to see classification results</p>
                  </div>
                )}

                {loading && (
                  <div className="flex flex-col items-center gap-4">
                    <div className="h-10 w-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                    <p className="text-xs text-slate-500 animate-pulse font-bold tracking-widest uppercase">Triaging...</p>
                  </div>
                )}

                {result && (
                  <div className="w-full h-full flex flex-col animate-in fade-in zoom-in-95 duration-300">
                    <div className="flex items-center justify-center mb-8">
                      <div className={`flex items-center gap-3 px-6 py-3 rounded-full border shadow-md ${BADGE_CONFIG[result.classification].bg} ${BADGE_CONFIG[result.classification].border} ${BADGE_CONFIG[result.classification].color}`}>
                        <strong className="text-xl tracking-tight">{BADGE_CONFIG[result.classification].label}</strong>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="space-y-2">
                        <div className="flex justify-between items-end">
                          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Confidence</span>
                          <span className={`text-sm font-bold ${result.confidence > 75 ? 'text-green-600' : result.confidence > 50 ? 'text-amber-600' : 'text-red-600'}`}>
                            {result.confidence}%
                          </span>
                        </div>
                        <div className="h-3 w-full bg-slate-200 rounded-full overflow-hidden border border-slate-100">
                          <div
                            className={`h-full rounded-full transition-all duration-1000 ease-out shadow-sm ${result.confidence > 75 ? 'bg-green-500' : result.confidence > 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                            style={{ width: `${result.confidence}%` }}
                          />
                        </div>
                      </div>

                      <div className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm">
                        <p className="text-sm leading-relaxed text-slate-600 font-medium italic">
                          "{result.rationale}"
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="bg-red-50 border border-red-100 p-4 rounded-xl text-red-600 text-sm font-bold">
                    Error: {error}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="space-y-4 pt-4">
            <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
              <span className="text-indigo-600">#</span> Current Dataset
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm font-medium">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="p-4 font-bold text-slate-500">Run</th>
                    <th className="p-4 font-bold text-slate-500">Branch</th>
                    <th className="p-4 font-bold text-slate-500">Commit</th>
                    <th className="p-4 font-bold text-slate-500">Result</th>
                    <th className="p-4 font-bold text-slate-500">Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRuns.map((r, i) => (
                    <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 font-bold text-slate-900">{r.run}</td>
                      <td className="p-4"><code className="text-xs bg-indigo-50 px-2 py-1 rounded-md text-indigo-700 border border-indigo-100">{r.branch}</code></td>
                      <td className="p-4"><code className="text-xs bg-emerald-50 px-2 py-1 rounded-md text-emerald-700 border border-emerald-100 tracking-wider font-bold">{r.commit}</code></td>
                      <td className="p-4">
                        <span className={`font-bold text-[10px] px-2 py-0.5 rounded uppercase ${r.result === 'fail' ? 'text-red-700 bg-red-50 border border-red-100' : 'text-green-700 bg-green-50 border border-green-100'}`}>
                          {r.result}
                        </span>
                      </td>
                      <td className="p-4 max-w-xs truncate overflow-hidden">
                        <code className="text-[11px] text-slate-400 italic font-medium">{r.error || '—'}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
