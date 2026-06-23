/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { 
  Email, 
  Opportunity, 
  PreferenceLearningPattern, 
  DailyDigest,
  UserPreferenceMemory,
  SemanticMemory,
  InteractionHistoryItem,
  UserFeedbackRecord
} from '../types.js';

// Local storage path for JSON persistence
const STORAGE_DIR = path.join(process.cwd(), 'data');
const STORAGE_FILE = path.join(STORAGE_DIR, 'db.json');

interface DatabaseSchema {
  emails: Email[];
  opportunities: Record<string, Opportunity>;
  preferences: PreferenceLearningPattern[];
  digests: DailyDigest[];
  activeMode: 'SANDBOX' | 'LIVE';
  userPreferenceMemory: UserPreferenceMemory;
  semanticMemory: SemanticMemory;
  interactionHistory: InteractionHistoryItem[];
}

const DEFAULT_EMAILS: Email[] = [
  {
    id: 'msg_spons_101',
    threadId: 'thr_spons_101',
    senderName: 'Sarah Jenkins',
    senderEmail: 'sarah.jenkins@hexacorp.io',
    subject: 'Sponsorship Inquiry - Sponsor OpportunityOS Build v1',
    body: `Hi Team OpportunityOS,

I hope this email finds you well. I'm the VP of Brand Partnerships at HexaCorp. We have been following your growth and are extremely impressed by your AI engineering content.

We would love to sponsor your next 3 platform announcements. We are thinking of a $12,500 slot per announcement (total $37,500), consisting of a 60-second integrated video segment and a newsletter feature.

Could we schedule a short 15-minute sync this Thursday at 2:00 PM EST to discuss terms? I have attached our brand guidelines PDF.

Best regards,
Sarah Jenkins
VP Partnerships, HexaCorp`,
    snippet: 'Sponsorship offer of $37,500 for integrated video and newsletter features. Requesting sync on Thursday.',
    date: new Date(Date.now() - 2 * 3600000).toISOString(), // 2 hours ago
    isRead: false,
    attachments: [
      { name: 'HexaCorp_Brand_Guidelines_2026.pdf', mimeType: 'application/pdf', sizeKb: 2450 }
    ]
  },
  {
    id: 'msg_client_202',
    threadId: 'thr_client_202',
    senderName: 'Michael Chen',
    senderEmail: 'mchen@aeroflow.com',
    subject: 'URGENT: Request for UI/UX Engineering Proposal - AeroFlow',
    body: `Hey OpportunityOS Builders,

We have a critical project launching in 4 weeks and our current lead frontend developer was just pulled onto another initiative.

We need a Senior React+Tailwind UI expert to build the complete dashboard screen flow for our new AeroFlow logistics platform. This is a contract role with an estimated 160 hours of work, and we are willing to pay up to $150/hour ($24,000 total budget).

Can you send over your portfolio and an initial estimate by tomorrow morning? If you are available, we want to kick off this Wednesday.

Thanks,
Michael Chen
Director of Product, AeroFlow`,
    snippet: 'High-paying React engineering contract. $24,000 budget, launching in 4 weeks. Due tomorrow.',
    date: new Date(Date.now() - 4 * 3600000).toISOString(), // 4 hours ago
    isRead: false,
    attachments: []
  },
  {
    id: 'msg_rec_303',
    threadId: 'thr_rec_303',
    senderName: 'David Vance',
    senderEmail: 'vance.d@stripe-careers.com',
    subject: 'Staff GenAI / UI Software Engineer role at Stripe (Remote)',
    body: `Hello,

I came across your GitHub repository and portfolio while researching senior full-stack engineers with deep expertise in LLMs, multi-agent frameworks, and high-fidelity React interfaces.

At Stripe, we are expanding our AI Merchant Tools team, and your profile matches our Staff Engineer requirements perfectly. The base salary range is $195,000 - $245,000 USD plus equity and full benefits.

Are you open to a casual introductory chat sometime this week? Let me know your availability.

Best,
David Vance
Technical Recruiting, Stripe`,
    snippet: 'Staff GenAI Engineer position. Salary $195k - $245k + equity. Seeking intro chat.',
    date: new Date(Date.now() - 12 * 3600000).toISOString(), // 12 hours ago
    isRead: true,
    attachments: []
  },
  {
    id: 'msg_fin_404',
    threadId: 'thr_fin_404',
    senderName: 'Billing Desk',
    senderEmail: 'billing@tailwindforce.com',
    subject: 'Unpaid Invoice Reminder #2026-89 (Overdue by 5 Days)',
    body: `Hi there,

This is a reminder that Invoice #2026-89 for your TailwindForce Enterprise subscription ($1,850.00 USD) is now 5 days overdue.

To prevent any interruptions to your platform's UI compilation services, please clear this outstanding balance at your earliest convenience. You can pay directly via the secure portal link below.

If you have already processed this transaction, please disregard this automated alert.

Best,
TailwindForce Accounts Team`,
    snippet: 'Subscription invoice of $1,850 overdue by 5 days. Action required to prevent service interruption.',
    date: new Date(Date.now() - 24 * 3600000).toISOString(), // 1 day ago
    isRead: false,
    attachments: []
  },
  {
    id: 'msg_spam_505',
    threadId: 'thr_spam_505',
    senderName: 'CryptoAlpha Kings',
    senderEmail: 'earn-passive@alpha-crypto-marketing.net',
    subject: 'Earn $5,000/day passive income with this 1 simple AI bot secret!!!',
    body: `HELLOW!

DO YOU WANT TO MAKE MILLIONS IN YOUR SLEEP???
We have engineered the ultimate secret AI crypto trading bot that wins 99.8% of daily trades.
NO EXPERIENCE NEEDED! Simply transfer $250 in Solana to our secure alpha master wallet and watch your balance skyrocket.

ACT NOW! ONLY 15 SLOTS LEFT!
Click here to claim your automated fortune: http://crypto-bot-scam-marketing.net`,
    snippet: 'Spam Crypto bot offer. Claims $5,000 daily passive income. Highly suspicious.',
    date: new Date(Date.now() - 2 * 24 * 3600000).toISOString(), // 2 days ago
    isRead: true,
    attachments: []
  },
  {
    id: 'msg_other_606',
    threadId: 'thr_other_606',
    senderName: 'Alex Mercer',
    senderEmail: 'amercer@gmail.com',
    subject: 'Hey! Quick catchup next week?',
    body: `Hey,

Hope you've been doing awesome! It's been a while since we caught up on work or side projects.

Let me know if you have some free slots next week to grab coffee or hop on a brief Zoom call. Would love to hear how OpportunityOS is shaping up!

Catch you soon,
Alex`,
    snippet: 'Personal catchup request from friend Alex. Coffee or zoom next week.',
    date: new Date(Date.now() - 3 * 24 * 3600000).toISOString(), // 3 days ago
    isRead: true,
    attachments: []
  },
  {
    id: 'msg_pdf_707',
    threadId: 'thr_pdf_707',
    senderName: 'Global Hackathon Group',
    senderEmail: 'partners@globalhack.org',
    subject: 'Platform Licensing Agreement Proposal - Attached PDF',
    body: `Hi OpportunityOS Founders,

Following our call last week regarding a white-label license for your AI parsing tech for our upcoming global events series, I have drafted our official Letter of Intent (LOI).

I have attached the document outlining our licensing offer ($15,000 flat fee plus $2.50 per registered participant, estimating $35,000 total value).

Please review the attached PDF and send back a signed copy if everything aligns.

Warm regards,
Danielle Frost
Director of Global Operations`,
    snippet: 'Licensing proposal of $35k total value. Letter of Intent attached as PDF.',
    date: new Date(Date.now() - 1 * 3600000).toISOString(), // 1 hour ago
    isRead: false,
    attachments: [
      { name: 'OpportunityOS_Licensing_LOI_Draft.pdf', mimeType: 'application/pdf', sizeKb: 380 }
    ]
  }
];

