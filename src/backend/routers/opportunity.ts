/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from "express";
import { db } from "../db.js";
import { AgentEngine } from "../services/agentEngine.js";
import { RAGEngine } from "../services/ragEngine.js";
import { GmailService } from "../services/gmailService.js";
import { MemoryService } from "../services/memoryService.js";
import { Opportunity, OpportunityCategory, RealtimeAgentTrace } from "../../types.js";
import { runOpportunityOSTests } from "../../tests/agent.test.js";

const router = express.Router();

// Helper to check Auth Headers
const getBearerToken = (req: Request): string => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return "";
  return authHeader.split(" ")[1];
};

/**
 * GET /api/emails - Get inbox emails with opportunity overlay
 */
router.get("/emails", async (req: Request, res: Response) => {
  try {
    const emails = db.getEmails();
    const opportunities = db.getOpportunities();
    
    const overlay = emails.map(email => ({
      ...email,
      opportunity: opportunities[email.id] || null
    }));

    res.json({ emails: overlay });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/sync - Sync incoming emails (supports real Gmail OAuth + simulated sandbox loads)
 */
router.post("/sync", async (req: Request, res: Response) => {
  const token = getBearerToken(req);
  const mode = db.getActiveMode();

  try {
    if (mode === "LIVE" && token) {
      const realEmails = await GmailService.fetchRealEmails(token, 10);
      res.json({ 
        success: true, 
        mode: "LIVE", 
        count: realEmails.length,
        message: `Synced ${realEmails.length} messages from official Gmail API.`
      });
    } else {
      // Sandbox mode: if there's no emails, reload default ones. Otherwise, keep them.
      const current = db.getEmails();
      if (current.length === 0) {
        db.setActiveMode('SANDBOX');
        res.json({ 
          success: true, 
          mode: "SANDBOX", 
          count: current.length,
          message: "Loaded 7 default complex creator mock emails in Sandbox Mode." 
        });
      } else {
        res.json({
          success: true,
          mode: "SANDBOX",
          count: current.length,
          message: "Sandbox index already initialized. Synced 0 new items."
        });
      }
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/analyze/:emailId - Run Supervisor & Multi-Agent workflow
 */
router.post("/analyze/:emailId", async (req: Request, res: Response) => {
  const { emailId } = req.params;
  try {
    const email = db.getEmailById(emailId);
    if (!email) {
       res.status(404).json({ error: "Email not found." });
       return;
    }

    const opportunity = await AgentEngine.analyzeEmail(email);
    res.json({ opportunity });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/analyze-all - Scan entire index
 */
router.post("/analyze-all", async (req: Request, res: Response) => {
  try {
    const emails = db.getEmails();
    const results: Opportunity[] = [];
    
    for (const email of emails) {
      const op = await AgentEngine.analyzeEmail(email);
      results.push(op);
    }

    res.json({ count: results.length, opportunities: results });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/search - Semantic vector and hybrid query
 */
router.get("/search", async (req: Request, res: Response) => {
  const query = (req.query.q as string) || "";
  try {
    const results = await RAGEngine.query(query);
    res.json({ query, results });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/digest - Formulate the Daily Focus digest
 */
router.get("/digest", async (req: Request, res: Response) => {
  const instructions = (req.query.instructions as string) || "";
  try {
    const digest = await MemoryService.generateDailyDigest(instructions);
    res.json({ digest });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/preferences - learned weights
 */
router.get("/preferences", async (req: Request, res: Response) => {
  res.json({ preferences: db.getPreferences() });
});

/**
 * POST /api/preferences - Add user rule
 */
router.post("/preferences", async (req: Request, res: Response) => {
  const { term, category, importanceAdjustment, reason } = req.body;
  try {
    const pref = {
      id: `pref_${Date.now()}`,
      term,
      category: category as any,
      importanceAdjustment: Number(importanceAdjustment) || 10,
      reason: reason || "Manual User configuration rule.",
      createdAt: new Date().toISOString()
    };
    db.savePreference(pref);
    res.json({ success: true, preference: pref });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /api/preferences/:id - Delete rule
 */
router.delete("/preferences/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    db.deletePreference(id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/stats - Analytical summary metrics
 */
router.get("/stats", async (req: Request, res: Response) => {
  try {
    const emails = db.getEmails();
    const opportunities = Object.values(db.getOpportunities());

    // Category distribution
    const categories: OpportunityCategory[] = ['SPONSORSHIP', 'CLIENT', 'RECRUITER', 'FINANCE', 'SPAM', 'OTHER'];
    const distribution = categories.map(cat => {
      const catOps = opportunities.filter(o => o.category === cat);
      const colors = {
        SPONSORSHIP: "#10B981", // Emerald
        CLIENT: "#3B82F6", // Blue
        RECRUITER: "#8B5CF6", // Purple
        FINANCE: "#F59E0B", // Amber
        SPAM: "#EF4444", // Red
        OTHER: "#6B7280" // Gray
      };
      
      return {
        category: cat,
        count: catOps.length,
        avgImportance: catOps.length > 0 ? Math.round(catOps.reduce((sum, o) => sum + o.importanceScore, 0) / catOps.length) : 0,
        color: colors[cat]
      };
    });

    const highPriorityCount = opportunities.filter(o => o.importanceScore >= 75).length;
    const totalCount = emails.length;
    const responseCount = opportunities.filter(o => o.status === 'REPLIED').length;

    res.json({
      totalCount,
      analyzedCount: opportunities.length,
      highPriorityCount,
      responseCount,
      distribution
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/settings/mode - Change environment mode
 */
router.post("/settings/mode", async (req: Request, res: Response) => {
  const { mode } = req.body;
  if (mode !== 'SANDBOX' && mode !== 'LIVE') {
     res.status(400).json({ error: "Invalid platform mode coordinate." });
     return;
  }
  db.setActiveMode(mode);
  if (mode === 'SANDBOX') {
    db.clearEmails();
    // Re-fill defaults
    await db.getEmails();
  }
  res.json({ success: true, mode });
});

/**
 * POST /api/opportunity/status - Mark replied, star or archive
 */
router.post("/opportunity/status", async (req: Request, res: Response) => {
  const { emailId, status } = req.body;
  try {
    const op = db.getOpportunityByEmailId(emailId);
    if (!op) {
       res.status(404).json({ error: "Opportunity status query failed." });
       return;
    }
    op.status = status;
    db.saveOpportunity(op);
    res.json({ success: true, opportunity: op });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


/**
 * POST /api/reply/send - Outbound email draft release (Google Workspace confirmation required on client-side)
 */
router.post("/reply/send", async (req: Request, res: Response) => {
  const { emailId, subject, body } = req.body;
  const token = getBearerToken(req);
  const mode = db.getActiveMode();

  try {
    if (mode === 'LIVE' && token) {
      // 1. Fetch original message to get thread details
      const detailUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${emailId}`;
      const detailRes = await fetch(detailUrl, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!detailRes.ok) {
        throw new Error("Failed fetching original message parent thread id.");
      }
      
      const original = await detailRes.json();
      const threadId = original.threadId;

      // 2. Draft raw MIME emails payload
      const headers = [
        `Subject: ${subject}`,
        `In-Reply-To: <${emailId}>`,
        `References: <${emailId}>`,
        `Content-Type: text/plain; charset="UTF-8"`,
        `Content-Transfer-Encoding: base64`,
        ""
      ].join("\n");
      
      const b64Data = btoa(unescape(encodeURIComponent(headers + body)));
      
      // Send draft via Gmail API
      const sendUrl = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
      const sendRes = await fetch(sendUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          raw: b64Data.replace(/\+/g, "-").replace(/\//g, "_"),
          threadId
        })
      });

      if (!sendRes.ok) {
        throw new Error(`Gmail API failed outgoing message with code: ${sendRes.status}`);
      }
    }

    // Capture success state and cache status update in db
    const op = db.getOpportunityByEmailId(emailId);
    if (op) {
      op.status = 'REPLIED';
      db.saveOpportunity(op);
      // Auto-log replying interaction in history
      db.logAction(emailId, 'REPLY');
    }

    res.json({
      success: true,
      message: `Successfully released response draft via the secure outbound gateway.`
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/memory - Get all persistent memory values
 */
router.get("/memory", (req: Request, res: Response) => {
  try {
    res.json({
      userPreferenceMemory: db.getUserPreferenceMemory(),
      semanticMemory: db.getSemanticMemory(),
      interactionHistory: db.getInteractionHistory()
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/memory/interaction - Log interaction history
 */
router.post("/memory/interaction", (req: Request, res: Response) => {
  const { emailId, action } = req.body;
  if (!emailId || !action) {
    res.status(400).json({ error: "Missing required params: emailId, action" });
    return;
  }
  try {
    db.logAction(emailId, action);
    res.json({ success: true, message: `Logged actions ${action} for email ${emailId}.` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/memory/feedback - Submit explicit user feedback and trigger priority recalculations
 */
router.post("/memory/feedback", (req: Request, res: Response) => {
  const { emailId, feedbackType, comment } = req.body;
  if (!emailId || !feedbackType) {
    res.status(400).json({ error: "Missing required params: emailId, feedbackType" });
    return;
  }
  try {
    const feedback = db.submitFeedback(emailId, feedbackType, comment);
    if (!feedback) {
      res.status(400).json({ error: "Could not record feedback. Email id not found." });
      return;
    }
    res.json({ success: true, feedback });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/memory/semantic - Modify important companies, recurring clients, or focus keywords
 */
router.post("/memory/semantic", (req: Request, res: Response) => {
  const { importantCompanies, recurringClients, userPriorities } = req.body;
  try {
    const currentMemory = db.getSemanticMemory();
    if (Array.isArray(importantCompanies)) currentMemory.importantCompanies = importantCompanies;
    if (Array.isArray(recurringClients)) currentMemory.recurringClients = recurringClients;
    if (Array.isArray(userPriorities)) currentMemory.userPriorities = userPriorities;
    
    db.saveSemanticMemory(currentMemory);
    res.json({ success: true, semanticMemory: currentMemory });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/run-tests - Live trigger to execute the TypeScript OpportunityOS test suites
 */
router.get("/run-tests", async (req: Request, res: Response) => {
  try {
    const passed = await runOpportunityOSTests();
    res.json({ success: true, testsPassed: passed });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
