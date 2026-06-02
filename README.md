# OMNIA+ Interactive Demo

OMNIA+ is the interactive frontend for the OMNIA+ system, which extends the [OMNIA](https://github.com/fieng94/OMNIA) framework for knowledge graph completion with an interactive validation interface. The demo lets you walk through generated candidate relations, inspect structural and semantic validation evidence, and refine the knowledge graph through direct feedback—without running the full pipeline in the browser.

## Live demo

https://omnia-demo-phi.vercel.app/paper-demo

## Demo workflow

**Candidate Generation.** Explore missing relations by entity or relation type. Known triples appear as solid edges; generated candidates as dashed edges so you can see what the system proposed and how it connects to the neighborhood.

**Structural Validation.** Inspect TransE embedding scores and whether each candidate passed or was removed by structural filtering. The graph and inspector stay tied to the candidate you selected in the previous step.

**Semantic Validation.** When the prepared scenario includes LLM output, review the verdict and rationale for whether the proposed relation is plausible in context.

**Graph Refinement.** Accept, Reject, mark Uncertain, or Correct each candidate. The graph edge styling and summary statistics update in real time as you record decisions.

## Running locally

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173/paper-demo

## Tech stack

React 18 and TypeScript, Vite, Tailwind CSS, React Flow for graph layout, deployed on Vercel.

## Data

The demo runs from prepared JSON scenario files under `frontend/public/demo-scenarios/`. Those files encode OMNIA pipeline outputs for CoDEx-M, FB15K-237, WN18RR, and a COVID-Fact example. The interface is fully interactive and does not require a live backend.

## Related

- OMNIA framework: https://github.com/fieng94/OMNIA
- CoDEx dataset: https://github.com/tsafavi/codex
