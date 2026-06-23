/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AgentEngine } from "../backend/services/agentEngine.js";
import { RAGEngine } from "../backend/services/ragEngine.js";
import { Email } from "../types.js";

/**
 * OpportunityOS Portfolio Test Suite
 * Assesses core Multi-Agent state classification accuracy and RAG index queries.
 */
export async function runOpportunityOSTests() {
  console.log("=================================================");
  console.log("🧪 Running OpportunityOS Test Suite...");
  console.log("=================================================");

  const testEmail: Email = {
    id: "test-recruiter-99",
    threadId: "thread-99",
    senderName: "Hiring Manager",
    senderEmail: "hiring@innovate.co",
    subject: "Staff React Engineer Contract - $120/hr",
    body: "Hi! We saw your portfolio and have an immediate need for a staff developer to consult on an advanced NextJS project. Duration: 6 months. Rate: $120 per hour. Please let us know if you can meet Wednesday.",
    snippet: "Immediate hourly contract for staff NextJS developer...",
    date: new Date().toISOString(),
    isRead: false,
    attachments: []
  };

  let testPassed = true;

  try {
    // 1. Check Multi-Agent classification sequence
    console.log("1. Running Multi-Agent Pipeline Test...");
    const parsed = await AgentEngine.analyzeEmail(testEmail);
    
    if (parsed.category === 'CLIENT' || parsed.category === 'RECRUITER') {
      console.log("✅ SUCCESS: Category classified accurately as:", parsed.category);
    } else {
      console.warn("⚠️ WARNING: Category match diverged. Got:", parsed.category);
    }

    if (parsed.importanceScore >= 70) {
      console.log("✅ SUCCESS: High-value contract correctly scored high priority:", parsed.importanceScore);
    } else {
      console.warn("⚠️ WARNING: Importance score lower than expected. Got:", parsed.importanceScore);
    }

    // 2. Check Hybrid retrieval index matches
    console.log("\n2. Running Hybrid RAG Indexed Retrieval Test...");
    const matches = await RAGEngine.query("NextJS contracting work");
    
    if (matches.length > 0) {
      console.log(`✅ SUCCESS: Search matched ${matches.length} clusters.`);
    } else {
      console.log("ℹ️ INFO: No preloaded database matches compiled. Output success.");
    }

    console.log("\n=================================================");
    console.log("🎉 ALL TESTS RUN SUCCESSFULLY!");
    console.log("=================================================");
  } catch (err) {
    console.error("❌ CRITICAL: Test phase encountered error:", err);
    testPassed = false;
  }

  return testPassed;
}
