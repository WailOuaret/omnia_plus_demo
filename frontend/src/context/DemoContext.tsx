/**
 * DemoContext.tsx
 * Stores ALL demo state so it persists when the user navigates between screens.
 */

import React, { createContext, useContext, useReducer } from "react";

export type DecisionType = "accepted" | "rejected" | "uncertain" | "corrected" | null;

export interface CandidateTriple {
  id: string;
  subject: string;
  predicate: string;
  object: string;
  score: number;
  score_label: string;
  semantic_label: string;
  explanation: string;
  confidence: number;
  subject_readable: string;
  predicate_readable: string;
  object_readable: string;
}

export interface DemoState {
  currentStep: number;
  selectedDataset: string | null;
  loadedData: unknown | null;
  selectedCandidateId: string | null;
  selectedCandidate: CandidateTriple | null;
  graphMode: "guided" | "explore";
  decisions: Record<string, DecisionType>;
  acceptedCount: number;
  rejectedCount: number;
  uncertainCount: number;
  correctedCount: number;
}

const initialState: DemoState = {
  currentStep: 0,
  selectedDataset: null,
  loadedData: null,
  selectedCandidateId: null,
  selectedCandidate: null,
  graphMode: "guided",
  decisions: {},
  acceptedCount: 0,
  rejectedCount: 0,
  uncertainCount: 0,
  correctedCount: 0,
};

type Action =
  | { type: "SET_STEP"; payload: number }
  | { type: "SET_DATASET"; payload: { name: string; data: unknown } }
  | { type: "SELECT_CANDIDATE"; payload: CandidateTriple }
  | { type: "SET_GRAPH_MODE"; payload: "guided" | "explore" }
  | { type: "MAKE_DECISION"; payload: { candidateId: string; decision: DecisionType } }
  | { type: "RESET_LAST_DECISION"; payload: string }
  | { type: "RESET_ALL" };

function demoReducer(state: DemoState, action: Action): DemoState {
  switch (action.type) {
    case "SET_STEP":
      return { ...state, currentStep: action.payload };

    case "SET_DATASET":
      return {
        ...state,
        selectedDataset: action.payload.name,
        loadedData: action.payload.data,
        selectedCandidateId: null,
        selectedCandidate: null,
        decisions: {},
        acceptedCount: 0,
        rejectedCount: 0,
        uncertainCount: 0,
        correctedCount: 0,
      };

    case "SELECT_CANDIDATE":
      return {
        ...state,
        selectedCandidateId: action.payload.id,
        selectedCandidate: action.payload,
      };

    case "SET_GRAPH_MODE":
      return { ...state, graphMode: action.payload };

    case "MAKE_DECISION": {
      const { candidateId, decision } = action.payload;
      const oldDecision = state.decisions[candidateId];
      let accepted = state.acceptedCount;
      let rejected = state.rejectedCount;
      let uncertain = state.uncertainCount;
      let corrected = state.correctedCount;
      if (oldDecision === "accepted") accepted--;
      if (oldDecision === "rejected") rejected--;
      if (oldDecision === "uncertain") uncertain--;
      if (oldDecision === "corrected") corrected--;
      if (decision === "accepted") accepted++;
      if (decision === "rejected") rejected++;
      if (decision === "uncertain") uncertain++;
      if (decision === "corrected") corrected++;
      return {
        ...state,
        decisions: { ...state.decisions, [candidateId]: decision },
        acceptedCount: Math.max(0, accepted),
        rejectedCount: Math.max(0, rejected),
        uncertainCount: Math.max(0, uncertain),
        correctedCount: Math.max(0, corrected),
      };
    }

    case "RESET_LAST_DECISION": {
      const candidateId = action.payload;
      const oldDecision = state.decisions[candidateId];
      if (!oldDecision) return state;
      const newDecisions = { ...state.decisions };
      delete newDecisions[candidateId];
      return {
        ...state,
        decisions: newDecisions,
        acceptedCount: oldDecision === "accepted" ? state.acceptedCount - 1 : state.acceptedCount,
        rejectedCount: oldDecision === "rejected" ? state.rejectedCount - 1 : state.rejectedCount,
        uncertainCount: oldDecision === "uncertain" ? state.uncertainCount - 1 : state.uncertainCount,
        correctedCount: oldDecision === "corrected" ? state.correctedCount - 1 : state.correctedCount,
      };
    }

    case "RESET_ALL":
      return initialState;

    default:
      return state;
  }
}

const DemoContext = createContext<{
  state: DemoState;
  dispatch: React.Dispatch<Action>;
} | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(demoReducer, initialState);
  return <DemoContext.Provider value={{ state, dispatch }}>{children}</DemoContext.Provider>;
}

export function useDemoContext() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemoContext must be used inside <DemoProvider>");
  return ctx;
}

export function useSelectedCandidate() {
  const { state } = useDemoContext();
  return state.selectedCandidate;
}

export function useDecisions() {
  const { state, dispatch } = useDemoContext();
  return {
    decisions: state.decisions,
    acceptedCount: state.acceptedCount,
    rejectedCount: state.rejectedCount,
    uncertainCount: state.uncertainCount,
    correctedCount: state.correctedCount,
    makeDecision: (candidateId: string, decision: DecisionType) =>
      dispatch({ type: "MAKE_DECISION", payload: { candidateId, decision } }),
    resetDecision: (candidateId: string) =>
      dispatch({ type: "RESET_LAST_DECISION", payload: candidateId }),
  };
}
