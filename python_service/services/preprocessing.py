import re
from bs4 import BeautifulSoup
from python_service.config import logger

class EmailPreprocessor:
    """
    Cleans and standardizes raw email content before feeding into sentence-transformers models.
    """
    
    @staticmethod
    def clean_text(raw_html_or_text: str) -> str:
        """
        Strips HTML tags, removes links, corrects common escapes, and normalizes whitespaces.
        Follows SOLID single responsibility rules.
        """
        if not raw_html_or_text:
            return ""
            
        try:
            # 1. Use BeautifulSoup to remove markup tags recursively
            # Avoid using regex for HTML parse as it breaks on unclosed structures
            soup = BeautifulSoup(raw_html_or_text, "html.parser")
            text = soup.get_text(separator=" ")
            
            # 2. Extract links and clean up trailing spaces/tabs
            text = re.sub(r'https?://\S+|www\.\S+', '[link]', text)
            
            # 3. Handle specific escape sequences or duplicate characters
            text = text.replace("&nbsp;", " ")
            text = text.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")
            
            # 4. Collapse duplicate newlines and white carriage spaces
            text = re.sub(r'\n+', '\n', text)
            text = re.sub(r'[ \t]+', ' ', text)
            
            return text.strip()
            
        except Exception as e:
            logger.error(f"Preprocessor: Failed to clean email payload. Reverting to basic regex regex pattern. Error: {e}")
            # Fallback patterns
            cleaned = re.sub(r'<[^>]+>', ' ', raw_html_or_text)
            cleaned = re.sub(r'\s+', ' ', cleaned)
            return cleaned.strip()

    @staticmethod
    def extract_sender_parts(from_header: str) -> tuple[str, str]:
        """
        Parses Header From field into structured name and email addresses.
        Example: "John Doe <john@doe.com>" -> ("John Doe", "john@doe.com")
        """
        if not from_header:
            return "Unknown Sender", "unknown@sender.com"
            
        email_regex = r'<([^>]+)>'
        match = re.search(email_regex, from_header)
        
        if match:
            sender_email = match.group(1).strip()
            sender_name = from_header.replace(match.group(0), "").replace('"', '').strip()
            if not sender_name:
                sender_name = sender_email
            return sender_name, sender_email
        else:
            cleaned = from_header.replace('"', '').strip()
            return cleaned, cleaned
