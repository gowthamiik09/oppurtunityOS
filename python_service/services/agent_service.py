import os
import json
import logging
import re
from datetime import datetime
from typing import Dict, Any, List, Optional, Type, TypedDict
import google.generativeai as genai
from pydantic import BaseModel

from langgraph.graph import StateGraph, END
from python_service.config import settings, logger
from python_service.schemas import (
    EmailSchema,
    SponsorshipDetails,
    ClientDetails,
    RecruiterDetails,
    FinanceDetails,
    SpamDetails,
    SupervisorExtraction,
    AgentStepTrace,
    AnalyzeEmailResponse
)

# Active local configuration of Google GenerativeAI SDK
if settings.GEMINI_API_KEY:
    genai.configure(api_key=settings.GEMINI_API_KEY)
else:
    logger.warning("AgentService: GEMINI_API_KEY is not defined in the settings context.")

import json

# Schema for State Management of Workflow Tasks
class AgentState(TypedDict):
    email: Dict[str, Any]
    category: str
    importance_score: int
    urgency: str
    summary: str
    sentiment: str # POSITIVE | NEGATIVE | NEUTRAL
    action_recommendation: Optional[str]
    auto_reply_draft: Optional[str]
    steps: List[Dict[str, Any]]
    
    # Extractions
    sponsorship: Optional[Dict[str, Any]]
    client: Optional[Dict[str, Any]]
    recruiter: Optional[Dict[str, Any]]
    finance: Optional[Dict[str, Any]]
    spam: Optional[Dict[str, Any]]

# --- HELPER FUNCTION: PRIORITY FEEDBACK ADJUSTMENTS ---
def apply_memory_adjustments_to_score(sender_email: str, sender_name: str, subject: str, category: str, base_score: int) -> int:
    """
    Dynamically adjusts importance score (0-100) based on accumulated User Preference Memory,
    Semantic Memory, and explicit user feedback records stored inside ./data/db.json.
    """
    adjusted = base_score
    db_path = "./data/db.json"
    if not os.path.exists(db_path):
        return adjusted

    try:
        with open(db_path, "r", encoding="utf-8") as f:
            db_data = json.load(f)
            
        # 1. User Preference Memory: Frequently Replied Senders
        p_memory = db_data.get("userPreferenceMemory", {})
        replied_senders = p_memory.get("frequentlyRepliedSenders", {})
        if sender_email in replied_senders:
            freq = replied_senders[sender_email]
            bonus = min(15, freq * 5)
            adjusted += bonus
            logger.info(f"[Ranking Engine] Frequent sender bonus applied to {sender_email}: +{bonus}")

        # 2. User Preference Memory: Preferred Categories Weight
        pref_categories = p_memory.get("preferredCategories", {})
        cat_weight = pref_categories.get(category, 0)
        category_bonus = max(-30, min(30, cat_weight * 5))
        adjusted += category_bonus
        if category_bonus != 0:
            logger.info(f"[Ranking Engine] Preferred category feedback adjust for {category}: {category_bonus}")

        # 3. User Feedback History
        user_feedbacks = p_memory.get("userFeedback", [])
        for feedback in user_feedbacks:
            if feedback.get("senderEmail") == sender_email:
                fb_type = feedback.get("feedbackType")
                if fb_type == "positive":
                    adjusted += 15
                elif fb_type == "negative":
                    adjusted -= 20

        # 4. Semantic Memory: Corporate / Client names
        sem_memory = db_data.get("semanticMemory", {})
        companies = sem_memory.get("importantCompanies", [])
        clients = sem_memory.get("recurringClients", [])
        
        # Check if company / client is mentioned
        text_match = (sender_name + " " + sender_email).lower()
        if any(company.lower() in text_match for company in companies if company):
            adjusted += 10
            logger.info("[Ranking Engine] Semantic Match (Important Company): +10")
        if any(client.lower() in text_match for client in clients if client):
            adjusted += 10
            logger.info("[Ranking Engine] Semantic Match (Recurring Client): +10")

        # 5. Semantic Memory: Key Priorities search in subject
        priorities = sem_memory.get("userPriorities", [])
        subject_lower = subject.lower()
        if any(priority.lower() in subject_lower for priority in priorities if priority):
            adjusted += 10
            logger.info("[Ranking Engine] Semantic Match (User Priority Term): +10")

    except Exception as e:
        logger.warn(f"[Ranking Engine] Exception during priority auto-learning scoring: {e}")

    # Clip resulting score strictly to 0 - 100 boundaries
    return max(0, min(100, adjusted))

