import pytest
from python_service.services.evaluation_service import OpportunityOSEvaluator, AutomatedEvaluationPipeline

def test_evaluator_faithfulness_fallback():
    contexts = ["SponsorCorp offered a 5000 dollar contract."]
    answer = "SponsorCorp offered $5000."
    
    verdict = OpportunityOSEvaluator.evaluate_faithfulness(contexts, answer)
    assert verdict.score >= 0.0
    assert len(verdict.statements) > 0
    assert len(verdict.grounded_flags) > 0

def test_evaluator_relevancy_fallback():
    query = "How much did SponsorCorp offer?"
    answer = "SponsorCorp offered $5000 based on their budget."
    
    verdict = OpportunityOSEvaluator.evaluate_relevancy(query, answer)
    assert verdict.score >= 0.0
    assert isinstance(verdict.issues_identified, list)

def test_evaluator_precision_fallback():
    query = "React engineer contractor contract"
    contexts = [
        "TechRecruit is hiring contract React engineers for 6 months.",
        "Random spam mail offering discount socks."
    ]
    
    verdict = OpportunityOSEvaluator.evaluate_precision(query, contexts)
    assert verdict.score >= 0.0
    assert len(verdict.chunk_verdicts) == len(contexts)

def test_evaluator_recall_fallback():
    query = "React engineer hiring"
    contexts = ["TechRecruit is hiring contract React engineers for 6 months."]
    
    verdict = OpportunityOSEvaluator.evaluate_recall(query, contexts)
    assert verdict.score >= 0.0
    assert len(verdict.required_points) > 0

def test_evaluator_hallucination_fallback():
    contexts = ["TechRecruit context notes."]
    answer = "Answer without hallucinating."
    
    verdict = OpportunityOSEvaluator.evaluate_hallucination(contexts, answer)
    assert verdict.score >= 0.0
    assert isinstance(verdict.contradictions, list)

def test_evaluate_all_compound():
    query = "Newsletter ad sponsor"
    contexts = ["TechCorp will pay $1500 for high quality newsletter ad sponsorships."]
    answer = "TechCorp is interested in sponsor deals worth $1500 per month."
    
    response = OpportunityOSEvaluator.evaluate_all(query, contexts, answer)
    assert response.query == query
    assert response.contexts == contexts
    assert response.answer == answer
    assert 0.0 <= response.average_score <= 1.0

def test_automated_evaluation_pipeline():
    res = AutomatedEvaluationPipeline.run_on_golden_dataset()
    assert res["pipeline_status"] == "COMPLETED"
    assert "summary" in res
    assert "details" in res
    assert res["summary"]["total_test_cases_evaluated"] > 0
    assert res["summary"]["systemic_index_score"] >= 0.0
