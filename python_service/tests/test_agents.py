import pytest
from python_service.schemas import EmailSchema, AnalyzeEmailResponse
from python_service.services.agent_service import AgentService, call_gemini_structured, SupervisorExtraction

def test_heuristic_supervisor_fallback():
    # Test sponsorship detection heuristics
    email_sponsorship = EmailSchema(
        id="test_msg_collab",
        threadId="thread_collab",
        senderName="Collab Mgr",
        senderEmail="brands@growth.com",
        subject="Sponsorship collaboration proposal",
        body="We are looking for long term partnership and sponsorship on your channel.",
        snippet="Sponsorship proposal",
        date="2026-06-22T10:00:00Z",
        attachments=[]
    )
    
    # Analyze
    result: AnalyzeEmailResponse = AgentService.analyze_email_with_langgraph(email_sponsorship)
    
    # Assert
    assert result.emailId == "test_msg_collab"
    assert result.category == "SPONSORSHIP"
    assert result.importanceScore >= 75
    assert result.urgency in ["HIGH", "MEDIUM", "LOW"]
    assert len(result.agentSteps) >= 2 # Supervisor + Specialized + Copywriter
    assert any(step.agent == "Supervisor Agent" for step in result.agentSteps)
    assert any(step.agent == "Sponsorship Agent" for step in result.agentSteps)

def test_heuristic_finance_fallback():
    # Test invoice detection heuristics
    email_finance = EmailSchema(
        id="test_msg_finance",
        threadId="thread_finance",
        senderName="Accounting Team",
        senderEmail="billing@server.com",
        subject="Outstanding Invoice #4852",
        body="Please pay your unpaid balance of $485.50 through paypal.",
        snippet="Please pay your unpaid balance",
        date="2026-06-22T10:00:00Z",
        attachments=[]
    )
    
    # Analyze
    result = AgentService.analyze_email_with_langgraph(email_finance)
    
    assert result.category == "FINANCE"
    assert result.importanceScore >= 80
    assert result.sentiment == "NEGATIVE"
    assert result.finance is not None
    assert result.finance.invoice_amount == 485.50

def test_heuristic_spam_fallback():
    # Test spam heuristics
    email_spam = EmailSchema(
        id="test_msg_spam",
        threadId="thread_spam",
        senderName="Spammer Pros",
        senderEmail="get_rich@scam.com",
        subject="Double your passive income today!",
        body="Buy now our cryptocurrency casino shares!",
        snippet="Double your income today!",
        date="2026-06-22T10:00:00Z",
        attachments=[]
    )
    
    # Analyze
    result = AgentService.analyze_email_with_langgraph(email_spam)
    
    assert result.category == "SPAM"
    assert result.spam is not None
    assert result.spam.is_spam is True