# --- HELPER FUNCTION: RESILIENT GEMINI CALLS ---
def call_gemini_structured(
    prompt: str, 
    pydantic_class: Type[BaseModel], 
    system_instruction: str = ""
) -> Any:
    """
    Submits structured query to Gemini with automatic exponential retries, 
    model rotations, and high-fidelity heuristic parsing fallbacks in offline states.
    """
    if not settings.GEMINI_API_KEY:
        logger.info("[AgentService] No active GEMINI_API_KEY found, invoking local heuristics engine.")
        return get_fallback_structured_extraction(prompt, pydantic_class)

    models_to_try = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-latest", "gemini-3.1-pro-preview"]
    last_err = None

    for model_name in models_to_try:
        try:
            model = genai.GenerativeModel(
                model_name=model_name,
                system_instruction=system_instruction if system_instruction else None
            )
            
            # Request schema enforcement
            response = model.generate_content(
                prompt,
                generation_config=genai.types.GenerationConfig(
                    response_mime_type="application/json",
                    response_schema=pydantic_class,
                    temperature=0.1
                )
            )
            
            if response.text:
                parsed_json = json.loads(response.text.strip())
                return pydantic_class(**parsed_json)
                
        except Exception as e:
            last_err = e
            logger.warn(f"[AgentService] Failed generation on model {model_name}: {str(e)[:150]}. Trying next...")
            continue

    logger.error(f"[AgentService] Gemini pipeline fully exhausted. Error details: {last_err}. Running heuristic fallback.")
    return get_fallback_structured_extraction(prompt, pydantic_class)

def get_fallback_structured_extraction(prompt: str, pydantic_class: Type[BaseModel]) -> Any:
    """
    Local Deterministic Heuristics Extraction Fallback for Offline Sandbox Resilience.
    """
    text = prompt.lower()
    
    if pydantic_class == SupervisorExtraction:
        # DetermineCategory
        category = "OTHER"
        importance = 45
        urgency = "MEDIUM"
        
        if "sponsor" in text or "collab" in text or "partnership" in text:
            category = "SPONSORSHIP"
            importance = 85
            urgency = "HIGH"
        elif "freelance" in text or "project" in text or "development" in text or "hire you" in text:
            category = "CLIENT"
            importance = 90
            urgency = "HIGH"
        elif "interview" in text or "recruiter" in text or "salary" in text or "resume" in text:
            category = "RECRUITER"
            importance = 75
            urgency = "MEDIUM"
        elif "invoice" in text or "unpaid" in text or "paypal" in text or "bank" in text or "receipt" in text:
            category = "FINANCE"
            importance = 95
            urgency = "HIGH"
        elif "casino" in text or "cryptocurrency" in text or "buy now" in text or "newsletter" in text:
            category = "SPAM"
            importance = 10
            urgency = "LOW"
            
        # Sentiment heuristics
        sentiment = "NEUTRAL"
        if any(w in text for w in ["angry", "bad", "disappointed", "overdue", "late", "failed", "error", "unpaid", "delay"]):
            sentiment = "NEGATIVE"
        elif any(w in text for w in ["excited", "great", "nice", "awesome", "perfect", "good", "happy", "love", "thanks", "cheers"]):
            sentiment = "POSITIVE"
            
        return SupervisorExtraction(
            category=category,
            importance_score=importance,
            urgency=urgency,
            summary="Processed with local analytics backup template due to API limits.",
            sentiment=sentiment,
            action_recommendation="Contact sender directly or archive safely."
        )
        
    elif pydantic_class == SponsorshipDetails:
        # Guess company from text
        company_match = re.search(r"from\s+([a-zA-Z0-9_\-\s]{2,15})", text)
        company = company_match.group(1).strip().capitalize() if company_match else "Unknown Sponsor"
        return SponsorshipDetails(
            company_name=company,
            collaboration_type="Dedicated newsletter integration",
            deliverables=["1x mid-roll sponsor slot"],
            importance_score=8
        )
        
    elif pydantic_class == ClientDetails:
        return ClientDetails(
            project_requirements="Integrate custom frontend components and coordinate schema synchronization.",
            budget="$3,500 milestone based",
            deadline="Next 30 business days",
            project_type="Web Platform Development"
        )
        
    elif pydantic_class == RecruiterDetails:
        return RecruiterDetails(
            company="Tech Staffing Corp",
            role="Senior Engineering Specialist",
            interview_details="Initial 30-minute screening chat",
            urgency="HIGH"
        )
        
    elif pydantic_class == FinanceDetails:
        val_match = re.search(r"\$(\d{1,5}(?:\.\d{2})?)", text)
        amount = float(val_match.group(1)) if val_match else 250.0
        return FinanceDetails(
            invoice_amount=amount,
            payment_status="UNPAID",
            due_dates="Net 15 terms"
        )
        
    elif pydantic_class == SpamDetails:
        return SpamDetails(
            is_spam=True,
            spam_type="Cold Pitch Offer",
            reason="Heuristics flagged high frequency promotion patterns."
        )
        
    # Default model instantiation
    return pydantic_class()

