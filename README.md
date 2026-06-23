# OpportunityOS: AI Opportunity Intelligence Platform

OpportunityOS is a production-quality, enterprise-grade multi-agent AI pipeline that extracts actionable, high-value opportunities (sponsorships, React freelance consultancies, recruiter bids) from incoming inbox clutter.

Phase 7 introduces advanced evaluation pipelines, telemetry observability tracking, containerized orchestration, system metrics, automated CI pipelines, and multi-service deployment topologies.

---

## Architecture Topology & Data Flow

```
                                  ┌────────────────────────┐
                                  │   Prometheus Scraper   │◄─────────┐
                                  └──────────┬─────────────┘          │
                                             │ Pulls plaintext        │
                                             ▼ Metrics                │
 ┌─────────────────┐             ┌────────────────────────┐           │
 │  React Browser  │◄───────────►│  Node.js Ingress GW    │           │
 │    Dashboard    │   JSON API  │     (Port 3000)        │           │
 └─────────────────┘             └───────────┬────────────┘           │
                                             │                        │
                                             │ Delegates when         │ [Metrics: /metrics]
                                             │ Online                 │ [Observability Data: /api/observability/metrics]
                                             ▼                        │
                                 ┌────────────────────────┐           │
                                 │   FastAPI Python SVC   │───────────┘
                                 │      (Port 8000)       │
                                 └───────────┬────────────┘
                                             │
                       ┌─────────────────────┴─────────────────────┐
                       ▼                                           ▼
          ┌────────────────────────┐                  ┌────────────────────────┐
          │  LangGraph StateGraph  │                  │   Evaluation Hub       │
          ├────────────────────────┤                  ├────────────────────────┤
          │ - Supervisor Agent     │                  │ - RAGAS & DeepEval     │
          │ - Sponsorship Extractor│                  │ - Faithfulness Judge   │
          │ - Recruiter Analyst    │                  │ - Relevancy Judge      │
          │ - Freelance Screener   │                  │ - Precision Judge      │
          │ - Finance Processing   │                  │ - Recall Judge         │
          │ - Copywriter Draft Node│                  │ - Hallucination Safety │
          └────────────┬───────────┘                  └────────────────────────┘
                       │
                       ▼
          ┌────────────────────────┐
          │  Chroma DB Vector Store│
          │ (Sentence-Transformers)│
          └────────────────────────┘
```

---

## Detailed Directory Tree

```
├── .github/
│   └── workflows/
│       └── main.yml            # GitHub Actions CI (Lints, builds, runs Pytest with coverage)
├── python_service/
│   ├── Dockerfile              # Slim container deployment file for Python FastAPI
│   ├── main.py                 # FastAPI Web API with Metrics, Observability, and RAG routes
│   ├── config.py               # Python configuration setup loader with logging formats
│   ├── requirements.txt        # Python external library list
│   ├── schemas.py              # Pydantic data schemas representing emails and agents
│   ├── services/
│   │   ├── __init__.py
│   │   ├── agent_network.py    # LangGraph state workflow graphs
│   │   ├── agent_service.py    # Generative AI gateway client
│   │   ├── evaluation_service.py # RAGAS & DeepEval mock LLM-as-a-judge core
│   │   ├── gmail_service.py    # Google Workspace API communication layers
│   │   ├── observability_service.py # Core telemetry logging, token cost tracking, and metrics
│   │   ├── preprocessing.py    # HTML text sanitization and parsing controls
│   │   ├── rag_pipeline.py     # Chromadb query matching interface
│   │   └── vector_db.py        # SQLite/Chroma Vector store controller
│   └── tests/
│       ├── __init__.py
│       ├── test_agents.py      # Multi-agent graph state tests
│       ├── test_evaluation.py  # Unit pytest assertions on evaluation judges
│       ├── test_observability.py # Unit pytest assertions on telemetry loggers
│       ├── test_preprocessing.py # Email formatting and regex tests
│       └── test_rag.py         # Vector similarity and lookup queries tests
├── data/
│   └── db.json                 # Local JSON-based Persistent Database storage
├── src/
│   ├── backend/
│   │   ├── routers/
│   │   │   └── opportunity.ts  # Express API router and endpoints
│   │   ├── services/
│   │   │   ├── agentEngine.ts  # Express fallback AI engine
│   │   │   ├── gmailService.ts # Local OAuth and fetch utilities
│   │   │   ├── memoryService.ts# Learned preference memory and feedback weighting
│   │   │   └── ragEngine.ts    # local hybrid cosine vector fallback
│   │   └── db.ts               # Local filesystem persistent database connector
│   ├── components/             # Custom visual dashboard parts (Lucide-react UI styling)
│   │   ├── EmailDashboard.tsx
│   │   ├── OpportunityRanking.tsx
│   │   ├── SemanticSearch.tsx
│   │   ├── SettingsPanel.tsx
│   │   └── HomeDashboard.tsx
│   ├── App.tsx                 # Client main root component and navigation router
│   ├── types.ts                # App typescript interfaces
│   ├── index.css               # Global tailwind integrations and Google Fonts imports
│   └── main.tsx                # Client ignition hook
├── server.ts                   # Root Express Gateway hosting React bundle and API routes
├── docker-compose.yml          # Multicontainer coordinator mounting Node and Python networks
├── Dockerfile                  # Core Node-gateway compilation stage Dockerfile
├── .env.example                # Unified environmental description setup
├── tsconfig.json               # typescript rules
└── vite.config.ts              # Vite bundle bundler
```

