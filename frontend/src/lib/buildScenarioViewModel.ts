/**
 * Build the paper-demo view model from a static scenario JSON file.
 */

import { DATASETS } from "../demo-data/datasets";
import type { DemoCandidate, DemoCluster, DemoDatasetConfig, DemoDatasetId } from "../demo-data/types";
import type { PaperDemoScenario } from "../types/scenario";
import { scenarioStepKeyForActiveStep } from "../types/scenario";
import type { GraphPayload } from "../types";
import { applyStepGraphPresentation } from "./applyStepGraphPresentation";
import { normalizeDemoCopy } from "./demoCopy";
import { sessionSliceToGraphPayload } from "./sessionSliceToGraphPayload";
import { synthesizeClusterSlice } from "./synthesizeClusterSlice";
import {
  buildLiveOmniaViewModel,
  candidateBelongsToCluster,
  filterCandidatesForCluster,
} from "./buildLiveOmniaViewModel";
import { pickDefaultCandidateId, pickDefaultClusterId } from "./pickDefaultCluster";
import { limitationsForDemo } from "./demoLimitations";

type Decision = "accept" | "reject" | "uncertain" | "correct";

export interface StaticOmniaDiagnostics {
  selectedClusterId: string | null;
  selectedCandidateId: string | null;
  candidateSourceCluster: string | null;
  mismatch: boolean;
  filteringAvailable: boolean;
  llmAvailable: boolean;
  graphSource: "static_interactive_scenario";
}

export interface StaticOmniaViewModel {
  mode: "static";
  datasetId: DemoDatasetId;
  metadata: DemoDatasetConfig;
  graph: GraphPayload;
  selectedCluster: DemoCluster | null;
  selectedCandidate: DemoCandidate | null;
  clusters: DemoCluster[];
  candidates: DemoCandidate[];
  filtering: {
    available: boolean;
    model: string;
    threshold: number | null;
    beforeFiltering: number;
    afterFiltering: number;
    kept: number;
    removed: number;
    retainedPct: number | null;
  };
  llm: {
    available: boolean;
    strategy: string;
    topK: number | null;
    promptMode: string;
  };
  diagnostics: StaticOmniaDiagnostics;
  limitations: string[];
  sourceNote: string;
}

function mapCandidateStatus(bucket: string): DemoCandidate["status"] {
  switch (bucket) {
    case "known":
    case "kept":
      return "kept";
    case "removed":
      return "removed";
    case "llm_valid":
    case "accepted":
      return "accepted";
    case "llm_invalid":
    case "rejected":
      return "rejected";
    case "corrected":
      return "corrected";
    case "llm_uncertain":
    case "uncertain":
      return "uncertain";
    default:
      return "candidate";
  }
}

function mapLlmVerdict(bucket: string, llmDecision?: string): DemoCandidate["llmVerdict"] | undefined {
  if (llmDecision === "valid") return "valid";
  if (llmDecision === "invalid") return "invalid";
  if (llmDecision === "uncertain") return "uncertain";
  if (bucket === "llm_valid" || bucket === "accepted") return "valid";
  if (bucket === "llm_invalid" || bucket === "rejected") return "invalid";
  if (bucket === "llm_uncertain" || bucket === "uncertain") return "uncertain";
  return undefined;
}

function mapStructuralStatus(value: unknown): DemoCandidate["structuralStatus"] {
  if (value === "passed" || value === "rejected" || value === "unknown") return value;
  return undefined;
}

function mapSemanticStatus(value: unknown): DemoCandidate["semanticStatus"] {
  if (
    value === "accepted" ||
    value === "rejected" ||
    value === "uncertain" ||
    value === "not_evaluated"
  ) {
    return value;
  }
  return undefined;
}

function candidateStatusFromFullRecord(row: Record<string, unknown>): DemoCandidate["status"] {
  const semantic = mapSemanticStatus(row.semanticStatus);
  if (semantic === "accepted") return "accepted";
  if (semantic === "rejected") return "rejected";
  if (semantic === "uncertain") return "uncertain";
  const structural = mapStructuralStatus(row.structuralStatus);
  if (structural === "passed") return "kept";
  if (structural === "rejected") return "removed";
  return mapCandidateStatus(String(row.status_bucket ?? row.status ?? ""));
}

function clustersFromScenario(rows: PaperDemoScenario["clusters"]): DemoCluster[] {
  return rows.map((row, idx) => ({
    id: row.cluster_id || `C${idx + 1}`,
    key: `${row.shared_relation}::${row.shared_tail}`,
    sharedRelation: row.shared_relation,
    sharedTail: row.shared_tail,
    entities: row.members ?? [],
    size: row.size ?? (row.members?.length ?? 0),
  }));
}

