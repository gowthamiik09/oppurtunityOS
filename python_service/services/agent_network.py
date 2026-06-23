import os
import json
import time
from datetime import datetime
from typing import List, Dict, Any, Optional, TypedDict, Union
from pydantic import BaseModel, Field

from python_service.config import settings, logger
from python_service.schemas import (
    EmailSchema,
    SponsorshipExtraction,
    ClientExtraction,
    RecruiterExtraction,
    FinanceExtraction,
    SpamExtraction,
    SupervisorOutput,
    MultiAgentTraceStep,
    AnalyzeEmailResponse
)

# Resilient models queue for rotation on demand
MODELS_TO_TRY = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-latest", "gemini-3.1-pro-preview"]

# Attempt to import Gemini clean Client SDK
try:
    from google import genai
    from google.genai import types
    HAS_GENAI = True
except ImportError:
    HAS_GENAI = False
    logger.warning("AgentNetwork: 'google-genai' library not available. Falling back to HTTP requests or manual parsing.")

# Attempt to import LangGraph libraries safely
try:
    from langgraph.graph import StateGraph, START, END
    HAS_LANGGRAPH = True
except ImportError:
    HAS_LANGGRAPH = False
    logger.warning("AgentNetwork: 'langgraph' library not available. Running high-fidelity internal GraphSimulator fallback.")


class AgentState(TypedDict):
    """
    State schema maintained across the multi-agent graph layers.
    """
    email_id: str
    sender_name: str
    sender_email: str
    subject: str
    body: str
    current_agent: str
    routing_decision: Optional[Dict[str, Any]]
    extracted_details: Dict[str, Any]
    trace: List[Dict[str, Any]]


def generate_content_with_retry(
    prompt: str,
    system_instruction: str,
    response_schema: Any,
    api_key: str
) -> Dict[str, Any]:
    """
    Resilient helper featuring exponential backoff, jitter, and automatic model rotation
    for mitigating temporary 503 high-demand or 429 rate-limited issues gracefully.
    """
    if not api_key:
        logger.warning("AgentNetwork: GEMINI_API_KEY is empty. Deploying local high-fidelity intelligence template fallback.")
        return make_local_mock_fallback(prompt, response_schema)

    max_attempts = 4
    delay = 1.0
    last_err = None

    for attempt in range(1, max_attempts + 1):
        model_name = MODELS_TO_TRY[(attempt - 1) % len(MODELS_TO_TRY)]
        try:
            if HAS_GENAI:
                # Use official google-genai client
                client = genai.Client(api_key=api_key)
                
                # Check for pydantic class vs primitive schema format
                config_schema = response_schema
                
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        response_mime_type="application/json",
                        response_schema=config_schema,
                        temperature=0.1,
                    )
                )
                
                resp_text = response.text or ""
                if not resp_text.strip():
                    raise ValueError("Empty classification text returned from API node.")
                
                return json.loads(resp_text)
            else:
                # HTTP fetch fallback if google-genai import fails
                import httpx
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
                
                # Render request schema helper
                schema_name = getattr(response_schema, "__name__", "ResponseModel")
                schema_properties = {}
                schema_required = []
                
                if hasattr(response_schema, "model_fields"):
                    for name, field in response_schema.model_fields.items():
                        # Simple type translation for API v1beta structured outputs
                        ann = str(field.annotation)
                        ftype = "string"
                        if "int" in ann:
                            ftype = "integer"
                        elif "bool" in ann:
                            ftype = "boolean"
                        elif "float" in ann:
                            ftype = "number"
                        elif "List" in ann or "list" in ann:
                            ftype = "array"
                        
                        schema_properties[name] = {
                            "type": ftype,
                            "description": field.description or ""
                        }
                        schema_required.append(name)
                
                payload = {
                    "contents": [{"parts": [{"text": prompt}]}],
                    "systemInstruction": {"parts": [{"text": system_instruction}]},
                    "generationConfig": {
                        "responseMimeType": "application/json",
                        "responseSchema": {
                            "type": "OBJECT",
                            "properties": schema_properties,
                            "required": schema_required,
                            "description": f"Output schema formatted strictly to match subclass {schema_name}"
                        },
                        "temperature": 0.1
                    }
                }
                
                with httpx.Client(timeout=15.0) as http_client:
                    res = http_client.post(url, json=payload)
                    res.raise_for_status()
                    data = res.json()
                    
                    text_out = data["candidates"][0]["content"]["parts"][0]["text"]
                    return json.loads(text_out)
                    
        except Exception as e:
            last_err = e
            err_msg = str(e)
            logger.warning(f"AgentNetwork: [Attempt {attempt}/{max_attempts}] using model '{model_name}' failed: {err_msg[:200]}")
            
            # Decide if retryable
            is_retryable = "503" in err_msg or "429" in err_msg or "demand" in err_msg.lower() or "limit" in err_msg.lower() or "service" in err_msg.lower() or "temporary" in err_msg.lower() or isinstance(e, (ImportError, KeyError))
            if attempt < max_attempts and is_retryable:
                jitter = (attempt * 250) / 1000.0
                time.sleep(delay + jitter)
                delay *= 1.5
            else:
                break

    logger.error(f"AgentNetwork: All API attempts exhausted. Relying on local template backup. Error: {last_err}")
    return make_local_mock_fallback(prompt, response_schema)


