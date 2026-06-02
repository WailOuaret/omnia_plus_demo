import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CandidateChunkState, DemoDatasetId } from "../demo-data/types";
import { buildScenarioViewModel, type StaticOmniaViewModel } from "../lib/buildScenarioViewModel";
import { SCENARIO_FILES, type PaperDemoScenario } from "../types/scenario";
import {
  addFeedback,
  getFeedbackForDataset,
  type UserFeedback,
} from "../stores/feedbackStore";

type Decision = "accept" | "reject" | "uncertain" | "correct";

interface ScenarioIndexDataset {
  id: string;
  label?: string;
  mode?: string;
  summaryFile?: string;
  candidateChunks?: string[];
  fallbackFile?: string;
}

interface ScenarioIndex {
  datasets?: ScenarioIndexDataset[];
}

interface CandidateChunkPayload {
  candidates?: unknown[];
  totalCandidates?: number;
}

export interface UsePaperDemoScenarioOptions {
  enabled?: boolean;
  activeStep?: string;
  selectedClusterId?: string | null;
  selectedCandidateId?: string | null;
}

export function usePaperDemoScenario(
  datasetId: DemoDatasetId | null,
  {
    enabled = true,
    activeStep = "kg",
    selectedClusterId = null,
    selectedCandidateId = null,
  }: UsePaperDemoScenarioOptions = {},
) {
  const [scenario, setScenario] = useState<PaperDemoScenario | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [feedbackEvents, setFeedbackEvents] = useState<UserFeedback[]>([]);
  const [feedbackRevision, setFeedbackRevision] = useState(0);
  const [candidateChunkState, setCandidateChunkState] = useState<CandidateChunkState>({
    loadedChunks: 0,
    totalChunks: 0,
    loadedCandidates: 0,
    totalCandidates: 0,
    loading: false,
    loadingMore: false,
  });
  const chunkPathsRef = useRef<string[]>([]);
  const loadedChunkCountRef = useRef(0);
  const activeDatasetRef = useRef<DemoDatasetId | null>(null);
  const chunkLoadingRef = useRef(false);

  const mergeCandidatesIntoScenario = useCallback((incoming: unknown[]) => {
    setScenario((current) => {
      if (!current) return current;
      const seen = new Set<string>();
      const merged = [...current.generatedCandidates];
      for (const candidate of merged) {
        const raw = candidate as unknown as Record<string, unknown>;
        const key =
          String(raw.candidate_id ?? raw.id ?? "") ||
          `${String(raw.Head ?? raw.subject ?? raw.head ?? "")}|${String(raw.Relation ?? raw.predicate ?? raw.relation ?? "")}|${String(raw.Tail ?? raw.object ?? raw.tail ?? "")}`;
        seen.add(key);
      }
      for (const candidate of incoming) {
        if (!candidate || typeof candidate !== "object") continue;
        const raw = candidate as Record<string, unknown>;
        const key =
          String(raw.candidate_id ?? raw.id ?? "") ||
          `${String(raw.Head ?? raw.subject ?? raw.head ?? "")}|${String(raw.Relation ?? raw.predicate ?? raw.relation ?? "")}|${String(raw.Tail ?? raw.object ?? raw.tail ?? "")}`;
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(candidate as PaperDemoScenario["generatedCandidates"][number]);
      }
      return { ...current, generatedCandidates: merged };
    });
  }, []);

  const loadNextCandidateChunk = useCallback(async () => {
    const datasetAtStart = activeDatasetRef.current;
    const index = loadedChunkCountRef.current;
    const path = chunkPathsRef.current[index];
    if (!datasetAtStart || !path || chunkLoadingRef.current) return;
    chunkLoadingRef.current = true;
    setCandidateChunkState((current) => ({
      ...current,
      loading: index === 0,
      loadingMore: index > 0,
    }));
    try {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`Failed to load ${path} (${response.status})`);
      const payload = (await response.json()) as CandidateChunkPayload;
      if (activeDatasetRef.current !== datasetAtStart) return;
      const candidates = Array.isArray(payload.candidates) ? payload.candidates : [];
      mergeCandidatesIntoScenario(candidates);
      loadedChunkCountRef.current = index + 1;
      setCandidateChunkState((current) => ({
        ...current,
        loadedChunks: index + 1,
        loadedCandidates: current.loadedCandidates + candidates.length,
        totalCandidates: payload.totalCandidates ?? current.totalCandidates,
        loading: false,
        loadingMore: false,
      }));
    } catch (err) {
      if (activeDatasetRef.current === datasetAtStart) {
        setError(err instanceof Error ? err.message : "Could not load candidate chunk.");
      }
      setCandidateChunkState((current) => ({ ...current, loading: false, loadingMore: false }));
    } finally {
      chunkLoadingRef.current = false;
    }
  }, [mergeCandidatesIntoScenario]);

  const loadMoreCandidates = useCallback(() => {
    void loadNextCandidateChunk();
  }, [loadNextCandidateChunk]);

  useEffect(() => {
    if (!enabled || !datasetId) {
      setScenario(null);
      setStatus("idle");
      return;
    }

    activeDatasetRef.current = datasetId;
    chunkPathsRef.current = [];
    loadedChunkCountRef.current = 0;
    setCandidateChunkState({
      loadedChunks: 0,
      totalChunks: 0,
      loadedCandidates: 0,
      totalCandidates: 0,
      loading: false,
      loadingMore: false,
    });

    const legacyPath = SCENARIO_FILES[datasetId];
    if (!legacyPath) {
      setScenario(null);
      setStatus("error");
      setError(`No static scenario file for dataset ${datasetId}.`);
      return;
    }

    let cancelled = false;
    setStatus("loading");
    setError(null);

    async function loadIndexEntry(): Promise<ScenarioIndexDataset | null> {
      try {
        const response = await fetch("/demo-scenarios/index.json");
        if (!response.ok) return null;
        const index = (await response.json()) as ScenarioIndex;
        return index.datasets?.find((entry) => entry.id === datasetId) ?? null;
      } catch {
        return null;
      }
    }

    function chunkPathsFor(payload: PaperDemoScenario, entry: ScenarioIndexDataset | null): string[] {
      if (entry?.candidateChunks?.length) return entry.candidateChunks;
      if (payload.candidateChunks?.length) return payload.candidateChunks;
      const chunks = payload.candidateIndex?.chunks ?? [];
      return chunks
        .map((item) => {
          if (typeof item === "string") return item;
          return item.path ?? (item.file ? `/demo-scenarios/${item.file}` : null);
        })
        .filter((item): item is string => Boolean(item));
    }

    function normalisePayload(payload: PaperDemoScenario, entry: ScenarioIndexDataset | null): PaperDemoScenario {
      const generated = Array.isArray(payload.generatedCandidates) && payload.generatedCandidates.length > 0
        ? payload.generatedCandidates
        : Array.isArray(payload.topCandidates)
          ? payload.topCandidates
          : [];
      return {
        ...payload,
        label: payload.label ?? payload.datasetLabel ?? entry?.label ?? datasetId,
        shortName: payload.shortName ?? payload.datasetLabel ?? entry?.label,
        source: payload.source ?? "",
        sourceNote: payload.sourceNote ?? "Full precomputed OMNIA result.",
        description: payload.description ?? "Full precomputed OMNIA result.",
        whyInteresting: payload.whyInteresting ?? "Full result browsing without browser-side OMNIA computation.",
        generatedCandidates: generated,
      };
    }

    void loadIndexEntry()
      .then(async (entry) => {
        const path = entry?.summaryFile ?? legacyPath;
        const response = await fetch(path);
        if (!response.ok) throw new Error(`Failed to load ${path} (${response.status})`);
        const contentType = response.headers.get("content-type") ?? "";
        const text = await response.text();
        if (
          text.trimStart().startsWith("<!") ||
          (!contentType.includes("json") && text.includes("<html"))
        ) {
          throw new Error(
            `Scenario asset missing at ${path}. The deployed build does not include demo-scenarios JSON files yet.`,
          );
        }
        const payload = normalisePayload(JSON.parse(text) as PaperDemoScenario, entry);
        return { payload, entry, path };
      })
      .then(async (response) => {
        const { payload, entry, path } = response;
        if (!payload?.datasetId || !payload?.overviewSlice) {
          throw new Error(`Invalid scenario JSON at ${path}.`);
        }
        if (cancelled) return;
        const chunks = chunkPathsFor(payload, entry);
        chunkPathsRef.current = chunks;
        loadedChunkCountRef.current = 0;
        setScenario(payload);
        setStatus("ready");
        setFeedbackEvents(getFeedbackForDataset(datasetId));
        setCandidateChunkState({
          loadedChunks: 0,
          totalChunks: chunks.length,
          loadedCandidates: 0,
          totalCandidates:
            payload.stats?.generatedCandidates ??
            payload.candidateIndex?.total ??
            payload.generatedCandidates.length,
          loading: chunks.length > 0,
          loadingMore: false,
          summaryFile: entry?.summaryFile ?? path,
        });
        if (chunks.length > 0) {
          void loadNextCandidateChunk();
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setScenario(null);
        setStatus("error");
        setError(err instanceof Error ? err.message : "Could not load static scenario.");
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, datasetId, loadNextCandidateChunk]);

  useEffect(() => {
    if (!enabled || !datasetId || status !== "ready") return;
    setFeedbackEvents(getFeedbackForDataset(datasetId));
  }, [enabled, datasetId, status, feedbackRevision]);

  const feedbackDecisions = useMemo(() => {
    const map: Record<string, Decision> = {};
    const sorted = [...feedbackEvents].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    for (const event of sorted) {
      map[event.candidateId] = event.userDecision;
    }
    return map;
  }, [feedbackEvents]);

  const viewModel = useMemo<StaticOmniaViewModel | null>(() => {
    if (!scenario || status !== "ready") return null;
    return buildScenarioViewModel({
      scenario,
      activeStep,
      selectedClusterId,
      selectedCandidateId,
      feedbackDecisions,
    });
  }, [scenario, status, activeStep, selectedClusterId, selectedCandidateId, feedbackDecisions]);

  const submitFeedbackDecision = useCallback(
    (feedback: UserFeedback) => {
      if (!datasetId) return;
      addFeedback(feedback);
      setFeedbackEvents(getFeedbackForDataset(datasetId));
      setFeedbackRevision((revision) => revision + 1);
    },
    [datasetId],
  );

  return {
    scenario,
    status,
    error,
    viewModel,
    feedbackEvents,
    feedbackDecisions,
    candidateChunkState,
    loadMoreCandidates,
    submitFeedbackDecision,
    refresh: () => setFeedbackRevision((revision) => revision + 1),
  };
}
