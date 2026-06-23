import pytest
from python_service.services.observability_service import OpportunityOSObservabilityService, metrics_store

def test_observability_initialization_safety():
    # Verify initialize_langsmith_client passes safely without raising fatal Exceptions
    try:
        ok = OpportunityOSObservabilityService.initialize_langsmith_client()
        assert isinstance(ok, bool)
    except Exception as e:
        pytest.fail(f"LangSmith initializer must guard against exceptions, but raised: {e}")

def test_observability_cost_calculation():
    # Test flash model cost calculator
    cost_flash = OpportunityOSObservabilityService.get_cost_estimation(10000, 5000, "gemini-3.5-flash")
    # input: 10k * (0.075 / 1M) = 0.00075. output: 5k * (0.30 / 1M) = 0.0015. Total = 0.00225.
    assert cost_flash > 0
    assert isinstance(cost_flash, float)

    # Test pro model cost calculator
    cost_pro = OpportunityOSObservabilityService.get_cost_estimation(10000, 5000, "gemini-3.1-pro-preview")
    # input: 10k * (1.25 / 1M) = 0.0125. output: 5k * (5.00 / 1M) = 0.025. Total = 0.0375.
    assert cost_pro > cost_flash

def test_log_agent_span_and_vector_query():
    # Record starting totals
    start_runs = metrics_store.total_runs
    start_lookups = metrics_store.retrieval_queries_count

    # log an agent trace
    span_agent = OpportunityOSObservabilityService.log_agent_execution(
        agent_name="Sponsorship Agent",
        input_summary="Brand negotiation",
        output_category="SPONSORSHIP",
        elapsed_ms=350.5,
        prompt_tokens=1000,
        completion_tokens=500,
        model_name="gemini-3.5-flash"
    )
    
    assert span_agent["type"] == "agent_execution"
    assert span_agent["name"] == "Sponsorship Agent"
    assert span_agent["latency_ms"] == 350.5
    assert span_agent["usage"]["prompt_tokens"] == 1000
    assert metrics_store.total_runs == start_runs + 1

    # log a vector query trace
    span_rag = OpportunityOSObservabilityService.log_retrieval_query(
        query="Sponsorship deals in tech",
        results_count=4,
        max_similarity=0.88,
        elapsed_ms=50.2
    )

    assert span_rag["type"] == "vector_retrieval"
    assert span_rag["query"] == "Sponsorship deals in tech"
    assert span_rag["results_count"] == 4
    assert metrics_store.retrieval_queries_count == start_lookups + 1

def test_telemetry_metrics_snapshot_and_types():
    metrics = OpportunityOSObservabilityService.get_telemetry_metrics()
    
    assert "total_runs" in metrics
    assert "total_tokens" in metrics
    assert "tokens_breakdown" in metrics
    assert "estimated_cumulative_cost_usd" in metrics
    assert "retrieval_queries" in metrics
    assert "performance" in metrics
    assert "recent_spans" in metrics
    
    assert isinstance(metrics["performance"]["average_execution_latency_ms"], float)
    assert isinstance(metrics["recent_spans"], list)
