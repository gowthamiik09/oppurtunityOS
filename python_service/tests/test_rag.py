import pytest
from python_service.schemas import EmailSchema
from python_service.services.vector_db import vector_db
from python_service.services.rag_pipeline import rag_pipeline

def test_mock_embedding_generation():
    text = "Find sponsorship proposals or consulting opportunities"
    vector = vector_db.get_embedding(text)
    assert len(vector) > 0
    assert isinstance(vector, list)
    assert isinstance(vector[0], float)

def test_rag_query_with_no_contents():
    # Empty query returns list
    results = rag_pipeline.query("")
    assert len(results) == 0

def test_mock_vector_db_upsert_and_retrieve():
    emails = [
        EmailSchema(
            id="test_msg_999",
            threadId="test_thread_999",
            senderName="Sponsorship Mgr",
            senderEmail="sponsor@mag.com",
            subject="Looking for ad spots",
            body="Is there space in your newsletter? We pay $500 per slot.",
            snippet="Is there space in your newsletter?",
            date="2026-06-22T08:00:00Z",
            isRead=False,
            isRealGmail=True,
            attachments=[]
        )
    ]
    
    # Store emails
    upsert_ok = vector_db.add_emails(emails)
    assert upsert_ok is True
    
    # Executing Query
    matches = rag_pipeline.query("newsletter ad spots", limit=1)
    assert len(matches) > 0
    assert matches[0].email.id == "test_msg_999"
    assert "newsletter" in matches[0].email.body.lower()
