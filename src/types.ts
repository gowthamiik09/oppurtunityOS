/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Email Types
export interface EmailAttachment {
  name: string;
  mimeType: string;
  sizeKb: number;
  contentBase64?: string; // Optional embedded content for PDF/TXT simulation
}

export interface Email {
  id: string;
  threadId: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  body: string;
  snippet: string;
  date: string;
  isRead: boolean;
  isRealGmail?: boolean;
  attachments: EmailAttachment[];
}

// AI Opportunity Analysis Types
export type OpportunityCategory = 
  | 'SPONSORSHIP' 
  | 'CLIENT' 
  | 'RECRUITER' 
  | 'FINANCE' 
  | 'SPAM' 
  | 'OTHER';

export type OpportunityUrgency = 'HIGH' | 'MEDIUM' | 'LOW';

export interface AgentStep {
  agent: string;
  action: string;
  status: 'pending' | 'completed' | 'failed';
  result: string;
  timestamp: string;
}

export interface Opportunity {
  emailId: string;
  category: OpportunityCategory;
  importanceScore: number; // 0 to 100
  urgency: OpportunityUrgency;
  summary: string;
  sentiment: string; // e.g. "POSITIVE" | "NEGATIVE" | "NEUTRAL"
  actionRecommendation: string;
  autoReplyDraft: string | null;
  analyzedAt: string;
  agentSteps: AgentStep[];
  status: 'NEW' | 'REPLIED' | 'ARCHIVED' | 'STARRED';
}

// User Preference Memory
export interface UserFeedbackRecord {
  id: string;
  emailId: string;
  senderEmail: string;
  category: OpportunityCategory | 'OTHER';
  feedbackType: 'positive' | 'negative';
  timestamp: string;
}

export interface UserPreferenceMemory {
  frequentlyRepliedSenders: Record<string, number>; // Maps senderEmail -> count of direct replies
  preferredCategories: Record<string, number>; // Maps category -> engagement weight (positive counts)
  userFeedback: UserFeedbackRecord[]; // Persistent user rating feedback
  responsePatterns: string[]; // Track common tones/signatures used
}

// Semantic Memory
export interface SemanticMemory {
  importantCompanies: string[]; // Saved companies of high priority
  recurringClients: string[]; // Client names engaged frequently
  userPriorities: string[]; // Active priority keywords / tags e.g. "React", "consulting"
}

// Interaction History
export interface InteractionHistoryItem {
  id: string;
  emailId: string;
  action: 'OPEN' | 'REPLY' | 'IGNORE' | 'ARCHIVE';
  timestamp: string;
}

// Search and RAG Types
export interface RAGQueryResult {
  email: Email;
  opportunity?: Opportunity;
  score: number; // Cosine similarity or relevance rating
  matchedParagraphs: string[];
}

export interface PreferenceLearningPattern {
  id: string;
  term: string; // "under $1000", "sponsor", "recruiting matching salary"
  category: OpportunityCategory | 'ALL';
  importanceAdjustment: number; // e.g. +20 or -15
  reason: string;
  createdAt: string;
}

// Dashboard statistics
export interface CategoryStat {
  category: OpportunityCategory;
  count: number;
  avgImportance: number;
  color: string;
}

export interface DailyDigest {
  date: string;
  criticalSummary: string;
  topOpportunities: Array<{
    emailId: string;
    subject: string;
    sender: string;
    summary: string;
    importanceScore: number;
    action: string;
  }>;
  overallHealthScore: number; // 0-100 indicating inbox focus rating
  systemInstruction?: string;
}

export interface RealtimeAgentTrace {
  id: string;
  timestamp: string;
  actor: string; // "Supervisor", "Sponsorship Agent", "Client Agent", etc.
  message: string;
  type: 'info' | 'decision' | 'success' | 'warning';
}