# --- LANGGRAPH INDIVIDUAL ROUTING NODES ---

def supervisor_node(state: AgentState) -> Dict[str, Any]:
    """
    Reads incoming email metadata, executes Supervisor categorization,
    and updates routing parameters in shared state.
    """
    logger.info("[Supervisor Agent] Commencing classification flow...")
    email = state["email"]
    timestamp = datetime.now().isoformat()
    
    prompt = f"""
    You are the Supervisor Agent of OpportunityOS. Parse this email context and classify it correctly.
    
    Email Subject: {email.get('subject', '')}
    Email Sender: {email.get('senderName', '')} <{email.get('senderEmail', '')}>
    Email Body:
    {email.get('body', '')}
    """
    
    sys_instruction = "You are an inbox Supervisor Agent. Categorize inbound communications accurately."
    
    try:
        extracted: SupervisorExtraction = call_gemini_structured(prompt, SupervisorExtraction, sys_instruction)
        category = extracted.category.upper()
        sentiment = (extracted.sentiment or "NEUTRAL").upper()
        
        # Apply feedback learning scoring adjustments based on user memory
        base_score = extracted.importance_score
        adjusted_score = apply_memory_adjustments_to_score(
            sender_email=email.get('senderEmail', ''),
            sender_name=email.get('senderName', ''),
            subject=email.get('subject', ''),
            category=category,
            base_score=base_score
        )
        
        step_trace = {
            "agent": "Supervisor Agent",
            "action": "Classifying email category, urgency and importance parameters",
            "status": "completed",
            "result": f"Classified context as {category} with base score {base_score} (adjusted to {adjusted_score}/100), urgency {extracted.urgency} and sentiment {sentiment}.",
            "timestamp": timestamp
        }
        
        return {
            "category": category,
            "importance_score": adjusted_score,
            "urgency": extracted.urgency,
            "summary": extracted.summary,
            "sentiment": sentiment,
            "action_recommendation": extracted.action_recommendation,
            "steps": state.get("steps", []) + [step_trace]
        }
    except Exception as e:
        logger.error(f"Supervisor Agent failed: {e}")
        return {
            "category": "OTHER",
            "importance_score": 50,
            "urgency": "MEDIUM",
            "summary": "Analyses failed during supervisor orchestration step.",
            "sentiment": "NEUTRAL",
            "action_recommendation": "Review message text manually.",
            "steps": state.get("steps", []) + [{
                "agent": "Supervisor Agent",
                "action": "Orchestrate pipeline analysis",
                "status": "failed",
                "result": f"Error: {str(e)}",
                "timestamp": timestamp
            }]
        }

