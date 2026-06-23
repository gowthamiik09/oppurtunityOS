from pydantic import BaseModel, Field
from typing import List, Optional, Any
from datetime import datetime

class AttachmentSchema(BaseModel):
    name: str
    mimeType: str
    sizeKb: int

class EmailSchema(BaseModel):
    id: str = Field(..., description="Unique message or email identifier")
    threadId: str = Field(..., description="Gmail thread identifier")
    senderName: str = Field(..., description="Display name of sender")
    senderEmail: str = Field(..., description="Email address of sender")
    subject: str = Field("", description="Email subject")
    body: str = Field("", description="Preprocessed email plain text body")
    snippet: str = Field("", description="Short preview snippet")
    date: str = Field(..., description="ISO 8601 formatted date of reception")
    isRead: bool = Field(True, description="Whether email is marked as read")
    isRealGmail: bool = Field(True, description="Indicates if source resides on Google Workspace")
    attachments: List[AttachmentSchema] = Field(default_factory=list)

class OpportunitySchema(BaseModel):
    id: str
    emailId: str
    category: str
    importanceScore: int
    urgency: str
    reasoning: str
    actionRecommendation: Optional[str] = None
    status: str = "UNREAD"

class EmailIngestRequest(BaseModel):
    access_token: str = Field(..., description="OAuth2 Google API access token")
    max_results: Optional[int] = Field(10, description="Max emails to fetch")

class IngestResponse(BaseModel):
    success: bool
    count: int
    message: str
    emails: List[EmailSchema]

class SearchQuery(BaseModel):
    query: str = Field(..., description="Semantic search terms")
    limit: Optional[int] = Field(5, description="Max matching documents to return")

class SearchResult(BaseModel):
    email: EmailSchema
    score: float = Field(..., description="Cosine similarity confidence score")
    matched_chunks: List[str] = Field(default_factory=list, description="Specific sentence-transformers retrieved blocks")

# --- PHASE 3: STRUCTURED MULTI-AGENT EXTRACTION MODELS ---

class SponsorshipDetails(BaseModel):
    company_name: str = Field(default="N/A", description="Name of the company offering sponsorship")
    collaboration_type: str = Field(default="Sponsorship", description="Type of collaboration (e.g. video integration, dedicated, newsletter, post)")
    deliverables: List[str] = Field(default_factory=list, description="Deliverables requested by the company")
    deadline: Optional[str] = Field(None, description="Collaboration deadline if specified")
    importance_score: int = Field(default=5, description="Expert evaluated importance score (1 to 10)")

class ClientDetails(BaseModel):
    project_requirements: str = Field(default="N/A", description="Underlying client engineering or consulting specifications")
    budget: Optional[str] = Field(None, description="Financial budget or project budget details")
    deadline: Optional[str] = Field(None, description="Proposed deadline or shipping expectation")
    project_type: str = Field(default="Consulting", description="Type of freelance contract (e.g. mobile app, web development, consulting, audit)")

class RecruiterDetails(BaseModel):
    company: str = Field(default="N/A", description="Company looking to hire")
    role: str = Field(default="Software Engineer", description="Matching title, language stack, or job title")
    interview_details: Optional[str] = Field(None, description="Details of steps, screening, or recruiter conversation details")
    urgency: str = Field(default="MEDIUM", description="Inferred urgency level: HIGH, MEDIUM, or LOW")

class FinanceDetails(BaseModel):
    invoice_amount: Optional[float] = Field(None, description="Total amount due listed in invoice")
    payment_status: str = Field(default="UNPAID", description="Payment status: PAID, UNPAID, OVERDUE, or DISPUTED")
    due_dates: Optional[str] = Field(None, description="Associated payment due date if requested")

class SpamDetails(BaseModel):
    is_spam: bool = Field(default=True, description="Indicating whether this is spam or low priority promotion")
    spam_type: str = Field(default="Promotion", description="Spam sub-classification: Promotion, Newsletter, Cold Lead, Phishing")
    reason: str = Field(default="", description="Detailed reason for spam rating")

class SupervisorExtraction(BaseModel):
    category: str = Field(..., description="SPONSORSHIP | CLIENT | RECRUITER | FINANCE | SPAM | OTHER")
    importance_score: int = Field(..., description="relevance score from 0 to 100")
    urgency: str = Field(..., description="HIGH | MEDIUM | LOW urgency")
    summary: str = Field(..., description="One-sentence high-impact overview of what is requested")
    sentiment: str = Field(default="NEUTRAL", description="Sentiment of the email text: POSITIVE | NEGATIVE | NEUTRAL")
    action_recommendation: str = Field(..., description="A concrete next step recommendation")

class AgentStepTrace(BaseModel):
    agent: str
    action: str
    status: str
    result: str
    timestamp: str

class AnalyzeEmailResponse(BaseModel):
    emailId: str
    category: str
    importanceScore: int
    urgency: str
    summary: str
    sentiment: str = "NEUTRAL"
    actionRecommendation: str
    autoReplyDraft: Optional[str] = None
    analyzedAt: str
    agentSteps: List[AgentStepTrace] = Field(default_factory=list)
    status: str = "NEW"
    
    # Extractions
    sponsorship: Optional[SponsorshipDetails] = None
    client: Optional[ClientDetails] = None
    recruiter: Optional[RecruiterDetails] = None
    finance: Optional[FinanceDetails] = None
    spam: Optional[SpamDetails] = None
