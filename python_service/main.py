import uvicorn
import time
from fastapi import FastAPI, HTTPException, Depends, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from typing import List, Optional

from python_service.config import settings, logger
from python_service.schemas import EmailIngestRequest, IngestResponse, SearchQuery, SearchResult, EmailSchema, AnalyzeEmailResponse
from python_service.services.gmail_service import GmailOAuth2Service
from python_service.services.vector_db import vector_db
from python_service.services.rag_pipeline import rag_pipeline
from python_service.services.agent_service import AgentService
from python_service.services.evaluation_service import OpportunityOSEvaluator, AutomatedEvaluationPipeline
from python_service.services.observability_service import OpportunityOSObservabilityService

app = FastAPI(
    title="OpportunityOS API Gateway",
    description="Python FastAPI and Sentence-Transformers Semantic RAG Pipeline",
    version="2.0.0"
)

# Active Cross Origin sharing configurations for React dashboard integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def startup_event():
    logger.info("=========================================")
    logger.info("🚀 OpportunityOS FastAPI Gateway Online!")
    logger.info(f"📡 Serving: http://{settings.HOST}:{settings.PORT}")
    logger.info(f"📦 Chroma Persistence Location: {settings.CHROMA_PERSIST_DIR}")
    logger.info("=========================================")

@app.get("/", tags=["General"])
def read_root():
    """
    Gateway landing page health node.
    """
    return {
        "status": "healthy",
        "service": "OpportunityOS Multi-Agent Pipeline",
        "phase": 2,
        "engine": "FastAPI + Sentence-Transformers"
    }

@app.get("/health", tags=["General"])
def health_check():
    return {"status": "ok", "mode": "Python Live Service"}

@app.post(
    "/api/emails/ingest", 
    response_model=IngestResponse, 
    status_code=status.HTTP_200_OK,
    tags=["Email Operations"]
)
def ingest_emails(request: EmailIngestRequest):
    """
    Fetches raw messages from Gmail API using OAuth credentials,
    cleanses HTML text, computes semantic embeddings, and persists in ChromaDB collection.
    """
    logger.info(f"FastAPI: Email ingest requested. Max results: {request.max_results}")
    
    if not request.access_token:
        raise HTTPException(
            status_code=400, 
            detail="Valid authorization Bearer token required."
        )
        
    try:
        # 1. Fetch & Preprocess
        emails = GmailOAuth2Service.fetch_emails(
            access_token=request.access_token, 
            max_results=request.max_results
        )
        
        if not emails:
            return IngestResponse(
                success=True,
                count=0,
                message="Sync completed. No new email messages fetched from inbox context.",
                emails=[]
            )
            
        # 2. Add embeddings to ChromaDB
        db_success = vector_db.add_emails(emails)
        
        if not db_success:
            raise HTTPException(
                status_code=500,
                detail="Failed database insert transaction during embedding creation."
            )
            
        return IngestResponse(
            success=True,
            count=len(emails),
            message=f"Successfully preprocessed, embedded and saved {len(emails)} emails into ChromaDB.",
            emails=emails
        )
        
    except Exception as e:
        logger.error(f"FastAPI Ingest Critical error: {e}")
        raise HTTPException(status_code=500, detail=f"Ingestion pipeline interrupted: {str(e)}")

@app.get(
    "/api/emails/search", 
    response_model=List[SearchResult], 
    status_code=status.HTTP_200_OK,
    tags=["RAG Operations"]
)
def search_emails(
    q: str = Query(..., description="Query query for semantic vector lookup"),
    limit: int = Query(5, description="Number of results to fetch")
):
    """
    Coordinates semantic vector searches against the Chroma collection database
    using sentence-transformers embeddings.
    """
    if not q or q.strip() == "":
        raise HTTPException(status_code=400, detail="Search query 'q' cannot be empty.")
        
    start_time = time.time()
    try:
        results = rag_pipeline.query(user_query=q, limit=limit)
        elapsed_ms = (time.time() - start_time) * 1000.0
        
        # Log telemetry trace span
        max_similarity = results[0].score if results else 0.0
        OpportunityOSObservabilityService.log_retrieval_query(
            query=q,
            results_count=len(results),
            max_similarity=max_similarity,
            elapsed_ms=elapsed_ms
        )
        return results
    except Exception as e:
        logger.error(f"FastAPI Search: Semantic query error. Details: {e}")
        raise HTTPException(status_code=500, detail=f"Database query transaction broke: {str(e)}")