function candidatesFromScenario(rows: PaperDemoScenario["generatedCandidates"]): DemoCandidate[] {
  return rows.map((row) => {
    const raw = row as unknown as Record<string, unknown>;
    const head = String(raw.Head ?? raw.subject ?? raw.head ?? "");
    const relation = String(raw.Relation ?? raw.predicate ?? raw.relation ?? "");
    const tail = String(raw.Tail ?? raw.object ?? raw.tail ?? "");
    const candidateId = String(raw.candidate_id ?? raw.id ?? `${head}|${relation}|${tail}`);
    const semanticStatus = mapSemanticStatus(raw.semanticStatus);
    const structuralStatus = mapStructuralStatus(raw.structuralStatus);
    const llmDecision =
      String(raw.llm_decision ?? "") ||
      (semanticStatus === "accepted"
        ? "valid"
        : semanticStatus === "rejected"
          ? "invalid"
          : semanticStatus === "uncertain"
            ? "uncertain"
            : "");
    const retrieved = raw.retrieved_context ?? raw.retrievedContext;
    return {
      candidateId,
      head,
      relation,
      tail,
      subjectLabel: typeof raw.subjectLabel === "string" ? raw.subjectLabel : undefined,
      relationLabel: typeof raw.relationLabel === "string" ? raw.relationLabel : undefined,
      objectLabel: typeof raw.objectLabel === "string" ? raw.objectLabel : undefined,
      status: candidateStatusFromFullRecord(raw),
      structuralStatus,
      semanticStatus,
      score: typeof raw.score === "number" ? raw.score : undefined,
      distance: typeof raw.distance === "number" ? raw.distance : undefined,
      threshold: typeof raw.threshold === "number" ? raw.threshold : undefined,
      llmVerdict: mapLlmVerdict(String(raw.status_bucket ?? raw.status ?? ""), llmDecision),
      llmConfidence:
        typeof raw.llm_score === "number"
          ? raw.llm_score
          : typeof raw.confidence === "number"
            ? raw.confidence
            : undefined,
      llmRationale:
        typeof raw.llm_rationale === "string" && raw.llm_rationale
          ? normalizeDemoCopy(raw.llm_rationale)
          : typeof raw.llmExplanation === "string" && raw.llmExplanation
            ? normalizeDemoCopy(raw.llmExplanation)
            : undefined,
      retrievedContext: Array.isArray(retrieved)
        ? (retrieved as unknown[]).filter((v): v is string => typeof v === "string")
        : undefined,
      clusterIds: Array.isArray(raw.cluster_ids)
        ? (raw.cluster_ids as string[])
        : typeof raw.sourceClusterId === "string"
          ? [raw.sourceClusterId]
          : row.source_cluster
            ? [row.source_cluster]
            : [],
      whyGenerated:
        typeof raw.why_generated === "string" && raw.why_generated
          ? normalizeDemoCopy(raw.why_generated)
          : undefined,
      sourcePattern: typeof raw.sourcePattern === "string" ? raw.sourcePattern : undefined,
      localGraph:
        raw.localGraph && typeof raw.localGraph === "object"
          ? (raw.localGraph as DemoCandidate["localGraph"])
          : undefined,
    };
  });
}

export interface BuildScenarioViewModelInput {
  scenario: PaperDemoScenario;
  activeStep: string;
  selectedClusterId: string | null;
  selectedCandidateId: string | null;
  feedbackDecisions?: Record<string, Decision>;
}