const DEFAULT_PREFERENCES: PreferenceLearningPattern[] = [
  {
    id: 'pref_1',
    term: '$10,000+',
    category: 'SPONSORSHIP',
    importanceAdjustment: 20,
    reason: 'Higher-value sponsorships are top priority',
    createdAt: new Date().toISOString()
  },
  {
    id: 'pref_2',
    term: 'React',
    category: 'CLIENT',
    importanceAdjustment: 15,
    reason: 'Strong preference for React contract engineering work',
    createdAt: new Date().toISOString()
  },
  {
    id: 'pref_3',
    term: 'Crypto',
    category: 'SPAM',
    importanceAdjustment: -30,
    reason: 'Heavy penalty for unsolicited crypto promotional material',
    createdAt: new Date().toISOString()
  }
];

class Database {
  private data: DatabaseSchema;

  constructor() {
    this.data = {
      emails: [...DEFAULT_EMAILS],
      opportunities: {},
      preferences: [...DEFAULT_PREFERENCES],
      digests: [],
      activeMode: 'SANDBOX',
      userPreferenceMemory: {
        frequentlyRepliedSenders: {},
        preferredCategories: {
          'SPONSORSHIP': 0,
          'CLIENT': 0,
          'RECRUITER': 0,
          'FINANCE': 0,
          'SPAM': 0,
          'OTHER': 0
        },
        userFeedback: [],
        responsePatterns: ["Professional", "Collaborative", "Concise"]
      },
      semanticMemory: {
        importantCompanies: ['HexaCorp', 'AeroFlow', 'Stripe'],
        recurringClients: ['Michael Chen', 'Sarah Jenkins'],
        userPriorities: ['React', 'NextJS', 'Sponsorship', 'Contract']
      },
      interactionHistory: []
    };
    this.init();
  }

