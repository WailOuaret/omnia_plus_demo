import { useEffect, useMemo, useState } from "react";
import { formatKgInline } from "../../lib/kgLabels";
import type { CandidateChunkState, DemoCandidate, DemoCluster } from "../../demo-data/types";

export function ClusterMembersList({
  cluster,
  onSelectMember,
}: {
  cluster: DemoCluster;
  onSelectMember?: (entityId: string) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white" data-testid="cluster-members-list">
      <div className="border-b border-slate-100 px-3 py-2">
        <p className="text-xs font-semibold text-slate-900">All cluster members</p>
        <p className="mt-0.5 text-[11px] text-slate-600">
          Pattern: {formatKgInline(cluster.sharedRelation, cluster.sharedRelation, "relation")} -{" "}
          {formatKgInline(cluster.sharedTail, undefined, "entity")}
        </p>
      </div>
      <ul className="max-h-64 divide-y divide-slate-100 overflow-auto">
        {cluster.entities.map((entityId) => (
          <li key={entityId}>
            <button
              type="button"
              onClick={() => onSelectMember?.(entityId)}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50"
            >
              <span className="font-medium text-slate-900">{formatKgInline(entityId, undefined, "entity")}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type CandidateFilter =
  | "all"
  | "passed"
  | "rejected"
  | "llmAccepted"
  | "llmRejected"
  | "notEvaluated";

function filterMatches(candidate: DemoCandidate, filter: CandidateFilter) {
  if (filter === "all") return true;
  if (filter === "passed") return candidate.structuralStatus === "passed";
  if (filter === "rejected") return candidate.structuralStatus === "rejected";
  if (filter === "llmAccepted") return candidate.semanticStatus === "accepted";
  if (filter === "llmRejected") return candidate.semanticStatus === "rejected";
  return !candidate.semanticStatus || candidate.semanticStatus === "not_evaluated";
}

function searchMatches(candidate: DemoCandidate, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [
    candidate.candidateId,
    candidate.head,
    candidate.relation,
    candidate.tail,
    candidate.subjectLabel,
    candidate.relationLabel,
    candidate.objectLabel,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

export function ProposedTriplesList({
  candidates,
  selectedCandidateId,
  onSelectCandidate,
  candidateChunkState,
  onLoadMoreCandidates,
}: {
  candidates: DemoCandidate[];
  selectedCandidateId?: string | null;
  onSelectCandidate?: (candidateId: string) => void;
  candidateChunkState?: CandidateChunkState;
  onLoadMoreCandidates?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CandidateFilter>("all");
  const filtered = useMemo(
    () => candidates.filter((candidate) => filterMatches(candidate, filter) && searchMatches(candidate, query)),
    [candidates, filter, query],
  );
  const visible = filtered.slice(0, 80);
  const hasMoreChunks =
    candidateChunkState &&
    candidateChunkState.loadedChunks < candidateChunkState.totalChunks;
  const loadedCount = candidateChunkState
    ? Math.max(candidateChunkState.loadedCandidates, candidates.length)
    : candidates.length;

  useEffect(() => {
    const searchingOrFiltering = query.trim().length > 0 || filter !== "all";
    if (
      !searchingOrFiltering ||
      !hasMoreChunks ||
      !onLoadMoreCandidates ||
      candidateChunkState?.loading ||
      candidateChunkState?.loadingMore
    ) {
      return;
    }
    onLoadMoreCandidates();
  }, [
    candidateChunkState?.loading,
    candidateChunkState?.loadingMore,
    filter,
    hasMoreChunks,
    onLoadMoreCandidates,
    query,
  ]);

  return (
    <div className="rounded-lg border border-slate-200 bg-white" data-testid="proposed-triples-list">
      <div className="border-b border-slate-100 px-3 py-2">
        <p className="text-xs font-semibold text-slate-900">All proposed triples</p>
        <p className="mt-0.5 text-[11px] text-slate-600">
          {candidateChunkState
            ? `${loadedCount.toLocaleString()} loaded of ${candidateChunkState.totalCandidates.toLocaleString()} full candidates`
            : `${candidates.length} candidates in this cluster context`}
        </p>
        <div className="mt-2 grid gap-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
            placeholder="Search entity, relation, label, or candidate ID"
          />
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as CandidateFilter)}
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="all">All generated</option>
            <option value="passed">Passed structural filter</option>
            <option value="rejected">Rejected structural filter</option>
            <option value="llmAccepted">LLM accepted</option>
            <option value="llmRejected">LLM rejected</option>
            <option value="notEvaluated">Not evaluated</option>
          </select>
        </div>
      </div>
      <ul className="max-h-72 divide-y divide-slate-100 overflow-auto">
        {visible.map((candidate) => {
          const selected = candidate.candidateId === selectedCandidateId;
          return (
            <li key={candidate.candidateId}>
              <button
                type="button"
                onClick={() => onSelectCandidate?.(candidate.candidateId)}
                className={`w-full px-3 py-2 text-left text-[11px] hover:bg-slate-50 ${selected ? "bg-sky-50" : ""}`}
              >
                <span className="block font-medium text-slate-900">
                  {formatKgInline(candidate.head, candidate.subjectLabel, "entity")} -{" "}
                  {formatKgInline(candidate.relation, candidate.relationLabel, "relation")} -{" "}
                  {formatKgInline(candidate.tail, candidate.objectLabel, "entity")}
                </span>
                <span className="mt-0.5 block break-all font-mono text-[10px] text-slate-500">
                  {candidate.head} | {candidate.relation} | {candidate.tail}
                </span>
                <span className="mt-1 flex flex-wrap gap-1">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                    Generated
                  </span>
                  {candidate.structuralStatus === "passed" ? (
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800">
                      Passed
                    </span>
                  ) : null}
                  {candidate.structuralStatus === "rejected" ? (
                    <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-800">
                      Rejected
                    </span>
                  ) : null}
                  {candidate.semanticStatus === "accepted" ? (
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800">
                      LLM accepted
                    </span>
                  ) : candidate.semanticStatus === "rejected" ? (
                    <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-800">
                      LLM rejected
                    </span>
                  ) : candidate.semanticStatus === "uncertain" ? (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                      LLM uncertain
                    </span>
                  ) : (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      Not evaluated
                    </span>
                  )}
                  {candidate.score !== undefined || candidate.distance !== undefined ? (
                    <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-800">
                      Score {(candidate.score ?? candidate.distance)?.toFixed(3)}
                    </span>
                  ) : null}
                </span>
                {candidate.llmRationale ? (
                  <details className="mt-1 text-[10px] text-slate-600">
                    <summary className="cursor-pointer font-semibold">View explanation</summary>
                    <p className="mt-1 rounded border border-slate-200 bg-white px-2 py-1">
                      {candidate.llmRationale}
                    </p>
                  </details>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-slate-100 px-3 py-2">
        {filtered.length > visible.length ? (
          <p className="mb-2 text-[10px] text-slate-500">
            Showing first {visible.length} loaded matches. Refine search or load more chunks.
          </p>
        ) : null}
        {hasMoreChunks ? (
          <button
            type="button"
            onClick={onLoadMoreCandidates}
            disabled={candidateChunkState.loading || candidateChunkState.loadingMore}
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 disabled:cursor-wait disabled:text-slate-400"
          >
            {candidateChunkState.loadingMore || candidateChunkState.loading
              ? "Loading more candidates..."
              : "Load more candidates"}
          </button>
        ) : null}
        {filtered.length === 0 ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-2 py-2 text-[11px] text-amber-900">
            No loaded candidates match this filter.
          </p>
        ) : null}
      </div>
    </div>
  );
}
