// Frontend-only display fallbacks for prepared demo JSON (no backend changes).

import { formatEntityLabel, formatRelationLabel } from "./formatKgLabel";
import type { PresentationCandidate } from "./omniaPresentationData";

export function scoreBand(score: number | null | undefined): string {
  if (score == null) return "—";
  if (score >= 0.7) return "High";
  if (score >= 0.4) return "Medium";
  return "Low";
}

export function displayStructuralScore(candidate: PresentationCandidate | null): string {
  if (!candidate) return "Not included";
  if (candidate.score != null) return candidate.score.toFixed(3);
  if (candidate.distance != null) return candidate.distance.toFixed(4);
  return "Not included";
}

export function displaySemanticLabel(candidate: PresentationCandidate | null): string {
  if (!candidate) return "Unknown";
  if (candidate.semanticLabel) return candidate.semanticLabel;
  if (candidate.llmDecision === "valid") return "Correct";
  if (candidate.llmDecision === "invalid") return "Incorrect";
  if (candidate.score != null) return candidate.score >= 0.5 ? "Correct" : "Incorrect";
  return "Unknown";
}

export function displayExplanation(candidate: PresentationCandidate | null): string {
  if (!candidate) return "";
  return (
    candidate.explanation ??
    candidate.llmRationale ??
    candidate.whyGenerated ??
    "Semantic validation uses the prepared OMNIA export for this benchmark slice."
  );
}

export function readableSubject(candidate: PresentationCandidate): string {
  return candidate.subjectReadable ?? formatEntityLabel(candidate.head);
}

export function readablePredicate(candidate: PresentationCandidate): string {
  return candidate.predicateReadable ?? formatRelationLabel(candidate.relation);
}

export function readableObject(candidate: PresentationCandidate): string {
  return candidate.objectReadable ?? formatEntityLabel(candidate.tail);
}
