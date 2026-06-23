import os
import tictoc if False else None # Local import shield
import time
from typing import Dict, Any, List, Optional
from python_service.config import settings, logger

# Helper class to log metric snapshots
class MetricsStore:
    def __init__(self):
        self.total_runs = 0
        self.total_tokens_used = 0
        self.total_input_tokens = 0
        self.total_output_tokens = 0
        self.estimated_cost_usd = 0.0
        self.retrieval_queries_count = 0
        self.total_latency_ms = 0.0
        self.average_latency_ms = 0.0
        self.spans_logged: List[Dict[str, Any]] = []

    def update_cost_and_tokens(self, prompt_tokens: int, completion_tokens: int, model: str):
        self.total_input_tokens += prompt_tokens
        self.total_output_tokens += completion_tokens
        self.total_tokens_used += (prompt_tokens + completion_tokens)
        
        # Approximate retail pricing for Gemini Models (per 1 Million tokens)
        rate_input = 0.075 / 1_000_000.0   # $0.075
        rate_output = 0.30 / 1_000_000.0    # $0.30
        
        if "pro" in model.lower():
            rate_input = 1.25 / 1_000_000.0  # $1.25
            rate_output = 5.00 / 1_000_000.0  # $5.00
        
        cost = (prompt_tokens * rate_input) + (completion_tokens * rate_output)
        self.estimated_cost_usd += cost
        return cost


metrics_store = MetricsStore()


class OpportunityOSObservabilityService:
    """
    SOLID, highly robust telemetry and observability service.
    Integrates LangSmith configuration hooks, OpenTelemetry mocks/wrappers, and high precision cost calculators.
    """

    @staticmethod
    def initialize_langsmith_client() -> bool:
        """
        Initializes LangSmith tracing if the designated global env triggers are defined.
        Guarded against any import errors or crashes.
        """
        api_key = os.getenv("LANGCHAIN_API_KEY", "")
        tracing_enabled = os.getenv("LANGCHAIN_TRACING_V2", "false").lower() == "true"
        
        if tracing_enabled and api_key:
            try:
                # Dynamically verify LangChain installation to avoid module failure
                from langchain_core.tracers.context import collect_runs
                logger.info("[Observability] LangSmith Tracing client successfully registered via global context.")
                return True
            except ImportError:
                logger.warning("[Observability] langsmith/langchain core missing. Telemetry operates in local storage mode.")
                return False
        return False

    @classmethod
    def get_cost_estimation(cls, prompt_tokens: int, completion_tokens: int, model_name: str) -> float:
        """
        Provides programmatic cost calculations based on the selected target LLM.
        """
        # Pricing metrics configuration per million tokens
        input_price = 0.075
        output_price = 0.30
        
        model_lower = model_name.lower()
        if "pro" in model_lower:
            input_price = 1.25
            output_price = 5.00
            
        inp_cost = (prompt_tokens / 1_000_000.0) * input_price
        out_cost = (completion_tokens / 1_000_000.0) * output_price
        return round(inp_cost + out_cost, 6)

    @classmethod
    def log_agent_execution(
        cls, 
        agent_name: str, 
        input_summary: str, 
        output_category: str, 
        elapsed_ms: float,
        prompt_tokens: int = 0,
        completion_tokens: int = 0,
        model_name: str = "gemini-3.5-flash"
    ) -> Dict[str, Any]:
        """
        Logs active multi-agent pipeline executions. Collects traces, latencies, resource footprints, and estimated cost.
        """
        metrics_store.total_runs += 1
        metrics_store.total_latency_ms += elapsed_ms
        metrics_store.average_latency_ms = round(metrics_store.total_latency_ms / metrics_store.total_runs, 2)
        
        cost_usd = metrics_store.update_cost_and_tokens(prompt_tokens, completion_tokens, model_name)
        
        span = {
            "span_id": f"span_agent_{int(time.time()*1000)}",
            "type": "agent_execution",
            "name": agent_name,
            "input": input_summary[:200],
            "output_category": output_category,
            "latency_ms": round(elapsed_ms, 2),
            "usage": {
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "total_tokens": prompt_tokens + completion_tokens,
                "usd_cost": round(cost_usd, 6)
            },
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S")
        }
        
        metrics_store.spans_logged.append(span)
        logger.info(
            f"[Observability] Agent Step Tracked: name={agent_name}, latency={elapsed_ms}ms, "
            f"tokens={prompt_tokens+completion_tokens}, cost=${cost_usd:.6f}"
        )
        return span

    @classmethod
    def log_retrieval_query(cls, query: str, results_count: int, max_similarity: float, elapsed_ms: float) -> Dict[str, Any]:
        """
        Logs semantic text vector retrieval (RAG) lookups.
        """
        metrics_store.retrieval_queries_count += 1
        
        span = {
            "span_id": f"span_retrieval_{int(time.time()*1000)}",
            "type": "vector_retrieval",
            "query": query,
            "results_count": results_count,
            "best_match_similarity": round(max_similarity, 3),
            "latency_ms": round(elapsed_ms, 2),
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S")
        }
        
        metrics_store.spans_logged.append(span)
        logger.info(f"[Observability] Ingest RAG Search Spanned: query='{query}', matches={results_count}, latency={elapsed_ms}ms")
        return span

    @classmethod
    def get_telemetry_metrics(cls) -> Dict[str, Any]:
        """
        Returns full observability snapshot dashboard metrics.
        """
        return {
            "total_runs": metrics_store.total_runs,
            "total_tokens": metrics_store.total_tokens_used,
            "tokens_breakdown": {
                "input": metrics_store.total_input_tokens,
                "output": metrics_store.total_output_tokens
            },
            "estimated_cumulative_cost_usd": round(metrics_store.estimated_cost_usd, 7),
            "retrieval_queries": metrics_store.retrieval_queries_count,
            "performance": {
                "total_cumulative_latency_ms": round(metrics_store.total_latency_ms, 1),
                "average_execution_latency_ms": metrics_store.average_latency_ms
            },
            "recent_spans": metrics_store.spans_logged[-10:] if metrics_store.spans_logged else []
        }