---

## 1. Advanced Evaluation Suite (RAGAS & DeepEval)

OpportunityOS embeds structured **LLM-as-a-Judge** scoring routines inside `/python_service/services/evaluation_service.py`. These metrics extract logical parameters output by active agent workflows:

1. **Faithfulness**: Counts specific claims in the generated content and verifies if they are fully grounded in the retrieved email body snippet context.
2. **Answer Relevancy**: Evaluates how contextually relevant and focused the generated copy draft is to user query parameters.
3. **Context Precision**: Rates if retrieved vector contexts are optimally ordered with relevant items prioritized at high index levels.
4. **Context Recall**: Verifies that retrieved text extracts contain all critical thematic components of queries.
5. **Hallucination Detection**: Performs a critical safety audit scanning for contradictions, ungrounded figures, or made-up details.

### Core Evaluation API Endpoints
* **`POST /api/eval/single`**: Evaluates individual responses against query and context text arrays.
* **`POST /api/eval/run`**: Executes the evaluation suite against designated golden test sets.

---

## 2. Telemetry, Observability, and Micro-Metrics

### Observability Features
Mapped inside `/python_service/services/observability_service.py`, the system is fully instrumented to record:
* **Spans and Traces**: Records custom, timestamped dictionary payloads recording agent type, input metadata summary, and operational outputs.
* **Resource Footprint**: Programmatically processes cumulative token sizes (Prompt + Generation) and converts them into cumulative operational cost estimates in USD.
* **Latency Profiling**: Tracks average performance speeds across vector DB fetches, similarity calculations, and graph routing times.
* **LangSmith Coupling**: Tracing hooks are ready to sync to the public LangSmith dashboard simply by enabling the custom environment triggers in the `.env` settings.

### Prometheus API Instrumentation
The platform exposes production monitoring channels out-of-the-box:
* **`GET /api/observability/metrics`**: Standard JSON summary detailing active execution statistics and cumulative expenditures.
* **`GET /metrics`**: **Prometheus Plaintext Exporter Endpoint** formatted for scrapers. Exposes metrics like:
  ```text
  opportunityos_pipeline_runs_total 12
  opportunityos_tokens_consumed_total 8400
  opportunityos_estimated_cost_usd_total 0.0031500
  opportunityos_vector_search_lookups_total 5
  opportunityos_average_latency_ms 315.2
  ```

---

## 3. DevOps & Container Configuration

### Single Command Orchestration
The global container coordinates local execution boundaries:
```bash
# Build and run the React/Node and Python service together
docker-compose up --build
```
This boots:
1. `opportunity_node_gateway` on **Port 3000**
2. `opportunity_python_pipeline` on **Port 8000**
3. Mapped named volumes keeping local Chroma data pools persistent.

### Automated CI Pipeline (GitHub Actions)
Triggered on and pushes to `main` and `master`, the workflow executes:
* Linting static inspection across JavaScript/TypeScript elements.
* Vite compilation steps creating optimized output assets inside `/dist`.
* Linting static style analysis on python files.
* **Pytest Automation Pipeline** with code coverage reporting, saving coverage reports as downloadable files.

---

## 4. Local Developer Installation

To launch developer configurations with live-rebuild components:

### Backend Express Ingress & React Assets
```bash
# In the project root directory:
npm install
npm run dev
```
Bound to **`http://localhost:3000`**.

### Python LangGraph & Semantic Search Service
```bash
# Set up a Python Virtual Environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install package definitions
pip install -r python_service/requirements.txt

# Start local ASGI development hosting
python python_service/main.py
```
Bound to **`http://localhost:8000`**.

---

## 5. Multi-Service Production Deployment Guide

When taking OpportunityOS live into production, configure the following settings:

### Frontend Hosting (Vercel)
The React client can execute as an SPA entirely. For standalone client setups:
1. Push to GitHub and link to Vercel.
2. Build command: `npm run build`. Output Directory: `dist`.
3. Configure the environment variables `VITE_API_URL` targeting your live Node/Python backend API URLs.

### Backend Hosting (Railway or Render)
1. Link your branch to Railway or Render.
2. Select standard Docker deployments (both the global root Dockerfile and `/python_service/Dockerfile` build with zero errors).
3. For Python service Web Services: Use start command `uvicorn main:app --host 0.0.0.0 --port $PORT`.

### Database Configuration (PostgreSQL)
OpportunityOS supports SQL persistence via Drizzle ORM:
1. Provision standard PostgreSQL (Supabase, Railway SQL, or Google Cloud SQL).
2. Save credentials in `.env` variables (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`).
3. Run schema migrations automatically to construct indexed tabular boundaries.