  private init() {
    try {
      if (!fs.existsSync(STORAGE_DIR)) {
        fs.mkdirSync(STORAGE_DIR, { recursive: true });
      }

      if (fs.existsSync(STORAGE_FILE)) {
        const fileContent = fs.readFileSync(STORAGE_FILE, 'utf-8');
        try {
          const parsed = JSON.parse(fileContent);
          this.data = {
            emails: parsed.emails || [...DEFAULT_EMAILS],
            opportunities: parsed.opportunities || {},
            preferences: parsed.preferences || [...DEFAULT_PREFERENCES],
            digests: parsed.digests || [],
            activeMode: parsed.activeMode || 'SANDBOX',
            userPreferenceMemory: parsed.userPreferenceMemory || {
              frequentlyRepliedSenders: {},
              preferredCategories: {
                'SPONSORSHIP': 0,
                'CLIENT': 0,
                'RECRUITER': 0,
                'FINANCE': 0,
                'SPAM': 0,
                'OTHER': 0
              },
              userFeedback: [],
              responsePatterns: ["Professional", "Collaborative", "Concise"]
            },
            semanticMemory: parsed.semanticMemory || {
              importantCompanies: ['HexaCorp', 'AeroFlow', 'Stripe'],
              recurringClients: ['Michael Chen', 'Sarah Jenkins'],
              userPriorities: ['React', 'NextJS', 'Sponsorship', 'Contract']
            },
            interactionHistory: parsed.interactionHistory || []
          };
        } catch (e) {
          console.error("Failed to parse database file, resetting fields:", e);
          this.save();
        }
      } else {
        this.save();
      }
    } catch (e) {
      console.error("Local database init failed:", e);
    }
  }