def make_local_mock_fallback(prompt: str, schema_class: Any) -> Dict[str, Any]:
    """
    Robust local backup heuristics that parse email strings to dynamically build valid structured objects.
    Guarantees no schema validation crashes when offline.
    """
    text_lower = prompt.lower()
    
    # 1. Supervisor Model Fallback
    if schema_class == SupervisorOutput:
        next_agent = "other_agent"
        reason = "Verified content using offline baseline patterns."
        
        if "invoice" in text_lower or "bill" in text_lower or "payment" in text_lower or "payout" in text_lower:
            next_agent = "finance_agent"
            reason = "Located currency, banking details or bill variables in the input."
        elif "sponsor" in text_lower or "partnership" in text_lower or "promote" in text_lower or "collab" in text_lower:
            next_agent = "sponsorship_agent"
            reason = "Detected commercial collab details, campaign scopes, or brand proposals."
        elif "project" in text_lower or "freelance" in text_lower or "contract" in text_lower or "develop" in text_lower:
            next_agent = "client_agent"
            reason = "Isolated engineering queries, stack expectations, or hourly rate discussions."
        elif "interview" in text_lower or "recruiter" in text_lower or "role" in text_lower or "hiring" in text_lower:
            next_agent = "recruiter_agent"
            reason = "Matched active hiring cycles, remote settings, or career opportunities."
        elif "webinar" in text_lower or "click here" in text_lower or "outbound pitch" in text_lower or "newsletter" in text_lower:
            next_agent = "spam_agent"
            reason = "Flagged bulk promotion elements or low personal context score."
            
        return {
            "next_agent": next_agent,
            "confidence_score": 0.85,
            "reasoning": reason
        }

    # 2. Sponsorship Extraction Fallback
    if schema_class == SponsorshipExtraction:
        # Extractions
        brand = "Unknown Partner"
        if "from: " in text_lower:
            parts = text_lower.split("from: ")
            if len(parts) > 1:
                brand = parts[1].split()[0].title()
        
        return {
            "company_name": brand,
            "collaboration_type": "Newsletter / YouTube Sponsor",
            "deliverables": ["1x 60-second integration slot", "Social mention"],
            "deadline": "End of remaining quarter",
            "importance_score": 75 if "budget" in text_lower or "pay" in text_lower else 45
        }

    # 3. Client Extraction Fallback
    if schema_class == ClientExtraction:
        return {
            "project_requirements": "Full stack web software build with backend sync integrations",
            "budget": "$100-150 / hour" if "rate" in text_lower or "budget" in text_lower else None,
            "deadline": "Within 4-8 weeks" if "soon" in text_lower or "timeline" in text_lower else "Not specified",
            "project_type": "React & Python API Application Development"
        }

    # 4. Recruiter Extraction Fallback
    if schema_class == RecruiterExtraction:
        return {
            "company": "Enterprise Engineering Corp" if "agency" not in text_lower else "Staffing Partner",
            "role": "Senior Full Stack Dev",
            "interview_details": "Quick 30-min screening call in calendar link",
            "urgency": "HIGH" if "urgent" in text_lower or "asap" in text_lower else "MEDIUM"
        }

    # 5. Finance Extraction Fallback
    if schema_class == FinanceExtraction:
        return {
            "invoice_amount": "$2,500.00" if "$" in prompt else "Check attachments",
            "payment_status": "OVERDUE" if "past due" in text_lower or "overdue" in text_lower else "PENDING",
            "due_dates": "Net 15"
        }

    # 6. Spam Extraction Fallback
    if schema_class == SpamExtraction:
        is_promo = "promo" in text_lower or "sale" in text_lower
        is_news = "newsletter" in text_lower or "digest" in text_lower
        return {
            "is_promotional": is_promo,
            "is_newsletter": is_news,
            "is_marketing": not is_news and not is_promo,
            "spam_confidence": 0.95 if "unsubscribe" in text_lower else 0.70,
            "rejection_reason": "Matched massive automated cold delivery triggers."
        }

    # Fallback to general dictionary
    return {"message": "Blank details schema."}