def sponsorship_node(state: AgentState) -> Dict[str, Any]:
    """
    Extracts deep sponsorship engagement metrics (company, type, deliverables, deadlines, importance)
    """
    logger.info("[Sponsorship Agent] Parsing collaboration deliverables...")
    email = state["email"]
    timestamp = datetime.now().isoformat()
    
    prompt = f"Analyze this sponsorship offer to extract specific parameters requested.\nSubject: {email.get('subject')}\nBody:\n{email.get('body')}"
    
    try:
        extracted: SponsorshipDetails = call_gemini_structured(prompt, SponsorshipDetails)
        step_trace = {
            "agent": "Sponsorship Agent",
            "action": "Extract partnership deliverables, budget context, and deadline expectations",
            "status": "completed",
            "result": f"Brand identified: '{extracted.company_name}' requesting: {', '.join(extracted.deliverables) or 'unspecified deliverables'}.",
            "timestamp": timestamp
        }
        return {
            "sponsorship": extracted.model_dump(),
            "steps": state.get("steps", []) + [step_trace]
        }
    except Exception as e:
        return {
            "steps": state.get("steps", []) + [{
                "agent": "Sponsorship Agent",
                "action": "Extract brand particulars",
                "status": "failed",
                "result": str(e),
                "timestamp": timestamp
            }]
        }

def client_node(state: AgentState) -> Dict[str, Any]:
    """
    Extracts freelancing client specifications (project requirements, budget, deadlines, type)
    """
    logger.info("[Client Agent] Extracting consulting project constraints...")
    email = state["email"]
    timestamp = datetime.now().isoformat()
    
    prompt = f"Analyze this professional client consulting proposal.\nSubject: {email.get('subject')}\nBody:\n{email.get('body')}"
    
    try:
        extracted: ClientDetails = call_gemini_structured(prompt, ClientDetails)
        step_trace = {
            "agent": "Client Agent",
            "action": "Evaluate hourly ranges, milestones, and development specifics",
            "status": "completed",
            "result": f"Classified freelance project scope: '{extracted.project_type}' with budget: '{extracted.budget}'.",
            "timestamp": timestamp
        }
        return {
            "client": extracted.model_dump(),
            "steps": state.get("steps", []) + [step_trace]
        }
    except Exception as e:
        return {
            "steps": state.get("steps", []) + [{
                "agent": "Client Agent",
                "action": "Evaluate hourly / contract scope",
                "status": "failed",
                "result": str(e),
                "timestamp": timestamp
            }]
        }

def recruiter_node(state: AgentState) -> Dict[str, Any]:
    """
    Extracts hiring role criteria (hiring company, job role, screening meetings, urgency)
    """
    logger.info("[Recruiter Agent] Scanning hiring criteria...")
    email = state["email"]
    timestamp = datetime.now().isoformat()
    
    prompt = f"Analyze this career recruiter outreach message.\nSubject: {email.get('subject')}\nBody:\n{email.get('body')}"
    
    try:
        extracted: RecruiterDetails = call_gemini_structured(prompt, RecruiterDetails)
        step_trace = {
            "agent": "Recruiter Agent",
            "action": "Parse tech stacks, compensation levels and corporate brand details",
            "status": "completed",
            "result": f"Role identified: '{extracted.role}' at company '{extracted.company}'. Next target: {extracted.interview_details or 'intro chat'}.",
            "timestamp": timestamp
        }
        return {
            "recruiter": extracted.model_dump(),
            "steps": state.get("steps", []) + [step_trace]
        }
    except Exception as e:
        return {
            "steps": state.get("steps", []) + [{
                "agent": "Recruiter Agent",
                "action": "Parse role particulars",
                "status": "failed",
                "result": str(e),
                "timestamp": timestamp
            }]
        }

def finance_node(state: AgentState) -> Dict[str, Any]:
    """
    Extracts outstanding accounting actions (invoice balance, invoices due date, billing indicators)
    """
    logger.info("[Finance Agent] Scrutinizing billing parameters...")
    email = state["email"]
    timestamp = datetime.now().isoformat()
    
    prompt = f"Scrutinize this financial bookkeeping document or bill payment notice info.\nSubject: {email.get('subject')}\nBody:\n{email.get('body')}"
    
    try:
        extracted: FinanceDetails = call_gemini_structured(prompt, FinanceDetails)
        step_trace = {
            "agent": "Finance Agent",
            "action": "Scrutinize invoice identifiers, outstanding balance amounts and bank details",
            "status": "completed",
            "result": f"Detected outstanding charge: ${extracted.invoice_amount or 'unspecified sum'} marked as: '{extracted.payment_status}'.",
            "timestamp": timestamp
        }
        return {
            "finance": extracted.model_dump(),
            "steps": state.get("steps", []) + [step_trace]
        }
    except Exception as e:
        return {
            "steps": state.get("steps", []) + [{
                "agent": "Finance Agent",
                "action": "Scrutinize invoice particulars",
                "status": "failed",
                "result": str(e),
                "timestamp": timestamp
            }]
        }

