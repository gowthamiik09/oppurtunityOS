/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Email, Opportunity, RAGQueryResult } from "../../types.js";
import { getGemini } from "./agentEngine.js";
import { db } from "../db.js";

// Embedding cache to avoid redundant API calls
const embeddingCache: Record<string, number[]> = {};

/**
 * Hybrid search engine with semantic embeddings (Gemini) and term matching fallback.
 * Simulates a vector database (like Chroma/Qdrant) inside process memory for speed and sandboxing robustness.
 */
export class RAGEngine {
  /**
   * Generates a 768-dimension vector embedding using gemini-embedding-2-preview.
   * If Gemini is unavailable, returns a content hash-based numeric vector.
   */
  private static async getEmbedding(text: string): Promise<number[]> {
    const cacheKey = text.substring(0, 100);
    if (embeddingCache[cacheKey]) {
      return embeddingCache[cacheKey];
    }

    const ai = getGemini();
    if (ai) {
      try {
        const response: any = await ai.models.embedContent({
          model: "text-embedding-004",
          contents: text,
        });
        
        const embeddingObj = response?.embedding || (response?.embeddings && response?.embeddings[0]) || response?.embeddings;
        if (embeddingObj?.values) {
          const vals: number[] = embeddingObj.values;
          embeddingCache[cacheKey] = vals;
          return vals;
        }
      } catch (e) {
        console.warn("RAG: Gemini embedding error, falling back to pseudo-embeddings. Error:", e);
      }
    }

    // High fidelity deterministic pseudo-embedding generator
    const pseudo: number[] = new Array(128).fill(0);
    const chars = text.toLowerCase();
    for (let i = 0; i < chars.length; i++) {
      const code = chars.charCodeAt(i);
      pseudo[i % 128] += code / 255;
    }
    // Normalize vector
    const mag = Math.sqrt(pseudo.reduce((sum, v) => sum + v * v, 0)) || 1;
    const norm = pseudo.map(v => v / mag);
    embeddingCache[cacheKey] = norm;
    return norm;
  }

  private static cosineSimilarity(a: number[], b: number[]): number {
    const len = Math.min(a.length, b.length);
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < len; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
  }

  /**
   * Execute Hybrid search over the available DB inboxes
   */
  public static async query(userQuery: string): Promise<RAGQueryResult[]> {
    const emails = db.getEmails();
    const opportunities = db.getOpportunities();
    const queryLower = userQuery.toLowerCase();

    // 1. Check if the microservice Python FastAPI (Phase 2) is online and respond dynamically
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 200); // 200ms quick check
      const pyHealthRes = await fetch("http://localhost:8000/health", { signal: controller.signal });
      clearTimeout(timeoutId);
      
      if (pyHealthRes.ok) {
        console.log("[RAGEngine] Python FastAPI Service detected. Delegating semantic vector query...");
        const pySearchRes = await fetch(`http://localhost:8000/api/emails/search?q=${encodeURIComponent(userQuery)}`);
        if (pySearchRes.ok) {
          const pyMatches = await pySearchRes.json() as any[];
          return pyMatches.map((match: any) => ({
            email: {
              ...match.email,
              isRealGmail: match.email.isRealGmail ?? true,
              attachments: match.email.attachments ?? []
            } as Email,
            opportunity: opportunities[match.email.id] || null,
            score: match.score,
            matchedParagraphs: match.matched_chunks || []
          }));
        }
      }
    } catch (_err) {
      // Offline fallback: use local smart vector heuristics
    }
    
    const queryVector = await this.getEmbedding(userQuery);
    const results: RAGQueryResult[] = [];

    for (const email of emails) {
      const opportunity = opportunities[email.id];
      const emailText = `${email.subject} ${email.snippet} ${email.body}`;
      const emailLower = emailText.toLowerCase();

      // Part 1: Semantic (Cosine Similarity)
      const emailVector = await this.getEmbedding(emailText);
      const semanticScore = this.cosineSimilarity(queryVector, emailVector);

      // Part 2: Keyword Similarity Heuristic (BM25 equivalent)
      const queryTerms = queryLower.split(/\s+/).filter(t => t.length > 2);
      let keywordMatches = 0;
      const matchedParagraphs: string[] = [];

      for (const term of queryTerms) {
        if (emailLower.includes(term)) {
          keywordMatches++;
        }
      }

      // Extract matching paragraphs
      const paragraphs = email.body.split(/\n\n+/);
      for (const para of paragraphs) {
        for (const term of queryTerms) {
          if (para.toLowerCase().includes(term) && !matchedParagraphs.includes(para)) {
            matchedParagraphs.push(para.trim());
          }
        }
      }

      const keywordRatio = queryTerms.length > 0 ? (keywordMatches / queryTerms.length) : 0;
      
      // Part 3: Hybrid Blend (60% Semantic, 40% Keyword)
      let score = (semanticScore * 0.6) + (keywordRatio * 0.4);

      // Boost score if specific priority indicators match (Cross-Encoder style boosting)
      if (queryLower.includes('sponsor') && emailLower.includes('sponsorship')) score += 0.15;
      if (queryLower.includes('unpaid') || queryLower.includes('invoice') && emailLower.includes('invoice')) score += 0.15;
      if (queryLower.includes('urgent') && (emailLower.includes('urgent') || opportunity?.urgency === 'HIGH')) score += 0.2;

      // Bound score between 0 and 1
      const finalScore = Math.min(1, Math.max(0, score));

      if (finalScore >= 0.25 || queryTerms.length === 0) {
        results.push({
          email,
          opportunity,
          score: Math.round(finalScore * 100) / 100,
          matchedParagraphs: matchedParagraphs.slice(0, 2)
        });
      }
    }

    // Sort results by score descending
    return results.sort((a, b) => b.score - a.score);
  }
}
