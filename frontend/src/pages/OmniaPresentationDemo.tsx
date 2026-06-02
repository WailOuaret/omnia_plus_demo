// Main paper-demo page: screen flow (cover → workflow stages), dataset and
// candidate selection, and wiring feedback decisions into the shared demo context.

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { OmniaCoverPage } from "../components/omnia-presentation/OmniaCoverPage";
import { GetStartedScreen } from "../components/omnia-presentation/GetStartedScreen";
import { PresentationLayout } from "../components/omnia-presentation/PresentationLayout";
import { CandidateGenerationScreen } from "../components/omnia-presentation/CandidateGenerationScreen";
import { StructuralValidationScreen } from "../components/omnia-presentation/StructuralValidationScreen";
import { SemanticValidationScreen } from "../components/omnia-presentation/SemanticValidationScreen";
import { GraphRefinementScreen } from "../components/omnia-presentation/GraphRefinementScreen";
import type { GraphMode } from "../components/omnia-presentation/GraphNavPanel";
import type { GraphInteraction, InspectTarget } from "../components/omnia-presentation/screenInteraction";
import {
  WORKFLOW_LABELS,
  WORKFLOW_ORDER,
  type WorkflowScreen,
} from "../components/omnia-presentation/StepNavigator";
import type { RefinementDecision } from "../lib/buildRefinementGraph";
import { useDecisions, useDemoContext } from "../context/DemoContext";
import {
  loadOmniaCandidateExplorer,
  resolvePresentationCandidate,
  type OmniaCandidateExplorer,
} from "../lib/omniaCandidateExplorer";
import {
  loadDemoScenarioIndex,
  loadPresentationScenario,
  PRESENTATION_DATASET_ORDER,
  type PresentationDatasetId,
  type PresentationScenario,
} from "../lib/omniaPresentationData";

type Screen = "cover" | "getStarted" | WorkflowScreen;

const SCREEN_SUBTITLE: Record<WorkflowScreen, string> = {
  candidateGeneration:
    "Select an entity, relation, or candidate to explore generated missing relations.",
  structuralValidation: "OMNIA keeps candidates that fit the graph structure and removes weak ones.",
  semanticValidation: "The LLM checks whether the proposed relation makes sense.",
  graphRefinement: "Accepted relations are added to the graph; rejected relations are left out.",
};

function isDatasetId(value: string | null): value is PresentationDatasetId {
  return value != null && (PRESENTATION_DATASET_ORDER as string[]).includes(value);
}

function isWorkflowScreen(value: string | null): value is WorkflowScreen {
  return value != null && (WORKFLOW_ORDER as string[]).includes(value);
}