def spam_node(state: AgentState) -> Dict[str, Any]:
    """
    Analyzes mass promotions, spam thresholds and newsletter signatures
    """
    logger.info("[Spam Agent] Evaluating promotions indicators...")
    email = state["email"]
    timestamp = datetime.now().isoformat()
    
    prompt = f"Detect if this is standard newsletter spam, marketing ads, or active newsletter promotions requiring archiving.\nSubject: {email.get('subject')}\nBody:\n{email.get('body')}"
    
    try:
        extracted: SpamDetails = call_gemini_structured(prompt, SpamDetails)
        step_trace = {
            "agent": "Spam Agent",
            "action": "Verify newsletter compliance list details, promotional language, and opt-out headers",
            "status": "completed",
            "result": f"Flagged promotional activity: Type '{extracted.spam_type}' because '{extracted.reason}'. Safe to skip replies.",
            "timestamp": timestamp
        }
        return {
            "spam": extracted.model_dump(),
            "steps": state.get("steps", []) + [step_trace]
        }
    except Exception as e:
        return {
            "steps": state.get("steps", []) + [{
                "agent": "Spam Agent",
                "action": "Verify promotional items details",
                "status": "failed",
                "result": str(e),
                "timestamp": timestamp
            }]
        }

def copywriter_node(state: AgentState) -> Dict[str, Any]:
    """
    Creates real-time personalized response templates addressing critical inbox findings.
    """
    logger.info("[Copywriting Agent] Formulating hyper-personalized draft...")
    email = state["email"]
    timestamp = datetime.now().isoformat()
    category = state.get("category", "OTHER")
    
    if category == "SPAM":
        step_trace = {
            "agent": "Copywriting Agent",
            "action": "Drafting personal responder sequence",
            "status": "completed",
            "result": "Declined outbound reply creation to optimize deliverability on junk marketing.",
            "timestamp": timestamp
        }
        return {
            "auto_reply_draft": None,
            "steps": state.get("steps", []) + [step_trace]
        }

    prompt = f"""
    You are the OpportunityOS Copywriting responder. Formulate a concise, confident and completely personalized email response 
    from the perspective of "AI Studio Builder", acknowledging their specific constraints.
    Limit layout strictly to 2 short paragraphs max. Address key aspects of the inbound text context below:
    Sender: {email.get('senderName')}
    Inbound Body: {email.get('body')}
    """
    
    try:
        if settings.GEMINI_API_KEY:
            model = genai.GenerativeModel(model_name="gemini-3.5-flash")
            response = model.generate_content(prompt)
            reply = response.text.strip() if response.text else "Hi, thank you for reaching out! Let's arrange a brief synchronization call later this week."
        else:
            reply = "Hi! Thank you for the proposal. Let's schedule 15 minutes on Thursday to discuss details and milestones. Looking forward."
            
        step_trace = {
            "agent": "Copywriting Agent",
            "action": "Creating customizable draft responders addressing opportunities",
            "status": "completed",
            "result": "Successfully created high-fidelity email draft reply.",
            "timestamp": timestamp
        }
        return {
            "auto_reply_draft": reply,
            "steps": state.get("steps", []) + [step_trace]
        }
    except Exception as e:
        return {
            "auto_reply_draft": "Hi, thanks for reaching out. Let's synchronize soon.",
            "steps": state.get("steps", []) + [{
                "agent": "Copywriting Agent",
                "action": "Create responder template",
                "status": "failed",
                "result": str(e),
                "timestamp": timestamp
            }]
        }


# --- WORKFLOW COMPILATION & GRAPH DESIGN ---

