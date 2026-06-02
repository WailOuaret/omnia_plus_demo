import type { BackendGraphSlice } from "../lib/api";

export type DemoDatasetId =
  | "covidFact"
  | "codexM"
  | "fb15k237"
  | "wn18rr"
  | "socioEconomic";

export interface FullResultStats {
  entities?: number;
  relations?: number;
  knownTriples?: number;
  trainTriples?: number;
  validTriples?: number;
  testTriples?: number;
  generatedCandidates?: number;
  structurallyPassed?: number;
  structurallyRejected?: number;
  llmEvaluated?: number;
  llmAccepted?: number;
  llmRejected?: number;
  llmUncertain?: number;
  finalTriples?: number;
}

export interface CandidateChunkState {
  loadedChunks: number;
  totalChunks: number;
  loadedCandidates: number;
  totalCandidates: number;
  loading: boolean;
  loadingMore: boolean;
  summaryFile?: string;
}

export interface GraphNode {
  id: string;
  label: string;
  shortLabel?: string;
  type?: string;
  x?: number;
  y?: number;
  labelDx?: number;
  labelDy?: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  shortLabel?: string;
  fullLabel?: string;
  status?: "known" | "missing" | "candidate" | "accepted" | "rejected";
  labelDx?: number;
  labelDy?: number;
  labelPosition?: number;
  bend?: number;
  showLabel?: boolean;
}

export interface ClusterBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  color?: "blue" | "green" | "amber" | "violet";
}

export interface DemoCluster {
  id: string;
  key: string;
  sharedRelation: string;
  sharedTail: string;
  entities: string[];
  size: number;
}

export interface DemoCandidate {
  candidateId: string;
  head: string;
  relation: string;
  tail: string;
  subjectLabel?: string;
  relationLabel?: string;
  objectLabel?: string;
  status: "candidate" | "kept" | "removed" | "accepted" | "rejected" | "uncertain" | "corrected";
  structuralStatus?: "passed" | "rejected" | "unknown";
  semanticStatus?: "accepted" | "rejected" | "uncertain" | "not_evaluated";
  score?: number;
  distance?: number;
  threshold?: number;
  llmVerdict?: "valid" | "invalid" | "uncertain";
  llmConfidence?: number;
  llmRationale?: string;
  retrievedContext?: string[];
  clusterIds?: string[];
  whyGenerated?: string;
  sourcePattern?: string;
  localGraph?: BackendGraphSlice;
}

export interface DemoFilteringStats {
  model: string;
  threshold: number;
  beforeFiltering: number;
  afterFiltering: number;
}

export interface DemoLlmStats {
  strategy: string;
  topK: number;
  confidence: number;
  verdict: string;
}

export interface DemoDatasetConfig {
  id: DemoDatasetId;
  label: string;
  shortName: string;
  source: string;
  publicStatus: "public" | "private" | "demo-only";
  description: string;
  whyInteresting: string;
  entities: number;
  relations: number;
  triples: number;
  recommendedMode: "sentence-rag" | "triple-rag";
  warning?: string;
  bestF1?: number;
  note?: string;
  role?: string;
  fullStats?: FullResultStats;
  candidateChunkState?: CandidateChunkState;
  entityIndex?: Array<{ id: string; label: string; knownDegree?: number }>;
  relationIndex?: Array<{ id: string; label: string; knownTriples?: number; generatedCandidates?: number }>;
  graph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
    clusterBoxes?: ClusterBox[];
  };
  clusters: DemoCluster[];
  candidates: DemoCandidate[];
  filteringStats: DemoFilteringStats;
  llmStats: DemoLlmStats;
}