export function OmniaPresentationDemo() {
  const [searchParams] = useSearchParams();

  const initialDataset = isDatasetId(searchParams.get("dataset"))
    ? (searchParams.get("dataset") as PresentationDatasetId)
    : "codexM";

  const initialScreen: Screen = (() => {
    const screenParam = searchParams.get("screen");
    if (screenParam === "getStarted") return "getStarted";
    if (isWorkflowScreen(screenParam)) return screenParam;
    if (searchParams.get("skipIntro") === "true") return "getStarted";
    return "cover";
  })();

  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [datasetId, setDatasetId] = useState<PresentationDatasetId>(initialDataset);
  const [scenario, setScenario] = useState<PresentationScenario | null>(null);
  const [explorer, setExplorer] = useState<OmniaCandidateExplorer | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const {
    state: demoState,
    dispatch: demoDispatch,
  } = useDemoContext();
  const {
    decisions: contextDecisions,
    acceptedCount,
    rejectedCount,
    uncertainCount,
    correctedCount,
    makeDecision,
    resetDecision,
  } = useDecisions();

  const graphMode: GraphMode = demoState.graphMode;
  const [inspect, setInspect] = useState<InspectTarget>(null);
  const [fitKey, setFitKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setScenario(null);
    setExplorer(null);
    setLoadError(null);
    Promise.all([
      loadDemoScenarioIndex().catch(() => null),
      loadPresentationScenario(datasetId),
      loadOmniaCandidateExplorer(datasetId),
    ])
      .then(([, data, ex]) => {
        if (cancelled) return;
        setScenario(data);
        setExplorer(ex);
        const defaultId =
          data.selectedCandidateId ??
          ex.sliceCandidates[0]?.id ??
          data.candidates[0]?.id ??
          null;
        setSelectedCandidateId(defaultId);
        demoDispatch({ type: "SET_GRAPH_MODE", payload: "guided" });
        setInspect(null);
        setFitKey((k) => k + 1);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [datasetId, demoDispatch]);

  // Keep selected candidate across steps; only reset inspector/fit on step change.
  useEffect(() => {
    setInspect(null);
    setFitKey((k) => k + 1);
  }, [screen]);

  const selectedCandidate = useMemo(
    () =>
      scenario
        ? resolvePresentationCandidate(scenario.candidates, explorer, selectedCandidateId)
        : null,
    [scenario, explorer, selectedCandidateId],
  );

  const decisions = useMemo(() => {
    const mapped: Record<string, RefinementDecision> = {};
    for (const [id, value] of Object.entries(contextDecisions)) {
      if (
        value === "accepted" ||
        value === "rejected" ||
        value === "uncertain" ||
        value === "corrected"
      ) {
        mapped[id] = value;
      }
    }
    return mapped;
  }, [contextDecisions]);

  const onDatasetChange = useCallback(
    (id: PresentationDatasetId) => {
      setDatasetId(id);
      demoDispatch({ type: "RESET_ALL" });
    },
    [demoDispatch],
  );

  const onSelectCandidate = useCallback(
    (id: string) => {
      setSelectedCandidateId(id);
      setInspect({ type: "candidate", id });
      const picked = scenario
        ? resolvePresentationCandidate(scenario.candidates, explorer, id)
        : null;
      if (picked) {
        const score =
          picked.score ??
          (picked.distance != null && picked.threshold != null && picked.threshold > 0
            ? Math.max(0, Math.min(1, 1 - picked.distance / picked.threshold))
            : 0.5);
        demoDispatch({
          type: "SELECT_CANDIDATE",
          payload: {
            id: picked.id,
            subject: picked.head,
            predicate: picked.relation,
            object: picked.tail,
            score,
            score_label: picked.scoreLabel ?? (score >= 0.7 ? "High" : score >= 0.4 ? "Medium" : "Low"),
            semantic_label: picked.semanticLabel ?? "Unknown",
            explanation: picked.explanation ?? picked.llmRationale ?? picked.whyGenerated ?? "",
            confidence: picked.confidence ?? score,
            subject_readable: picked.subjectReadable ?? picked.head,
            predicate_readable: picked.predicateReadable ?? picked.relation,
            object_readable: picked.objectReadable ?? picked.tail,
          },
        });
      }
    },
    [scenario, explorer, demoDispatch],
  );

  const goToWorkflow = useCallback(
    (next: WorkflowScreen) => {
      const idx = WORKFLOW_ORDER.indexOf(next);
      if (idx >= 0) setScreen(next);
    },
    [],
  );

  const advance = useCallback(() => {
    if (!isWorkflowScreen(screen)) {
      setScreen("candidateGeneration");
      return;
    }
    const idx = WORKFLOW_ORDER.indexOf(screen);
    if (idx < WORKFLOW_ORDER.length - 1) setScreen(WORKFLOW_ORDER[idx + 1]);
  }, [screen]);

  const gi: GraphInteraction = useMemo(
    () => ({
      mode: graphMode,
      setMode: (mode) => {
        demoDispatch({ type: "SET_GRAPH_MODE", payload: mode });
        setFitKey((k) => k + 1);
      },
      inspect,
      fitKey,
      onFit: () => setFitKey((k) => k + 1),
      onFocusNode: (id) => {
        demoDispatch({ type: "SET_GRAPH_MODE", payload: "explore" });
        setInspect({ type: "node", id });
        setFitKey((k) => k + 1);
      },
      onNodeClick: (id) => setInspect({ type: "node", id }),
      onEdgeClick: (id) => setInspect({ type: "edge", id }),
      onPaneClick: () => setInspect(null),
      onInspectClose: () => setInspect(null),
    }),
    [graphMode, inspect, fitKey, demoDispatch],
  );

  if (screen === "cover") {
    return <OmniaCoverPage onStart={() => setScreen("getStarted")} />;
  }

  if (screen === "getStarted") {
    return <GetStartedScreen onContinue={() => setScreen("candidateGeneration")} />;
  }

  // Workflow screens share the guided layout.
  const activeScreen: WorkflowScreen = screen;

  if (loadError) {
    return (
      <PresentationShell
        datasetId={datasetId}
        activeScreen={activeScreen}
        onDatasetChange={onDatasetChange}
        onScreenChange={goToWorkflow}
        onBackToStart={() => setScreen("getStarted")}
      >
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          Could not load the prepared demo data: {loadError}
          <p className="mt-2 text-xs text-rose-600">
            Ensure <code className="font-mono">frontend/public/omnia-results/</code> contains the exported
            OMNIA result JSON files.
          </p>
        </div>
      </PresentationShell>
    );
  }

  if (!scenario) {
    return (
      <PresentationShell
        datasetId={datasetId}
        activeScreen={activeScreen}
        onDatasetChange={onDatasetChange}
        onScreenChange={goToWorkflow}
        onBackToStart={() => setScreen("getStarted")}
      >
        <p className="text-sm text-slate-500">Loading prepared demo...</p>
      </PresentationShell>
    );
  }

  return (
    <PresentationLayout
      datasetId={datasetId}
      onDatasetChange={onDatasetChange}
      activeScreen={activeScreen}
      onScreenChange={goToWorkflow}
      onBackToStart={() => setScreen("getStarted")}
      title={WORKFLOW_LABELS[activeScreen]}
      subtitle={SCREEN_SUBTITLE[activeScreen]}
    >
      {activeScreen === "candidateGeneration" ? (
        <CandidateGenerationScreen
          scenario={scenario}
          explorer={explorer}
          selectedCandidateId={selectedCandidateId}
          onSelectCandidate={onSelectCandidate}
          onContinue={advance}
          gi={gi}
        />
      ) : null}
      {activeScreen === "structuralValidation" ? (
        <StructuralValidationScreen scenario={scenario} selectedCandidate={selectedCandidate} onContinue={advance} gi={gi} />
      ) : null}
      {activeScreen === "semanticValidation" ? (
        <SemanticValidationScreen scenario={scenario} selectedCandidate={selectedCandidate} onContinue={advance} gi={gi} />
      ) : null}
      {activeScreen === "graphRefinement" ? (
        <GraphRefinementScreen
          scenario={scenario}
          selectedCandidate={selectedCandidate}
          decision={selectedCandidate ? decisions[selectedCandidate.id] ?? "none" : "none"}
          acceptedCount={acceptedCount}
          rejectedCount={rejectedCount}
          uncertainCount={uncertainCount}
          correctedCount={correctedCount}
          onDecide={(decision) => {
            if (!selectedCandidate) return;
            makeDecision(selectedCandidate.id, decision);
          }}
          onResetFeedback={() => {
            if (selectedCandidate) resetDecision(selectedCandidate.id);
          }}
          onSelectCandidate={onSelectCandidate}
          onRestart={() => {
            setScreen("cover");
          }}
          gi={gi}
        />
      ) : null}
    </PresentationLayout>
  );
}

// Layout shell reused for loading / error states so the chrome stays consistent.
function PresentationShell({
  datasetId,
  activeScreen,
  onDatasetChange,
  onScreenChange,
  onBackToStart,
  children,
}: {
  datasetId: PresentationDatasetId;
  activeScreen: WorkflowScreen;
  onDatasetChange: (id: PresentationDatasetId) => void;
  onScreenChange: (screen: WorkflowScreen) => void;
  onBackToStart: () => void;
  children: React.ReactNode;
}) {
  return (
    <PresentationLayout
      datasetId={datasetId}
      onDatasetChange={onDatasetChange}
      activeScreen={activeScreen}
      onScreenChange={onScreenChange}
      onBackToStart={onBackToStart}
      title={WORKFLOW_LABELS[activeScreen]}
      subtitle={SCREEN_SUBTITLE[activeScreen]}
    >
      {children}
    </PresentationLayout>
  );
}