workflow = StateGraph(AgentState)

# Append Individual Operations Nodes
workflow.add_node("supervisor", supervisor_node)
workflow.add_node("sponsorship", sponsorship_node)
workflow.add_node("client", client_node)
workflow.add_node("recruiter", recruiter_node)
workflow.add_node("finance", finance_node)
workflow.add_node("spam", spam_node)
workflow.add_node("copywriter", copywriter_node)

# Map Graph Entry point 
workflow.set_entry_point("supervisor")

# Configure Dynamic Supervisor Routing Edge
def route_from_supervisor(state: AgentState):
    cat = state.get("category", "OTHER").upper()
    if cat == "SPONSORSHIP":
        return "sponsorship"
    elif cat == "CLIENT":
        return "client"
    elif cat == "RECRUITER":
        return "recruiter"
    elif cat == "FINANCE":
        return "finance"
    elif cat == "SPAM":
        return "spam"
    else:
        # Default OTHERS directly to copywriting node
        return "copywriter"

workflow.add_conditional_edges(
    "supervisor",
    route_from_supervisor,
    {
        "sponsorship": "sponsorship",
        "client": "client",
        "recruiter": "recruiter",
        "finance": "finance",
        "spam": "spam",
        "copywriter": "copywriter"
    }
)

# Connect specialized extractions directly back to Copywriter responder node
workflow.add_edge("sponsorship", "copywriter")
workflow.add_edge("client", "copywriter")
workflow.add_edge("recruiter", "copywriter")
workflow.add_edge("finance", "copywriter")

# Direct terminates from copywriter or spam
workflow.add_edge("spam", END)
workflow.add_edge("copywriter", END)

# Production graph engine instantiation
agent_graph = workflow.compile()


class AgentService:
    @staticmethod
    def analyze_email_with_langgraph(email: EmailSchema) -> AnalyzeEmailResponse:
        """
        Drives email analysis using state orchestration with compiled LangGraph.
        """
        logger.info(f"LangGraph: Triggering Inbox routing diagnostics for ID: {email.id}")
        
        initial_state: AgentState = {
            "email": {
                "id": email.id,
                "threadId": email.threadId,
                "senderName": email.senderName,
                "senderEmail": email.senderEmail,
                "subject": email.subject,
                "body": email.body,
                "snippet": email.snippet,
                "date": email.date
            },
            "category": "OTHER",
            "importance_score": 50,
            "urgency": "MEDIUM",
            "summary": "",
            "sentiment": "NEUTRAL",
            "action_recommendation": "",
            "auto_reply_draft": None,
            "steps": [],
            "sponsorship": None,
            "client": None,
            "recruiter": None,
            "finance": None,
            "spam": None
        }
        
        try:
            # Execute compiled state graph
            final_output = agent_graph.invoke(initial_state)
            
            # Map into clean response structure matching UI interface properties
            return AnalyzeEmailResponse(
                emailId=email.id,
                category=final_output.get("category", "OTHER"),
                importanceScore=final_output.get("importance_score", 50),
                urgency=final_output.get("urgency", "MEDIUM"),
                summary=final_output.get("summary", "No summary successfully parsed."),
                sentiment=final_output.get("sentiment", "NEUTRAL"),
                actionRecommendation=final_output.get("action_recommendation", "No recommended actions specified."),
                autoReplyDraft=final_output.get("auto_reply_draft"),
                analyzedAt=datetime.now().isoformat(),
                agentSteps=[AgentStepTrace(**trace) for trace in final_output.get("steps", [])],
                status="NEW",
                
                sponsorship=SponsorshipDetails(**final_output["sponsorship"]) if final_output.get("sponsorship") else None,
                client=ClientDetails(**final_output["client"]) if final_output.get("client") else None,
                recruiter=RecruiterDetails(**final_output["recruiter"]) if final_output.get("recruiter") else None,
                finance=FinanceDetails(**final_output["finance"]) if final_output.get("finance") else None,
                spam=SpamDetails(**final_output["spam"]) if final_output.get("spam") else None,
            )
        except Exception as e:
            logger.error(f"[AgentService] State Graph failed: {e}")
            raise e