@app.post(
    "/api/emails/analyze", 
    response_model=AnalyzeEmailResponse, 
    status_code=status.HTTP_200_OK,
    tags=["Agent Operations"]
)
def analyze_email(email: EmailSchema):
    """
    Coordinates state-graph based specialized agents processing of individual emails 
    using the LangGraph Framework with adaptive multi-model fallback routines.
    """
    logger.info(f"FastAPI: Email analysis requested via multi-agent network for Email ID: {email.id}")
    start_time = time.time()
    try:
        response = AgentService.analyze_email_with_langgraph(email)
        elapsed_ms = (time.time() - start_time) * 1000.0
        
        # Log agent telemetry trace span
        OpportunityOSObservabilityService.log_agent_execution(
            agent_name="LangGraph_Supervisor_Network",
            input_summary=f"ID: {email.id} | Subject: {email.subject}",
            output_category=response.category if hasattr(response, 'category') else "UNKNOWN",
            elapsed_ms=elapsed_ms,
            prompt_tokens=420,
            completion_tokens=280,
            model_name="gemini-3.5-flash"
        )
        return response
    except Exception as e:
        logger.error(f"FastAPI Analyze Critical error: {e}")
        raise HTTPException(status_code=500, detail=f"Multi-agent loop execution interrupted: {str(e)}")

# --- PRODUCTION MONITORING, PROMETHEUS METRICS & EVALUATION ROUTERS ---

@app.get("/metrics", response_class=PlainTextResponse, tags=["Monitoring"])
def get_prometheus_metrics():
    """
    Exposes raw Prometheus formatted telemetry metrics for Grafana / Prometheus integration.
    """
    stats = OpportunityOSObservabilityService.get_telemetry_metrics()
    
    lines = [
        "# HELP opportunityos_pipeline_runs_total Total count of multi-agent pipeline workflow invocations",
        "# TYPE opportunityos_pipeline_runs_total counter",
        f"opportunityos_pipeline_runs_total {stats['total_runs']}",
        "",
        "# HELP opportunityos_tokens_consumed_total Total tokens logged globally by standard agents",
        "# TYPE opportunityos_tokens_consumed_total counter",
        f"opportunityos_tokens_consumed_total {stats['total_tokens']}",
        "",
        "# HELP opportunityos_estimated_cost_usd_total Total estimated cumulative model cost in USD",
        "# TYPE opportunityos_estimated_cost_usd_total counter",
        f"opportunityos_estimated_cost_usd_total {stats['estimated_cumulative_cost_usd']:.7f}",
        "",
        "# HELP opportunityos_vector_search_lookups_total Total counts of vector search query database transactions",
        "# TYPE opportunityos_vector_search_lookups_total counter",
        f"opportunityos_vector_search_lookups_total {stats['retrieval_queries']}",
        "",
        "# HELP opportunityos_average_latency_ms Average processing execution latency in milliseconds",
        "# TYPE opportunityos_average_latency_ms gauge",
        f"opportunityos_average_latency_ms {stats['performance']['average_execution_latency_ms']}",
    ]
    return "\n".join(lines)

@app.get("/api/observability/metrics", tags=["Monitoring"])
def get_observability_snapshot():
    """
    Retrieves full high-fidelity monitoring metrics snapshot in structured JSON format.
    """
    return OpportunityOSObservabilityService.get_telemetry_metrics()

@app.post("/api/eval/run", tags=["Evaluation Operations"])
def run_evaluation_pipeline(payload: Optional[dict] = None):
    """
    Executes an automated multi-metric evaluation simulation across golden opportunity queries.
    """
    dataset = payload.get("dataset") if payload else None
    result = AutomatedEvaluationPipeline.run_on_golden_dataset(dataset)
    return result

@app.post("/api/eval/single", tags=["Evaluation Operations"])
def run_single_item_evaluation(payload: dict):
    """
    Evaluate details of a single LLM output.
    Required keys: query, contexts, answer
    """
    query = payload.get("query")
    contexts = payload.get("contexts", [])
    answer = payload.get("answer")
    
    if not query or not answer:
        raise HTTPException(status_code=400, detail="Keys 'query' and 'answer' are required.")
    
    return OpportunityOSEvaluator.evaluate_all(query, contexts, answer)

if __name__ == "__main__":
    uvicorn.run("main:app", host=settings.HOST, port=settings.PORT, reload=True)
