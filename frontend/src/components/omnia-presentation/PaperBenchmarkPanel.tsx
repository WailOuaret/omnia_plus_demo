import {
  DEMO_EXPORT_SLICE,
  formatF1,
  formatInt,
  formatPct,
  PAPER_BASELINE_F1,
  PAPER_HEADLINE,
  PAPER_OMNIA_RAG_F1,
  PAPER_TABLE_I,
  PAPER_TABLE_II,
  PAPER_TABLE_III,
  paperKeyFromDatasetId,
  type PaperDatasetKey,
} from "../../lib/paperBenchmarkStats";
import type { PresentationDatasetId } from "../../lib/omniaPresentationData";
import { CollapsibleDetails } from "./CollapsibleDetails";

type PanelMode = "intro" | "generation" | "structural" | "semantic";

const PUBLIC_KEYS: PaperDatasetKey[] = ["codexM", "fb15k237", "wn18rr"];

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-100 py-1.5 last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-800">{value}</span>
    </div>
  );
}

export function PaperBenchmarkPanel({
  mode,
  datasetId,
  defaultOpen = false,
}: {
  mode: PanelMode;
  datasetId?: PresentationDatasetId;
  defaultOpen?: boolean;
}) {
  const key = datasetId ? paperKeyFromDatasetId(datasetId) : null;

  if (mode === "intro") {
    return (
      <CollapsibleDetails label="Paper benchmarks (arXiv:2603.11820)" defaultOpen={defaultOpen}>
        <p className="mb-3 text-xs text-slate-500">
          Full-dataset evaluation in the paper (20% random holdout, 500 candidates for LLM validation, Mistral-7B + RAG).
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[320px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-1 pr-2 font-medium">Dataset</th>
                <th className="py-1 pr-2 font-medium">OMNIA RAG F1</th>
                <th className="py-1 font-medium">Best baseline F1</th>
              </tr>
            </thead>
            <tbody>
              {PUBLIC_KEYS.map((id) => (
                <tr key={id} className="border-b border-slate-100">
                  <td className="py-1.5 pr-2 font-medium text-slate-800">
                    {id === "codexM" ? "CoDEx-M" : id === "fb15k237" ? "FB15K-237" : "WN18RR"}
                  </td>
                  <td className="py-1.5 pr-2 text-emerald-700">{formatF1(PAPER_OMNIA_RAG_F1[id])}</td>
                  <td className="py-1.5 text-slate-600">
                    {PAPER_BASELINE_F1[id].name} {formatF1(PAPER_BASELINE_F1[id].f1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Gains up to {PAPER_HEADLINE.maxF1GainPctPoints} pp vs strongest KGE baseline (CoDEx-M). This demo uses a{" "}
          <strong>100-node guided slice</strong> from pre-exported JSON — not the full paper run.
        </p>
      </CollapsibleDetails>
    );
  }

  if (!key || key === "socioEconomic") return null;

  const tableI = PAPER_TABLE_I[key];
  const tableII = key === "codexM" || key === "fb15k237" ? PAPER_TABLE_II[key] : null;
  const demoSlice = DEMO_EXPORT_SLICE[key];

  if (mode === "generation") {
    return (
      <CollapsibleDetails label="Paper vs this demo slice (Tables I–II)" defaultOpen={defaultOpen}>
        <div className="space-y-3 text-xs">
          <div>
            <p className="mb-1 font-semibold text-slate-700">Table I — full benchmark</p>
            <StatRow label="Entities" value={formatInt(tableI.entities)} />
            <StatRow label="Relations" value={formatInt(tableI.relations)} />
            <StatRow label="Triples" value={formatInt(tableI.triples)} />
          </div>
          {tableII ? (
            <div>
              <p className="mb-1 font-semibold text-slate-700">Table II — paper candidate generation</p>
              <StatRow label="Candidates generated" value={formatInt(tableII.candidatesGenerated)} />
              <StatRow label="Missing-triple recall (OMNIA)" value={formatPct(tableII.omniaMissingRecallPct)} />
              <StatRow label="Missing-triple recall (exhaustive)" value={formatPct(tableII.exhaustiveMissingRecallPct)} />
              <p className="mt-2 text-slate-500">{tableII.omniaRuntimeNote}</p>
            </div>
          ) : (
            <p className="text-slate-500">
              WN18RR: paper reports up to 98.3% missing-triple recall on full CoDEx-S at scale; this demo slice may
              show few candidates when the graph is sparse.
            </p>
          )}
          <div>
            <p className="mb-1 font-semibold text-slate-700">This JSON export (600-triple cap)</p>
            <StatRow label="Export runtime" value={`${demoSlice.runtimeSec.toFixed(1)} s`} />
            <StatRow label="Guided graph" value={`${demoSlice.guidedNodes} nodes / ${demoSlice.guidedEdges} edges`} />
            <StatRow label="Candidates in slice" value={formatInt(demoSlice.guidedCandidates)} />
            <StatRow label="Known triples in pipeline" value={formatInt(demoSlice.knownTriplesInPipeline)} />
          </div>
        </div>
      </CollapsibleDetails>
    );
  }

  if (mode === "structural" && (key === "codexM" || key === "fb15k237")) {
    const t3 = PAPER_TABLE_III[key];
    return (
      <CollapsibleDetails label="Paper structural filtering (Table III)" defaultOpen={defaultOpen}>
        <div className="space-y-1 text-xs">
          <StatRow label="Candidate reduction (TransE)" value={formatPct(t3.reductionPct)} />
          <StatRow label="True missing before filter" value={formatInt(t3.trueBeforeFilter)} />
          <StatRow label="True missing after filter" value={formatInt(t3.trueAfterFilter)} />
          <p className="mt-2 text-slate-500">
            Paper uses TransE distances to prune before LLM validation. Numbers above are from the full benchmark;
            this screen shows scores for the selected candidate in the demo slice.
          </p>
        </div>
      </CollapsibleDetails>
    );
  }

  if (mode === "semantic") {
    const omnia = PAPER_OMNIA_RAG_F1[key];
    const base = PAPER_BASELINE_F1[key];
    const gain = Math.round((omnia - base.f1) * 100);
    return (
      <CollapsibleDetails label="Paper semantic validation (Table IV)" defaultOpen={defaultOpen}>
        <div className="space-y-1 text-xs">
          <StatRow label="OMNIA Sentences + RAG F1" value={formatF1(omnia)} />
          <StatRow label={`Best baseline (${base.name})`} value={formatF1(base.f1)} />
          <StatRow label="Improvement" value={gain >= 0 ? `+${gain} pp` : `${gain} pp`} />
          <StatRow label="RAG top-k (paper)" value={String(PAPER_HEADLINE.ragTopK)} />
          <p className="mt-2 text-slate-500">
            CoDEx-M and FB15K-237 use sentence + RAG in the paper; WN18RR often works better with triple prompts
            (lexical synset IDs). The explanation beside the graph is from this demo export, not a live LLM call.
          </p>
        </div>
      </CollapsibleDetails>
    );
  }

  return null;
}