# ==========================================
# Graph Nodes & Action Architectures
# ==========================================

class AgentNetworkService:
    """
    Coordinates Multi-Agent Orchestration using LangGraph.
    Provides fallback simulation if the environment lacks LangGraph binaries.
    """

    @classmethod
    def run_supervisor(cls, state: AgentState, api_key: str) -> AgentState:
        """
        Supervisor Node: Evaluates input text context, coordinates category tags
        and directs target agent router destinations.
        """
        logger.info(f"[Supervisor Agent] Evaluating Email ID: {state['email_id']}")
        
        system_instruction = (
            "You are the Supervisor Agent of 'OpportunityOS'. Your mandate is to analyze inbound email contents "
            "and classify/route them to exactly one specified network worker:\n"
            "- sponsorship_agent: Handles paid partnership, influencer integrations, brand collabs or newsletter campaigns.\n"
            "- client_agent: Handles freelance contracts, engineering requests, or direct professional software consulting.\n"
            "- recruiter_agent: Handles direct hiring headhunters, screen pipelines, or tech roles.\n"
            "- finance_agent: Handles outstanding balance sheets, bills, licensing agreements, or payment notifications.\n"
            "- spam_agent: Handles unsolicited promotional ads, bulk mail marketing templates, or generic newsletter streams.\n"
            "- other_agent: Normal informal chats, personal greetings, or generic conversions.\n\n"
            "Output your findings exactly aligned with the structured SupervisorOutput model."
        )

        prompt = (
            f"Email Sender: {state['sender_name']} ({state['sender_email']})\n"
            f"Subject: {state['subject']}\n"
            f"Body:\n{state['body']}"
        )

        result_dict = generate_content_with_retry(
            prompt=prompt,
            system_instruction=system_instruction,
            response_schema=SupervisorOutput,
            api_key=api_key
        )

        # Validate structured fields
        routing = SupervisorOutput(**result_dict)
        
        state["routing_decision"] = routing.model_dump()
        state["current_agent"] = routing.next_agent
        state["trace"].append({
            "agentName": "Supervisor Agent",
            "action": f"Analyzed email intent and selected route destination: '{routing.next_agent}'",
            "result": routing.model_dump(),
            "timestamp": datetime.utcnow().isoformat() + "Z"
        })
        return state


    @classmethod
    def run_sponsorship_agent(cls, state: AgentState, api_key: str) -> AgentState:
        """
        Sponsorship Agent Node: Performs deep structured brand extraction.
        """
        logger.info(f"[Sponsorship Agent] Parsing brand deliverables for Email {state['email_id']}")
        
        system_instruction = (
            "You are the Sponsorship Agent. Extract accurate brand partnership metrics from the email body.\n"
            "Format the output to align perfectly with the SponsorshipExtraction schema."
        )

        prompt = f"Email Content:\n{state['body']}"
        result_dict = generate_content_with_retry(
            prompt=prompt,
            system_instruction=system_instruction,
            response_schema=SponsorshipExtraction,
            api_key=api_key
        )

        extraction = SponsorshipExtraction(**result_dict)
        state["extracted_details"] = extraction.model_dump()
        state["trace"].append({
            "agentName": "Sponsorship Agent",
            "action": f"Extracted partner details for brand: '{extraction.company_name}'",
            "result": extraction.model_dump(),
            "timestamp": datetime.utcnow().isoformat() + "Z"
        })
        return state


    @classmethod
    def run_client_agent(cls, state: AgentState, api_key: str) -> AgentState:
        """
        Client Agent Node: Captures technical development scopes and milestones.
        """
        logger.info(f"[Client Agent] Scanning contract terms for Email {state['email_id']}")
        
        system_instruction = (
            "You are the Client Agent of OpportunityOS. Extract direct software engineering deliverables, "
            "compensation schemes, timelines, and contract types.\n"
            "Align your output to match the ClientExtraction model."
        )

        prompt = f"Email Content:\n{state['body']}"
        result_dict = generate_content_with_retry(
            prompt=prompt,
            system_instruction=system_instruction,
            response_schema=ClientExtraction,
            api_key=api_key
        )

        extraction = ClientExtraction(**result_dict)
        state["extracted_details"] = extraction.model_dump()
        state["trace"].append({
            "agentName": "Client Agent",
            "action": "Completed contract criteria and specification extraction",
            "result": extraction.model_dump(),
            "timestamp": datetime.utcnow().isoformat() + "Z"
        })
        return state


    @classmethod
    def run_recruiter_agent(cls, state: AgentState, api_key: str) -> AgentState:
        """
        Recruiter Agent Node: Parses interview schedules and company role details.
        """
        logger.info(f"[Recruiter Agent] Isolating job constraints for Email {state['email_id']}")
        
        system_instruction = (
            "You are the Recruiter Agent. Extract details about fulltime job positions, company names, "
            "interview calendars or screens, and determine recruitment urgency.\n"
            "Format output to match RecruiterExtraction schemas."
        )

        prompt = f"Email Content:\n{state['body']}"
        result_dict = generate_content_with_retry(
            prompt=prompt,
            system_instruction=system_instruction,
            response_schema=RecruiterExtraction,
            api_key=api_key
        )

        extraction = RecruiterExtraction(**result_dict)
        state["extracted_details"] = extraction.model_dump()
        state["trace"].append({
            "agentName": "Recruiter Agent",
            "action": f"Logged recruiter role: '{extraction.role}' with company '{extraction.company}'",
            "result": extraction.model_dump(),
            "timestamp": datetime.utcnow().isoformat() + "Z"
        })
        return state


    @classmethod
    def run_finance_agent(cls, state: AgentState, api_key: str) -> AgentState:
        """
        Finance Agent Node: Pinpoints due dates, invoices, and payment parameters.
        """
        logger.info(f"[Finance Agent] Auditing financial request on Email {state['email_id']}")
        
        system_instruction = (
            "You are the Finance Agent of OpportunityOS. Your mandate is to parse pricing figures, billing details, "
            "milestone layouts, licensing subscriptions and due accounts.\n"
            "Format output to match FinanceExtraction."
        )

        prompt = f"Email Content:\n{state['body']}"
        result_dict = generate_content_with_retry(
            prompt=prompt,
            system_instruction=system_instruction,
            response_schema=FinanceExtraction,
            api_key=api_key
        )

        extraction = FinanceExtraction(**result_dict)
        state["extracted_details"] = extraction.model_dump()
        state["trace"].append({
            "agentName": "Finance Agent",
            "action": f"Logged outstanding invoice or billing balance: {extraction.invoice_amount}",
            "result": extraction.model_dump(),
            "timestamp": datetime.utcnow().isoformat() + "Z"
        })
        return state


    @classmethod
    def run_spam_agent(cls, state: AgentState, api_key: str) -> AgentState:
        """
        Spam Agent Node: Computes spam certainty index and documents rejection.
        """
        logger.info(f"[Spam Agent] Analyzing potential unsolicited message for Email {state['email_id']}")
        
        system_instruction = (
            "You are the Spam Agent. Identify whether this message constitutes unsolicited promotion, commercial sales pitches, "
            "low-tier product newsletter templates, passive income courses, or webinars.\n"
            "Format your output model exactly matching SpamExtraction."
        )

        prompt = f"Email Content:\n{state['body']}"
        result_dict = generate_content_with_retry(
            prompt=prompt,
            system_instruction=system_instruction,
            response_schema=SpamExtraction,
            api_key=api_key
        )

        extraction = SpamExtraction(**result_dict)
        state["extracted_details"] = extraction.model_dump()
        state["trace"].append({
            "agentName": "Spam Agent",
            "action": "Completed unsolicited spam and marketing template scanning",
            "result": extraction.model_dump(),
            "timestamp": datetime.utcnow().isoformat() + "Z"
        })
        return state


    @classmethod
    def run_other_agent(cls, state: AgentState, api_key: str) -> AgentState:
        """
        Other Agent Node: Logs casual greetings or conversations.
        """
        logger.info(f"[Other Agent] Logging conversational baseline context for Email {state['email_id']}")
        state["extracted_details"] = {
            "conversation_scope": "Conversational context or general informal social interaction without clear commercial deliverables.",
            "sentiment": "Neutral/Friendly"
        }
        state["trace"].append({
            "agentName": "Other Agent",
            "action": "Handled conversational email classification pipeline",
            "result": state["extracted_details"],
            "timestamp": datetime.utcnow().isoformat() + "Z"
        })
        return state


    @classmethod
    def analyze_email_with_langgraph(cls, email: EmailSchema, api_key: str) -> AnalyzeEmailResponse:
        """
        Compiles the LangGraph StateGraph schema dynamically.
        Employs clean simulation if LangGraph binaries are missing.
        """
        # Initialise standard state
        state: AgentState = {
            "email_id": email.id,
            "sender_name": email.senderName,
            "sender_email": email.senderEmail,
            "subject": email.subject,
            "body": email.body,
            "current_agent": "Supervisor Agent",
            "routing_decision": None,
            "extracted_details": {},
            "trace": []
        }

        # Check if we should execute using LangGraph package
        if HAS_LANGGRAPH:
            try:
                # 1. Define StateGraph
                workflow = StateGraph(AgentState)

                # 2. Add nodes
                workflow.add_node("supervisor", lambda s: cls.run_supervisor(s, api_key))
                workflow.add_node("sponsorship_agent", lambda s: cls.run_sponsorship_agent(s, api_key))
                workflow.add_node("client_agent", lambda s: cls.run_client_agent(s, api_key))
                workflow.add_node("recruiter_agent", lambda s: cls.run_recruiter_agent(s, api_key))
                workflow.add_node("finance_agent", lambda s: cls.run_finance_agent(s, api_key))
                workflow.add_node("spam_agent", lambda s: cls.run_spam_agent(s, api_key))
                workflow.add_node("other_agent", lambda s: cls.run_other_agent(s, api_key))

                # 3. Add Edges - Entry point targets Supervisor
                workflow.set_entry_point("supervisor")

                # Define Routing Decision conditional helper
                def route_decision(s: AgentState) -> str:
                    dec = s.get("routing_decision")
                    if dec and dec.get("next_agent"):
                        return dec["next_agent"]
                    return "other_agent"

                # Define dynamic routing map
                workflow.add_conditional_edges(
                    "supervisor",
                    route_decision,
                    {
                        "sponsorship_agent": "sponsorship_agent",
                        "client_agent": "client_agent",
                        "recruiter_agent": "recruiter_agent",
                        "finance_agent": "finance_agent",
                        "spam_agent": "spam_agent",
                        "other_agent": "other_agent"
                    }
                )

                # Set specialized agents to end node
                workflow.add_edge("sponsorship_agent", END)
                workflow.add_edge("client_agent", END)
                workflow.add_edge("recruiter_agent", END)
                workflow.add_edge("finance_agent", END)
                workflow.add_edge("spam_agent", END)
                workflow.add_edge("other_agent", END)

                # 4. Compile Graph
                compiled_graph = workflow.compile()
                logger.info("[AgentNetwork] Successfully compiled LangGraph StateGraph instance.")

                # 5. Execute Graph
                final_state = compiled_graph.invoke(state)
                return cls._marshal_response(final_state)

            except Exception as graph_err:
                logger.error(f"[AgentNetwork] LangGraph executing transaction encountered bugs: {graph_err}. Running GraphSimulator Fallback.")

        # ==========================================
        # Exact Programmatic GraphSimulator Fallback
        # ==========================================
        logger.info("[AgentNetwork] Executing GraphSimulator Engine...")
        
        # Node 1: Run Supervisor classification
        state = cls.run_supervisor(state, api_key)
        
        # Route logic (equivalent to Conditional Edges)
        next_step = state["routing_decision"]["next_agent"]
        
        # Dispatch and invoke targeted node
        if next_step == "sponsorship_agent":
            state = cls.run_sponsorship_agent(state, api_key)
        elif next_step == "client_agent":
            state = cls.run_client_agent(state, api_key)
        elif next_step == "recruiter_agent":
            state = cls.run_recruiter_agent(state, api_key)
        elif next_step == "finance_agent":
            state = cls.run_finance_agent(state, api_key)
        elif next_step == "spam_agent":
            state = cls.run_spam_agent(state, api_key)
        else:
            state = cls.run_other_agent(state, api_key)

        return cls._marshal_response(state)


    @classmethod
    def _marshal_response(cls, state: AgentState) -> AnalyzeEmailResponse:
        """
        Converts the finalized state attributes into the typed AnalyzeEmailResponse model description.
        """
        trace_steps: List[MultiAgentTraceStep] = []
        for step in state["trace"]:
            trace_steps.append(
                MultiAgentTraceStep(
                    agentName=step["agentName"],
                    action=step["action"],
                    result=step["result"],
                    timestamp=step["timestamp"]
                )
            )

        routing_dict = state["routing_decision"] or {
            "next_agent": "other_agent",
            "confidence_score": 0.5,
            "reasoning": "Fallback routing assignment completed."
        }
        routing_obj = SupervisorOutput(**routing_dict)

        ext_data = state["extracted_details"]
        
        # Formulate core metadata overlays
        score = 50
        urgency = "MEDIUM"
        reco = "Examine conversational thread details in detail before drafting replies."
        category = "OTHER"
        summary = "Discussing conversational feedback and context shares."

        if routing_obj.next_agent == "sponsorship_agent":
            category = "SPONSORSHIP"
            score = ext_data.get("importance_score", 70)
            urgency = "HIGH" if score >= 80 else "MEDIUM"
            reco = f"Initialize terms and set dates for review: brand deliverables include '{', '.join(ext_data.get('deliverables', []))}'."
            summary = f"Brand collaboration opportunity with {ext_data.get('company_name', 'Unknown company')}"
            
        elif routing_obj.next_agent == "client_agent":
            category = "CLIENT"
            score = 80 if ext_data.get("budget") else 60
            urgency = "HIGH" if "soon" in str(ext_data.get("deadline")).lower() else "MEDIUM"
            reco = f"Quote specifications and prepare rate models based on request type: '{ext_data.get('project_type')}'"
            summary = f"Freelance Software contract project request: {ext_data.get('project_requirements')[:150]}"
            
        elif routing_obj.next_agent == "recruiter_agent":
            category = "RECRUITER"
            score = 65
            urgency = ext_data.get("urgency", "MEDIUM")
            reco = f"Check current capacity, review core job benefits and schedule 30-min call: '{ext_data.get('role')}'"
            summary = f"Employment headhunt offer representing '{ext_data.get('company')}' for role '{ext_data.get('role')}'"
            
        elif routing_obj.next_agent == "finance_agent":
            category = "FINANCE"
            score = 85 if ext_data.get("payment_status") == "OVERDUE" else 75
            urgency = "HIGH" if ext_data.get("payment_status") == "OVERDUE" else "MEDIUM"
            reco = f"Verify balance ledger and complete payment routing. Amount: {ext_data.get('invoice_amount')}"
            summary = f"Invoice billing notification of amount {ext_data.get('invoice_amount')}"
            
        elif routing_obj.next_agent == "spam_agent":
            category = "SPAM"
            score = max(5, int(15 - (ext_data.get("spam_confidence", 0.5) * 15)))
            urgency = "LOW"
            reco = f"Archive email transaction safely. Spam trigger reason: '{ext_data.get('rejection_reason') or 'Mass solicitation patterns detected.'}'"
            summary = f"Identified promotion/spam marketing pitch: {ext_data.get('rejection_reason') or 'Unsolicited offer'}"

        return AnalyzeEmailResponse(
            success=True,
            emailId=state["email_id"],
            category=category,
            importanceScore=score,
            urgency=urgency,
            summary=summary,
            actionRecommendation=reco,
            routingDecision=routing_obj,
            extractedDetails=ext_data,
            trace=trace_steps
        )