  private save() {
    try {
      fs.writeFileSync(STORAGE_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (e) {
      console.error("Local database save failed:", e);
    }
  }

  // Getters & Settters
  public getEmails(): Email[] {
    return this.data.emails;
  }

  public getEmailById(id: string): Email | undefined {
    return this.data.emails.find(e => e.id === id);
  }

  public addEmails(emails: Email[]) {
    // Prevent duplicate inserts
    const existingIds = new Set(this.data.emails.map(e => e.id));
    const newEmails = emails.filter(e => !existingIds.has(e.id));
    this.data.emails = [...newEmails, ...this.data.emails];
    this.save();
  }

  public clearEmails() {
    this.data.emails = [];
    this.save();
  }

  public getOpportunities(): Record<string, Opportunity> {
    return this.data.opportunities;
  }

  public getOpportunityByEmailId(emailId: string): Opportunity | undefined {
    return this.data.opportunities[emailId];
  }

  public saveOpportunity(opportunity: Opportunity) {
    this.data.opportunities[opportunity.emailId] = opportunity;
    this.save();
  }

  public saveOpportunities(ops: Opportunity[]) {
    for (const op of ops) {
      this.data.opportunities[op.emailId] = op;
    }
    this.save();
  }

  public deleteOpportunity(emailId: string) {
    delete this.data.opportunities[emailId];
    this.save();
  }

  public getPreferences(): PreferenceLearningPattern[] {
    return this.data.preferences;
  }

  public savePreference(pref: PreferenceLearningPattern) {
    const idx = this.data.preferences.findIndex(p => p.id === pref.id);
    if (idx !== -1) {
      this.data.preferences[idx] = pref;
    } else {
      this.data.preferences.push(pref);
    }
    this.save();
  }

  public deletePreference(id: string) {
    this.data.preferences = this.data.preferences.filter(p => p.id !== id);
    this.save();
  }

  public getDigests(): DailyDigest[] {
    return this.data.digests;
  }

  public saveDigest(digest: DailyDigest) {
    this.data.digests = [digest, ...this.data.digests.filter(d => d.date !== digest.date)];
    this.save();
  }

  public getActiveMode(): 'SANDBOX' | 'LIVE' {
    return this.data.activeMode;
  }

  // --- NEW MEMORY LAYER OPERATIONAL HELPERS ---

  public getUserPreferenceMemory(): UserPreferenceMemory {
    if (!this.data.userPreferenceMemory) {
      this.data.userPreferenceMemory = {
        frequentlyRepliedSenders: {},
        preferredCategories: {
          'SPONSORSHIP': 0, 'CLIENT': 0, 'RECRUITER': 0, 'FINANCE': 0, 'SPAM': 0, 'OTHER': 0
        },
        userFeedback: [],
        responsePatterns: ["Professional", "Collaborative", "Concise"]
      };
    }
    return this.data.userPreferenceMemory;
  }

  public saveUserPreferenceMemory(pref: UserPreferenceMemory) {
    this.data.userPreferenceMemory = pref;
    this.save();
  }

  public getSemanticMemory(): SemanticMemory {
    if (!this.data.semanticMemory) {
      this.data.semanticMemory = {
        importantCompanies: ['HexaCorp', 'AeroFlow', 'Stripe'],
        recurringClients: ['Michael Chen', 'Sarah Jenkins'],
        userPriorities: ['React', 'NextJS', 'Sponsorship', 'Contract']
      };
    }
    return this.data.semanticMemory;
  }

  public saveSemanticMemory(sem: SemanticMemory) {
    this.data.semanticMemory = sem;
    this.save();
  }

  public getInteractionHistory(): InteractionHistoryItem[] {
    return this.data.interactionHistory || [];
  }

  /**
   * Automatically track Interaction History (OPEN, REPLY, IGNORE, ARCHIVE)
   */
  public logAction(emailId: string, action: 'OPEN' | 'REPLY' | 'IGNORE' | 'ARCHIVE') {
    if (!this.data.interactionHistory) {
      this.data.interactionHistory = [];
    }
    
    const loggingItem: InteractionHistoryItem = {
      id: `int_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      emailId,
      action,
      timestamp: new Date().toISOString()
    };
    
    this.data.interactionHistory.push(loggingItem);

    // Dynamic Learning logic triggered by interaction action!
    if (action === 'REPLY') {
      const email = this.getEmailById(emailId);
      if (email) {
        const pMemory = this.getUserPreferenceMemory();
        const currentCount = pMemory.frequentlyRepliedSenders[email.senderEmail] || 0;
        pMemory.frequentlyRepliedSenders[email.senderEmail] = currentCount + 1;
        this.saveUserPreferenceMemory(pMemory);
        console.log(`[Memory Layer] Auto-learning: Incremented reply frequency count for sender ${email.senderEmail} to ${currentCount + 1}`);
      }
    }

    this.save();
  }

  /**
   * Submit Explicit Feedback to increase/reduce priorities.
   */
  public submitFeedback(emailId: string, feedbackType: 'positive' | 'negative', comment?: string) {
    const email = this.getEmailById(emailId);
    if (!email) return null;

    const op = this.getOpportunityByEmailId(emailId);
    const category = op?.category || 'OTHER';
    const senderEmail = email.senderEmail;

    const feedbackRecord: UserFeedbackRecord = {
      id: `feed_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      emailId,
      senderEmail,
      category,
      feedbackType,
      timestamp: new Date().toISOString()
    };

    const pMemory = this.getUserPreferenceMemory();
    pMemory.userFeedback.push(feedbackRecord);

    // Update Preferred Category counts
    const currentWeight = pMemory.preferredCategories[category] || 0;
    if (feedbackType === 'positive') {
      pMemory.preferredCategories[category] = currentWeight + 1;
    } else {
      pMemory.preferredCategories[category] = currentWeight - 1;
    }

    // Capture response patterns or notes if any
    if (comment && comment.trim() !== "") {
      if (!pMemory.responsePatterns.includes(comment)) {
        pMemory.responsePatterns.push(comment);
      }
    }

    this.saveUserPreferenceMemory(pMemory);

    // Apply Live scoring adjustments to active opportunity ranking
    if (op) {
      const scoreDiff = feedbackType === 'positive' ? 20 : -20;
      const oldScore = op.importanceScore;
      op.importanceScore = Math.max(0, Math.min(100, op.importanceScore + scoreDiff));
      
      const debugAction = feedbackType === 'positive' ? "Increased" : "Reduced";
      console.log(`[Ranking Engine] Learning feedback applied. ${debugAction} score of ${emailId} from ${oldScore} to ${op.importanceScore}`);
      
      // Save revised opportunity
      this.saveOpportunity(op);
    }

    return feedbackRecord;
  }

  public setActiveMode(mode: 'SANDBOX' | 'LIVE') {
    this.data.activeMode = mode;
    this.save();
  }
}

export const db = new Database();
export default db;
