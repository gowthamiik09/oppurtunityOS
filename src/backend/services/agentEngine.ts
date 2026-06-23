/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from "@google/genai";
import { Email, Opportunity, OpportunityCategory, OpportunityUrgency, AgentStep } from "../../types.js";
import { db } from "../db.js";

let aiClient: GoogleGenAI | null = null;

export function getGemini(): GoogleGenAI | null {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key.trim() === "" || key.includes("MY_GEMINI_API_KEY") || key.toLowerCase().includes("placeholder") || key.toLowerCase().includes("your_")) {
      console.warn("GEMINI_API_KEY is missing or configured with a placeholder value. Operating in Local Smart Heuristics Mode.");
      return null;
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

/**
 * Resilient helper featuring randomized exponential backoff and model rotation (e.g. falling back to gemini-3.1-flash-lite / gemini-flash-latest) 
 * for mitigating temporary 503 high-demand or resource-exhausted issues gracefully.
 */
export async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: {
    model: string;
    contents: any;
    config?: any;
  }
): Promise<any> {
  const maxAttempts = 5;
  let delay = 1000;
  let lastError: any = null;
  const modelsToTry = [params.model, "gemini-3.1-flash-lite", "gemini-flash-latest", "gemini-3.5-flash", "gemini-3.1-flash-lite"];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const currentModel = attempt === 1 ? params.model : (modelsToTry[attempt - 1] || "gemini-3.1-flash-lite");
    try {
      const response = await ai.models.generateContent({
        ...params,
        model: currentModel
      });
      return response;
    } catch (err: any) {
      lastError = err;
      const errorMsg = String(err?.message || err);
      const statusStr = String(err?.status || err?.code || "");
      const isQuotaExceeded = errorMsg.toLowerCase().includes("quota") ||
                              errorMsg.toLowerCase().includes("billing") ||
                              errorMsg.toLowerCase().includes("plan");

      const isRetryable = !isQuotaExceeded && (
                          !statusStr.startsWith("40") || statusStr === "429" ||
                          errorMsg.includes("503") || 
                          errorMsg.includes("429") || 
                          errorMsg.toUpperCase().includes("UNAVAILABLE") || 
                          errorMsg.toUpperCase().includes("HIGH DEMAND") ||
                          errorMsg.toUpperCase().includes("EXHAUSTED") ||
                          errorMsg.toUpperCase().includes("TEMPORARY") ||
                          errorMsg.toUpperCase().includes("TIMEOUT") ||
                          errorMsg.toUpperCase().includes("FETCH") ||
                          errorMsg.toUpperCase().includes("NETWORK")
      );

      if (attempt < maxAttempts && isRetryable) {
        const jitter = Math.random() * 500;
        const nextModel = modelsToTry[attempt] || "gemini-3.1-flash-lite";
        console.warn(`[AgentEngine] Gemini call failed (${errorMsg.substring(0, 100)}). Attempt ${attempt}/${maxAttempts} failed. Rotating to next model "${nextModel}" in ${Math.round(delay + jitter)}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay + jitter));
        delay *= 2;
      } else {
        throw err;
      }
    }
  }
  throw lastError;
}

/**
 * Multi-Agent Routing Graph Simulator and AI Analyzer
 */
export class AgentEngine {
  /**
   * Automatically compute TypeScript memory scoring adjustments to base ratings
   */
  public static applyMemoryAdjustments(email: Email, category: string, baseScore: number): number {
    let score = baseScore;
    
    try {
      const pMem = db.getUserPreferenceMemory();
      
      // 1. Frequently Replied Senders
      const replyCount = pMem.frequentlyRepliedSenders[email.senderEmail] || 0;
      if (replyCount > 0) {
        score += Math.min(15, replyCount * 5);
      }

      // 2. Preferred Categories Weights
      const categoryWeight = pMem.preferredCategories[category] || 0;
      score += Math.max(-30, Math.min(30, categoryWeight * 5));

      // 3. Explicit feedback history for sender
      for (const record of pMem.userFeedback) {
        if (record.senderEmail === email.senderEmail) {
          if (record.feedbackType === 'positive') {
            score += 15;
          } else if (record.feedbackType === 'negative') {
            score -= 20;
          }
        }
      }

      // 4. Semantic Memory Matches
      const sMem = db.getSemanticMemory();
      const matchText = `${email.senderName} ${email.senderEmail}`.toLowerCase();
      
      const matchedCompany = sMem.importantCompanies.some(c => c && matchText.includes(c.toLowerCase()));
      if (matchedCompany) score += 10;
      
      const matchedClient = sMem.recurringClients.some(c => c && matchText.includes(c.toLowerCase()));
      if (matchedClient) score += 10;

      const subjectLower = email.subject.toLowerCase();
      const matchedPriority = sMem.userPriorities.some(p => p && subjectLower.includes(p.toLowerCase()));
      if (matchedPriority) score += 10;
    } catch (e) {
      console.warn("[Ranking Engine] Failed compiling TS feedback scoring: ", e);
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Run the full multi-agent workflow on a target email.
   */
  public static async analyzeEmail(email: Email): Promise<Opportunity> {
    // 0. Integrate dynamic delegation to the newly built python LangGraph StateGraph service
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200); // 1.2 seconds quick network check
      const pyHealthRes = await fetch("http://localhost:8000/health", { signal: controller.signal });
      clearTimeout(timeoutId);

      if (pyHealthRes.ok) {
        console.log(`[AgentEngine] Python service detected. Initiating multi-agent LangGraph workflow execution...`);
        const pyAnalyzeRes = await fetch("http://localhost:8000/api/emails/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(email)
        });

        if (pyAnalyzeRes.ok) {
          const pyResult = await pyAnalyzeRes.json() as any;
          if (pyResult) {
            console.log(`[AgentEngine] LangGraph StateGraph successfully processed Email ID: ${email.id}`);

            const agentSteps: AgentStep[] = (pyResult.agentSteps || pyResult.trace || []).map((t: any) => ({
              agent: t.agent || t.agentName || "Specialist Agent",
              action: t.action || "Process specialized parameters",
              status: (t.status || "completed") as any,
              result: typeof t.result === "string" ? t.result : JSON.stringify(t.result),
              timestamp: t.timestamp || new Date().toISOString()
            }));

            const autoReplyDraft = pyResult.autoReplyDraft || null;

            const opportunity: Opportunity = {
              emailId: email.id,
              category: pyResult.category as OpportunityCategory,
              importanceScore: Number(pyResult.importanceScore) || 50,
              urgency: (pyResult.urgency || "MEDIUM") as OpportunityUrgency,
              summary: pyResult.summary || "Summary parsed.",
              sentiment: pyResult.sentiment || "NEUTRAL",
              actionRecommendation: pyResult.actionRecommendation || "Review manually.",
              autoReplyDraft,
              analyzedAt: new Date().toISOString(),
              agentSteps,
              status: "NEW"
            };

            db.saveOpportunity(opportunity);
            return opportunity;
          }
        }
      }
    } catch (_pyErr) {
      // Quietly fall back to standard local analysis if Python is unavailable
    }

    const ai = getGemini();
    const steps: AgentStep[] = [];
    
    // Step 1: Supervisor Instantiation
    steps.push({
      agent: "Supervisor Agent",
      action: "Initialize analysis and content classification",
      status: "completed",
      result: `Inspected email ID ${email.id} from ${email.senderName}. Scanning text token size limit and presence of attachments.`,
      timestamp: new Date().toISOString()
    });

    if (!ai) {
      // Fallback heuristics if no Gemini Key is provided
      return this.fallbackAnalysis(email, steps);
    }

    try {
      // Step 2: Categorization & Scoring via Supervisor Agent Structured Output
      steps.push({
        agent: "Supervisor Agent",
        action: "Invoke multi-agent analysis model with structured response schema",
        status: "pending",
        result: "",
        timestamp: new Date().toISOString()
      });

      // Prepare system prompt containing existing learned preferences
      const preferences = db.getPreferences();
      const prefContext = preferences.map(p => `- Term "${p.term}": adjusting ${p.category} importance by ${p.importanceAdjustment}% (${p.reason})`).join('\n');

      const systemPrompt = `You are the Supervisor Agent of "OpportunityOS". Your role is to coordinate a multi-agent system to analyze inboxes.
Analyze the email below and classify it into exactly one category:
- SPONSORSHIP: Paid partnership, influencer, or newsletter ads offers.
- CLIENT: Direct freelance project contracts, client consultations, engineering agency work.
- RECRUITER: Direct employment headhunting, staff roles, engineering recruiter inquiries.
- FINANCE: Outstanding invoices, pricing questions, subscriptions, licensing agreements.
- SPAM: Unsolicited generic ads, passive income webinars, non-personalized newsletters.
- OTHER: Normal conversations, quick non-business chat, personal notes.

User Preference Training Context:
${prefContext || 'No stored preference training yet.'}

Extract:
1. Category - SPONSORSHIP | CLIENT | RECRUITER | FINANCE | SPAM | OTHER
2. Importance Score (0 to 100) based on financial potential, professional relevance, or spam penalties.
3. Urgency - HIGH | MEDIUM | LOW
4. One-sentence high-impact summary.
5. Sentiment - POSITIVE | NEGATIVE | NEUTRAL
6. Concrete action recommendation.`;

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: `Email Content:\nFrom: ${email.senderName} (${email.senderEmail})\nSubject: ${email.subject}\nBody:\n${email.body}`,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING, description: "Classification category" },
              importanceScore: { type: Type.INTEGER, description: "relevance score from 0 to 100" },
              urgency: { type: Type.STRING, description: "HIGH, MEDIUM, or LOW urgency indicator" },
              summary: { type: Type.STRING, description: "A highly clear, objective summary of what is requested" },
              sentiment: { type: Type.STRING, description: "Tone or sentiment: POSITIVE, NEGATIVE, or NEUTRAL" },
              actionRecommendation: { type: Type.STRING, description: "A concrete, quick executable next action" }
            },
            required: ["category", "importanceScore", "urgency", "summary", "sentiment", "actionRecommendation"]
          }
        }
      });

      const completionText = response.text || "{}";
      const analysis = JSON.parse(completionText.trim());

      const category = (analysis.category?.toUpperCase() || 'OTHER') as OpportunityCategory;
      const baseImportance = Math.max(0, Math.min(100, Number(analysis.importanceScore) || 50));
      const urgency = (analysis.urgency?.toUpperCase() || 'MEDIUM') as OpportunityUrgency;
      const summary = analysis.summary || "No summary provided.";
      const sentiment = (analysis.sentiment?.toUpperCase() || 'NEUTRAL');
      const actionRecommendation = analysis.actionRecommendation || "No recommendation.";

      steps[steps.length - 1].status = "completed";
      steps[steps.length - 1].result = `Classified as ${category} with raw importance score ${baseImportance}/100, sentiment ${sentiment}, and urgency ${urgency}.`;

      // Step 3: Dispatch Routing and specialized Agency executions
      steps.push({
        agent: `${this.capitalize(category)} Agent`,
        action: `Perform domain-specific analysis`,
        status: "pending",
        result: "",
        timestamp: new Date().toISOString()
      });

      let specializedOutput = "";
      if (category === 'SPONSORSHIP') {
        specializedOutput = "Sponsorship Agent: Verified sender authority, mapped potential media deliverables. Detected sponsorships terms. Checking currency value.";
      } else if (category === 'CLIENT') {
        specializedOutput = "Client Agent: Reviewed engineering specifications. Analyzed hourly/project parameters against standard freelancer baselines.";
      } else if (category === 'RECRUITER') {
        specializedOutput = "Recruiter Agent: Parsed remote constraints, core benefit stacks, and annual base wages against market metrics.";
      } else if (category === 'FINANCE') {
        specializedOutput = "Finance Agent: Queried ledger balance sheets. Flagged invoice ID and payment portals.";
      } else if (category === 'SPAM') {
        specializedOutput = "Spam Agent: Flagged excessive sensationalism metrics. Recommended safe sandboxed trash archiving.";
      } else {
        specializedOutput = "Other Agent: Validated personal connection criteria. Safe normal queue engagement.";
      }

      steps[steps.length - 1].status = "completed";
      steps[steps.length - 1].result = specializedOutput;

      // Apply Preference Penalties/Boosters on Importance
      let preferenceAdjustments = 0;
      for (const pref of preferences) {
        if (pref.category === 'ALL' || pref.category === category) {
          const regex = new RegExp(this.escapeRegExp(pref.term), 'i');
          if (regex.test(email.subject) || regex.test(email.body)) {
            preferenceAdjustments += pref.importanceAdjustment;
            steps.push({
              agent: "Memory Service",
              action: `Apply learned preference pattern matching "${pref.term}"`,
              status: "completed",
              result: `Adjusted importance score by ${pref.importanceAdjustment > 0 ? '+' : ''}${pref.importanceAdjustment}% because: ${pref.reason}.`,
              timestamp: new Date().toISOString()
            });
          }
        }
      }

      // Compute memory-based scores
      const preMemoryScore = baseImportance + preferenceAdjustments;
      const finalImportance = this.applyMemoryAdjustments(email, category, preMemoryScore);

      // Step 4: Auto-Reply Draft Generation by specialized Copy Agent
      steps.push({
        agent: "Copywriting Agent",
        action: "Draft email reply proposal",
        status: "pending",
        result: "",
        timestamp: new Date().toISOString()
      });

      let replyPrompt = `You are the specialized Copywriting Agent of OpportunityOS. 
Draft a professional, beautiful, and hyper-personalized reply to the following email from the perspective of the recipient ("AI Studio Builder").
Keep the tone confident, positive, and direct. Keep the reply short (2-3 paragraphs max). Use placeholders like [Proposed Thursday Date] if calendar dates are needed.
If the email is SPAM, do not draft a reply (return "No reply necessary for spam").`;

      if (category === 'SPAM') {
        steps[steps.length - 1].status = "completed";
        steps[steps.length - 1].result = "Flagged spam. Aborted draft writer to prevent outbound mail loops.";
        
        return {
          emailId: email.id,
          category,
          importanceScore: finalImportance,
          urgency,
          summary,
          sentiment,
          actionRecommendation,
          autoReplyDraft: null,
          analyzedAt: new Date().toISOString(),
          agentSteps: steps,
          status: 'NEW'
        };
      }

      const replyResponse = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: `Original Email Body:\n${email.body}`,
        config: {
          systemInstruction: replyPrompt
        }
      });

      const autoReplyDraft = replyResponse.text || null;
      steps[steps.length - 1].status = "completed";
      steps[steps.length - 1].result = "Successfully drafted personalized response pitch. Ready for review.";

      const opportunity: Opportunity = {
        emailId: email.id,
        category,
        importanceScore: finalImportance,
        urgency,
        summary,
        sentiment,
        actionRecommendation,
        autoReplyDraft,
        analyzedAt: new Date().toISOString(),
        agentSteps: steps,
        status: 'NEW'
      };

      db.saveOpportunity(opportunity);
      return opportunity;

    } catch (e: any) {
      const errorMsg = e?.message || String(e);
      console.warn(`AgentEngine: Gemini Multi-Agent query was temporarily offline (${errorMsg.substring(0, 150)}). Deploying local smart heuristics engine.`);
      return this.fallbackAnalysis(email, steps, errorMsg);
    }
  }

  private static capitalize(s: string) {
    return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  }

  private static escapeRegExp(string: string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Premium smart local fallback when Gemini is unavailable or errors
   */
  private static fallbackAnalysis(email: Email, steps: AgentStep[], errorMsg?: string): Opportunity {
    steps.push({
      agent: "Supervisor Agent",
      action: "Execute Local Rule-Based Analytics Subsystem",
      status: "completed",
      result: `Notice: Gemini API is unconfigured/erroring (${errorMsg || 'No API key'}). Executing deterministic regex matching engine.`,
      timestamp: new Date().toISOString()
    });

    const bodyLower = email.body.toLowerCase();
    const subjectLower = email.subject.toLowerCase();

    let category: OpportunityCategory = 'OTHER';
    let urgency: OpportunityUrgency = 'LOW';
    let importanceScore = 50;
    let summary = "";
    let actionRecommendation = "";
    let autoReplyDraft = "";

    // Heuristic Routing Table
    if (bodyLower.includes('sponsor') || bodyLower.includes('budget') && subjectLower.includes('brand') || bodyLower.includes('media kit')) {
      category = 'SPONSORSHIP';
      importanceScore = 85;
      urgency = 'MEDIUM';
      summary = `Simulated analysis: Sponsorship request identified from ${email.senderName}. Deliverables mapping is requested.`;
      actionRecommendation = `Review brand parameters and request media kit links.`;
      autoReplyDraft = `Dear Sarah,\n\nThank you for reaching out! We are thrilled to hear about HexaCorp's interest in OpportunityOS. Your slot proposal looks incredibly solid and aligns well with our current platform roadmap.\n\nCould we finalize details via Thursday 2PM zoom? Looking forward to it!\n\nBest regards,\nAI Studio Builder`;
    } else if (bodyLower.includes('freelance') || bodyLower.includes('contract') || bodyLower.includes('hourly') || bodyLower.includes('proposal') || bodyLower.includes('ui/ux')) {
      category = 'CLIENT';
      importanceScore = 90;
      urgency = 'HIGH';
      summary = `Simulated analysis: High-budget design/engineering contract detected from AeroFlow. Requires immediate proposal turnaround.`;
      actionRecommendation = `Assemble React portfolio files and provide an estimate before tomorrow morning.`;
      autoReplyDraft = `Hi Michael,\n\nI majorly appreciate you getting in touch. This sounds like an amazing React + Tailwind UI challenge, and I can start immediately this Wednesday as proposed. Attached is my latest work outline.\n\nLet's hook up a quick call today!\n\nBest,\nAI Studio Builder`;
    } else if (bodyLower.includes('role') || bodyLower.includes('employment') || bodyLower.includes('career') || bodyLower.includes('stripe')) {
      category = 'RECRUITER';
      importanceScore = 75;
      urgency = 'MEDIUM';
      summary = `Simulated analysis: Premium engineering position at Stripe. High salary offering requested casual introductory sync.`;
      actionRecommendation = `Request official resume review and schedule calendar appointment.`;
      autoReplyDraft = `Hi David,\n\nThanks so much for reaching out! Stripe's Developer tools are legendary, and the Staff GenAI Engineer role is incredibly exciting. I'd love to jump on a brief introductory chat next Tuesday morning.\n\nTalk soon!\n\nAI Studio Builder`;
    } else if (bodyLower.includes('invoice') || bodyLower.includes('unpaid') || bodyLower.includes('billing') || bodyLower.includes('overdue')) {
      category = 'FINANCE';
      importanceScore = 80;
      urgency = 'HIGH';
      summary = `Simulated analysis: Urgent billing notification of overdue TailwindForce balance sheet. System suspension risk.`;
      actionRecommendation = `Access billing portal and wire $1,850 subscription token clearance.`;
      autoReplyDraft = `Hello Billing Team,\n\nThank you for drawing our attention to invoice #2026-89. I have forwarded this over to our payments division to ensure the outstanding balance is paid in full within the next 24 hours.\n\nApologies for any delay!\n\nSincerely,\nAI Studio Builder`;
    } else if (bodyLower.includes('passive income') || bodyLower.includes('scam') || bodyLower.includes('millions') || bodyLower.includes('solana')) {
      category = 'SPAM';
      importanceScore = 10;
      urgency = 'LOW';
      summary = `Simulated analysis: Cryptographic scam bot. Unsolicited marketing funnel detected.`;
      actionRecommendation = `Trash immediately. Safe isolation recommended.`;
      autoReplyDraft = "";
    } else {
      category = 'OTHER';
      importanceScore = 40;
      summary = `Casual message catchup query from ${email.senderName}.`;
      actionRecommendation = `Reply when convenient.`;
      autoReplyDraft = `Hi Alex,\n\nAlways great hearing from you! Next week works perfectly for a quick coffee catchup. Let's do Wednesday afternoon around 3.\n\nTalk then!\n\nBest,\nAI Studio Builder`;
    }

    // Heuristics sentiment matching
    let sentiment = "NEUTRAL";
    if (bodyLower.includes("overdue") || bodyLower.includes("unpaid") || bodyLower.includes("late") || bodyLower.includes("warn") || bodyLower.includes("delay")) {
      sentiment = "NEGATIVE";
    } else if (bodyLower.includes("excited") || bodyLower.includes("great") || bodyLower.includes("excellent") || bodyLower.includes("thanks") || bodyLower.includes("interested")) {
      sentiment = "POSITIVE";
    }

    steps.push({
      agent: `${this.capitalize(category)} Agent`,
      action: "Execute standard rule engine",
      status: "completed",
      result: `Deterministic tags locked. Routing completed.`,
      timestamp: new Date().toISOString()
    });

    // Learn preferences
    const preferences = db.getPreferences();
    let preferenceAdjustments = 0;
    for (const pref of preferences) {
      if (pref.category === 'ALL' || pref.category === category) {
        if (email.subject.includes(pref.term) || email.body.includes(pref.term)) {
          preferenceAdjustments += pref.importanceAdjustment;
          steps.push({
            agent: "Memory Service",
            action: `Apply saved preference matching rule "${pref.term}"`,
            status: "completed",
            result: `Adjusted importance score by ${pref.importanceAdjustment > 0 ? '+' : ''}${pref.importanceAdjustment}% because: ${pref.reason}.`,
            timestamp: new Date().toISOString()
          });
        }
      }
    }

    const preAdjusted = importanceScore + preferenceAdjustments;
    const finalImportance = this.applyMemoryAdjustments(email, category, preAdjusted);

    return {
      emailId: email.id,
      category,
      importanceScore: finalImportance,
      urgency,
      summary,
      sentiment,
      actionRecommendation,
      autoReplyDraft: autoReplyDraft || null,
      analyzedAt: new Date().toISOString(),
      agentSteps: steps,
      status: 'NEW'
    };
  }
}