export function buildScenarioViewModel({
  scenario,
  activeStep,
  selectedClusterId,
  selectedCandidateId,
  feedbackDecisions = {},
}: BuildScenarioViewModelInput): StaticOmniaViewModel {
  const datasetId = scenario.datasetId;
  const template = DATASETS[datasetId];
  const stepKey = scenarioStepKeyForActiveStep(activeStep);
  const stepGraphSlice = scenario.steps[stepKey]?.graphSlice ?? scenario.overviewSlice;

  const demoClusters = clustersFromScenario(scenario.clusters);
  const allCandidates = candidatesFromScenario(scenario.generatedCandidates);
  const requestedCandidate =
    selectedCandidateId
      ? allCandidates.find((candidate) => candidate.candidateId === selectedCandidateId) ?? null
      : null;
  const requestedCandidateClusterId = requestedCandidate?.clusterIds?.[0] ?? null;

  const effectiveClusterId =
    pickDefaultClusterId(
      demoClusters,
      allCandidates,
      selectedClusterId && demoClusters.some((c) => c.id === selectedClusterId)
        ? selectedClusterId
        : requestedCandidateClusterId
          ? requestedCandidateClusterId
        : scenario.defaultClusterId ?? scenario.selectedCluster.cluster_id,
    ) ?? scenario.selectedCluster.cluster_id;

  const clusterCandidates = filterCandidatesForCluster(allCandidates, effectiveClusterId);
  const clusterRow = scenario.clusters.find((row) => row.cluster_id === effectiveClusterId);

  let graphSlice =
    activeStep !== "kg" &&
    clusterRow &&
    stepGraphSlice.selected_cluster?.cluster_id !== effectiveClusterId
      ? synthesizeClusterSlice(
          stepGraphSlice,
          clusterRow,
          clusterCandidates,
          clusterCandidates.find((c) => c.candidateId === selectedCandidateId) ?? null,
        )
      : stepGraphSlice;

  const effectiveCandidateId = pickDefaultCandidateId(
    allCandidates,
    effectiveClusterId,
    selectedCandidateId &&
      clusterCandidates.some((c) => c.candidateId === selectedCandidateId)
      ? selectedCandidateId
      : scenario.defaultCandidateId ?? null,
  );

  const selectedCluster = demoClusters.find((c) => c.id === effectiveClusterId) ?? null;
  const selectedCandidate =
    clusterCandidates.find((c) => c.candidateId === effectiveCandidateId) ??
    requestedCandidate ??
    null;

  if (activeStep !== "kg" && activeStep !== "clustering" && selectedCandidate?.localGraph) {
    graphSlice = selectedCandidate.localGraph;
  }

  const filteringAvailable = Boolean(scenario.filtering.available);
  const llmAvailable = Boolean(scenario.llm.available);
  const kept = filteringAvailable ? scenario.filtering.afterFiltering : 0;
  const before = filteringAvailable ? scenario.filtering.beforeFiltering : 0;
  const fullStats = scenario.stats;
  const exportedKnownTriples =
    fullStats?.knownTriples ??
    (fullStats
      ? (fullStats.trainTriples ?? 0) + (fullStats.validTriples ?? 0) + (fullStats.testTriples ?? 0)
      : undefined);
  const exportedGenerated = fullStats?.generatedCandidates ?? before;
  const exportedStructurallyPassed = fullStats?.structurallyPassed ?? kept;

  const graph = applyStepGraphPresentation(
    sessionSliceToGraphPayload({
      slice: { ...graphSlice, source: graphSlice.source ?? "static_scenario" },
      activeStep,
      candidates: clusterCandidates,
      selectedCandidate,
      selectedClusterId: effectiveClusterId,
      feedbackDecisions,
    }),
    activeStep,
  );

  graph.stepCaption =
    graph.stepCaption ??
    "Prepared interactive scenario generated from the OMNIA workflow (no live backend required).";

  const metadata: DemoDatasetConfig = {
    ...template,
    id: datasetId,
    label: scenario.label,
    shortName: scenario.shortName ?? template.shortName,
      source: scenario.source,
    description: scenario.description,
    whyInteresting: scenario.whyInteresting,
    entities: fullStats?.entities ?? scenario.paperStats.entities,
    relations: fullStats?.relations ?? scenario.paperStats.relations,
    triples: exportedKnownTriples ?? scenario.paperStats.triples,
    recommendedMode: scenario.recommendedMode,
    note: scenario.sourceNote,
      role: "static-interactive-scenario",
      fullStats,
      entityIndex: scenario.entitiesIndex,
      relationIndex: scenario.relationsIndex,
      graph: { nodes: [], edges: [], clusterBoxes: [] },
    clusters: demoClusters,
    candidates: allCandidates,
    filteringStats: {
      model: scenario.filtering.model,
      threshold: scenario.filtering.threshold ?? Number.NaN,
      beforeFiltering: exportedGenerated,
      afterFiltering: exportedStructurallyPassed,
    },
    llmStats: {
      strategy: scenario.llm.strategy,
      topK: scenario.llm.topK ?? 0,
      confidence: 0,
      verdict: llmAvailable ? "mixed" : "unavailable",
    },
  };

  return {
    mode: "static",
    datasetId,
    metadata,
    graph,
    selectedCluster,
    selectedCandidate,
    clusters: demoClusters,
    candidates: clusterCandidates,
    filtering: {
      available: filteringAvailable,
      model: scenario.filtering.model,
      threshold: scenario.filtering.threshold,
      beforeFiltering: filteringAvailable ? exportedGenerated : 0,
      afterFiltering: filteringAvailable ? exportedStructurallyPassed : 0,
      kept: filteringAvailable ? exportedStructurallyPassed : 0,
      removed: filteringAvailable
        ? fullStats?.structurallyRejected ?? Math.max(0, exportedGenerated - exportedStructurallyPassed)
        : 0,
      retainedPct:
        filteringAvailable && exportedGenerated > 0
          ? Math.round((exportedStructurallyPassed / exportedGenerated) * 100)
          : null,
    },
    llm: {
      available: llmAvailable,
      strategy: scenario.llm.strategy,
      topK: scenario.llm.topK,
      promptMode: scenario.llm.promptMode,
    },
    diagnostics: {
      selectedClusterId: effectiveClusterId,
      selectedCandidateId: selectedCandidate?.candidateId ?? null,
      candidateSourceCluster: selectedCandidate?.clusterIds?.[0] ?? null,
      mismatch: Boolean(
        effectiveClusterId &&
          selectedCandidate &&
          !candidateBelongsToCluster(selectedCandidate, effectiveClusterId),
      ),
      filteringAvailable,
      llmAvailable,
      graphSource: "static_interactive_scenario",
    },
    limitations: limitationsForDemo(true, scenario.limitations),
    sourceNote: scenario.sourceNote,
  };
}

export { candidateBelongsToCluster, filterCandidatesForCluster };
