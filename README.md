# OMNIA+

OMNIA+ is an interactive demonstration system for knowledge graph completion and feedback-driven refinement. The interface supports the exploration of missing candidate triples, structural filtering, semantic validation, and interactive review.

## Demonstration

The online demonstration is available at:

https://omnia-plus-demo-lac.vercel.app/paper-demo

## Overview

The interface supports two demonstration scenarios:

1. Exploration and validation of missing candidate triples, including candidates in sparse knowledge graphs.
2. Knowledge graph refinement through user feedback.

The demonstration uses precomputed experimental results served through a separate API. User review decisions modify the reviewed knowledge graph without changing the original benchmark dataset. Recorded embedding adaptation experiments are presented separately.

## Installation

Requirements:

- Node.js 20 or newer
- npm 10 or newer

Install the dependencies:

```bash
npm ci
```

Optional local configuration is documented in `.env.example`. An empty `VITE_API_BASE_URL` uses same-origin `/api` requests. In development, Vite proxies `/api` to a local archive service. In the hosted demonstration, Vercel rewrites `/api` to the public demonstration API.

Start the development server:

```bash
npm run dev
```

For the interactive ICDE workspace against a local archive service:

```bash
# terminal 1 — archive API (from the separate research/backend checkout)
# python scripts/run_archive_server.py --port 8012

# terminal 2
set OMNIA_API_TARGET=http://127.0.0.1:8012
npm run dev
```

Build the interface for production:

```bash
npm run build
```

## Main routes

- `/paper-demo` — cover page and Get Started entry
- `/icde?icde=1` — interactive demonstration workspace

## Repository scope

This repository contains the source code of the OMNIA+ demonstration interface. The research implementation, model checkpoints, experimental datasets, and backend infrastructure are maintained separately.

Access to the demonstration's experimental results requires the configured API service.

## Paper

Paper details will be added once they are approved for public disclosure.

## Structural assessments

The live demo serves precomputed TransE distances for OMNIA+ V1 top-200 on nine datasets (supplementary campaign over the historical archive). Missing assessments are skipped in the workflow; original candidate ranks are unchanged.

