/**
 * Statistics and benchmark results from Ieng et al., OMNIA (arXiv:2603.11820).
 * Used for display in /paper-demo only — does not affect pipeline logic.
 */

import type { PresentationDatasetId } from "./omniaPresentationData";

export type PaperDatasetKey = "codexM" | "fb15k237" | "wn18rr" | "socioEconomic";

/** Table I — dataset scale (paper evaluation). */
export const PAPER_TABLE_I: Record<
  PaperDatasetKey,
  { relations: number; entities: number; triples: number; source: string }
> = {
  codexM: {
    relations: 49,
    entities: 16_759,
    triples: 60_000,
    source: "Wikidata-derived (CoDEx-M)",
  },
  fb15k237: {
    relations: 29,
    entities: 12_993,
    triples: 59_270,
    source: "Freebase subset (FB15K-237)",
  },
  wn18rr: {
    relations: 11,
    entities: 40_943,
    triples: 93_003,
    source: "WordNet (WN18RR)",
  },
  socioEconomic: {
    relations: 17_175,
    entities: 33_563,
    triples: 64_417,
    source: "LLM-generated (private)",
  },
};

/** Table II — candidate generation vs exhaustive (paper, 20% holdout). */
export const PAPER_TABLE_II: Record<
  "codexM" | "fb15k237",
  {
    candidatesGenerated: number;
    missingTriplesInEval: number;
    omniaMissingRecallPct: number;
    exhaustiveMissingRecallPct: number;
    exhaustiveCandidates: number;
    omniaRuntimeNote: string;
  }
> = {
  codexM: {
    candidatesGenerated: 9_047_869,
    missingTriplesInEval: 11_996,
    omniaMissingRecallPct: 70.65,
    exhaustiveMissingRecallPct: 95.98,
    exhaustiveCandidates: 12_958_932_528,
    omniaRuntimeNote: "~10 min, ~8 GB RAM (vs ~2 h / ~2.6 TB exhaustive on CoDEx-M sample)",
  },
  fb15k237: {
    candidatesGenerated: 4_885_007,
    missingTriplesInEval: 11_854,
    omniaMissingRecallPct: 49.08,
    exhaustiveMissingRecallPct: 96.12,
    exhaustiveCandidates: 4_611_350_900,
    omniaRuntimeNote: "Clustering reduces search space vs brute-force entity×entity×relation",
  },
};

/** Table III — TransE filtering (paper). */
export const PAPER_TABLE_III: Record<
  Exclude<PaperDatasetKey, "socioEconomic" | "wn18rr">,
  { reductionPct: number; missingTotal: number; trueBeforeFilter: number; trueAfterFilter: number }
> = {
  codexM: { reductionPct: 71.08, missingTotal: 11_997, trueBeforeFilter: 8_476, trueAfterFilter: 5_024 },
  fb15k237: { reductionPct: 41.76, missingTotal: 11_854, trueBeforeFilter: 5_818, trueAfterFilter: 3_836 },
};

/** Table IV — F1 (paper, RAG highlighted as best OMNIA variant on public benchmarks). */
export const PAPER_OMNIA_RAG_F1: Record<PaperDatasetKey, number> = {
  codexM: 0.91,
  fb15k237: 0.86,
  wn18rr: 0.87,
  socioEconomic: 0.678,
};

export const PAPER_BASELINE_F1: Record<
  PaperDatasetKey,
  { name: string; f1: number }
> = {
  codexM: { name: "TransE", f1: 0.68 },
  fb15k237: { name: "TransE", f1: 0.74 },
  wn18rr: { name: "DistMult", f1: 0.77 },
  socioEconomic: { name: "DistMult", f1: 0.74 },
};

export const PAPER_HEADLINE = {
  maxF1GainPctPoints: 23,
  evaluationSampleCandidates: 500,
  holdoutFraction: 0.2,
  ragTopK: 3,
  llm: "Mistral-7B",
  embedding: "TransE (PyKEEN)",
};

/** Latest local export slice (from scripts/export_omnia_100node_results.py run). */
export const DEMO_EXPORT_SLICE: Record<
  Exclude<PresentationDatasetId, "covidFact">,
  {
    runtimeSec: number;
    guidedNodes: number;
    guidedEdges: number;
    guidedCandidates: number;
    knownTriplesInPipeline: number;
  }
> = {
  codexM: {
    runtimeSec: 45.06,
    guidedNodes: 11,
    guidedEdges: 16,
    guidedCandidates: 6,
    knownTriplesInPipeline: 480,
  },
  fb15k237: {
    runtimeSec: 12.99,
    guidedNodes: 4,
    guidedEdges: 4,
    guidedCandidates: 1,
    knownTriplesInPipeline: 480,
  },
  wn18rr: {
    runtimeSec: 0.48,
    guidedNodes: 4,
    guidedEdges: 3,
    guidedCandidates: 0,
    knownTriplesInPipeline: 480,
  },
};

export function paperKeyFromDatasetId(id: PresentationDatasetId): PaperDatasetKey | null {
  if (id === "codexM" || id === "fb15k237" || id === "wn18rr") return id;
  return null;
}

export function formatPct(value: number, digits = 1): string {
  return `${value.toFixed(digits)}%`;
}

export function formatF1(value: number): string {
  return value.toFixed(2);
}

export function formatInt(value: number): string {
  return value.toLocaleString();
}
