import pytest
from python_service.services.preprocessing import EmailPreprocessor

def test_clean_text_strips_html():
    raw_html = "<html><body><h3>Hello World</h3> <p>This is a <b>test</b>.</p></body></html>"
    cleaned = EmailPreprocessor.clean_text(raw_html)
    assert "Hello World" in cleaned
    assert "This is a test." in cleaned
    assert "<html>" not in cleaned
    assert "<b>" not in cleaned

def test_clean_text_removes_links():
    raw_text = "Check out our services at https://www.example.com for more info."
    cleaned = EmailPreprocessor.clean_text(raw_text)
    assert "[link]" in cleaned
    assert "https://" not in cleaned

def test_clean_text_collapses_whitespace():
    raw_text = "Hello \t\t  there\n\n\nWorld!"
    cleaned = EmailPreprocessor.clean_text(raw_text)
    assert cleaned == "Hello there\nWorld!"

def test_extract_sender_parts_full():
    header = "John Doe <john@example.com>"
    name, email = EmailPreprocessor.extract_sender_parts(header)
    assert name == "John Doe"
    assert email == "john@example.com"

def test_extract_sender_parts_only_email():
    header = "<jane.doe@example.com>"
    name, email = EmailPreprocessor.extract_sender_parts(header)
    assert name == "jane.doe@example.com"
    assert email == "jane.doe@example.com"

def test_extract_sender_parts_no_brackets():
    header = "support@company.com"
    name, email = EmailPreprocessor.extract_sender_parts(header)
    assert name == "support@company.com"
    assert email == "support@company.com"
