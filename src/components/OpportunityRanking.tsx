/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Award, 
  ArrowUpDown, 
  CheckCircle, 
  ChevronDown, 
  ChevronUp, 
  Sparkles, 
  Clock, 
  Mail, 
  Send, 
  X, 
  ThumbsUp, 
  ThumbsDown,
  AlertCircle,
  HelpCircle
} from 'lucide-react';
import { Email, Opportunity, OpportunityCategory, OpportunityUrgency } from '../types.js';

interface OpportunityRankingProps {
  emails: Array<Email & { opportunity: Opportunity | null }>;
  onUpdateStatus: (emailId: string, status: 'NEW' | 'REPLIED' | 'ARCHIVED' | 'STARRED') => void;
  onSendReply: (emailId: string, subject: string, body: string) => Promise<boolean>;
  onAnalyzeEmail: (emailId: string) => void;
  analyzingIds: string[];
}

export default function OpportunityRanking({
  emails,
  onUpdateStatus,
  onSendReply,
  onAnalyzeEmail,
  analyzingIds
}: OpportunityRankingProps) {
  const [selectedCategory, setSelectedCategory] = useState<OpportunityCategory | 'ALL'>('ALL');
  const [minImportance, setMinImportance] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'SCORE' | 'URGENCY'>('SCORE');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  // Feedback override states
  const [feedbackLoading, setFeedbackLoading] = useState<Record<string, boolean>>({});
  const [feedbackSuccess, setFeedbackSuccess] = useState<Record<string, string>>({});

  // Replies draft states overrides
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});

  const analyzed = emails.filter(e => e.opportunity !== null) as Array<Email & { opportunity: Opportunity }>;

  // Scoring mapping for sorting urgency high -> med -> low
  const getUrgencyScore = (urg: OpportunityUrgency) => {
    switch (urg) {
      case 'HIGH': return 3;
      case 'MEDIUM': return 2;
      case 'LOW': return 1;
      default: return 0;
    }
  };

  const filtered = analyzed
    .filter(item => {
      const matchCat = selectedCategory === 'ALL' || item.opportunity.category === selectedCategory;
      const matchScore = item.opportunity.importanceScore >= minImportance;
      const notArchived = item.opportunity.status !== 'ARCHIVED';
      return matchCat && matchScore && notArchived;
    })
    .sort((a, b) => {
      if (sortBy === 'URGENCY') {
        const urgA = getUrgencyScore(a.opportunity.urgency);
        const urgB = getUrgencyScore(b.opportunity.urgency);
        if (urgA !== urgB) return urgB - urgA;
      }
      // Default to Score descending
      return b.opportunity.importanceScore - a.opportunity.importanceScore;
    });

  const getDialColor = (score: number) => {
    if (score >= 75) return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5';
    if (score >= 50) return 'text-amber-400 border-amber-500/30 bg-amber-500/5';
    return 'text-zinc-400 border-zinc-800 bg-zinc-900/40';
  };

  const handleFeedback = async (emailId: string, type: 'positive' | 'negative') => {
    setFeedbackLoading(prev => ({ ...prev, [emailId]: true }));
    try {
      const res = await fetch('/api/memory/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailId,
          feedbackType: type,
          comment: `Manual rating correction via Priority Ranking matrix.`
        })
      });

      if (res.ok) {
        setFeedbackSuccess(prev => ({ ...prev, [emailId]: type }));
        // Simulate minor visual increment/decrement locally
        setTimeout(() => {
          setFeedbackSuccess(prev => {
            const next = { ...prev };
            delete next[emailId];
            return next;
          });
        }, 3000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setFeedbackLoading(prev => ({ ...prev, [emailId]: false }));
    }
  };

  const handleLocalSendReply = async (emailId: string, subject: string) => {
    const body = draftReplies[emailId];
    if (!body || !body.trim()) return;

    try {
      const success = await onSendReply(emailId, `Re: ${subject}`, body);
      if (success) {
        onUpdateStatus(emailId, 'REPLIED');
      }
    } catch (e) {
      console.error("Failed sending inline rank reply", e);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#09090b] text-zinc-100 overflow-hidden" id="ranking-tab">
      
      {/* 1. Header block */}
      <div className="p-4 border-b border-[#1f1f23] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-h-[64px] bg-[#0c0c0e]/40" id="ranking-header">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.2)]" />
          <h2 className="text-sm font-bold text-zinc-100 font-display uppercase tracking-wide">AI priority scoring matrix</h2>
        </div>
        <div className="text-[10px] text-zinc-500 font-mono flex items-center gap-1.5 bg-[#0a0a0c] px-3 py-1 border border-[#1f1f23] rounded-lg">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
          <span>Priority Ranks are compiled dynamically matched against preferred rulesets</span>
        </div>
      </div>

      {/* 2. Controls & Filtering row */}
      <div className="px-6 py-3 border-b border-[#1f1f23] bg-[#0c0c0e]/20 flex flex-wrap items-center justify-between gap-4 text-xs select-none" id="ranking-controls">
        <div className="flex items-center gap-3">
          {/* Category filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500 font-mono text-[10px]">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as any)}
              className="bg-[#0c0c0e] border border-[#1f1f23] rounded-lg px-2.5 py-1 text-zinc-300 font-medium outline-none focus:border-zinc-700 cursor-pointer"
            >
              <option value="ALL">All Categories</option>
              <option value="SPONSORSHIP">Sponsorships</option>
              <option value="CLIENT">Clients</option>
              <option value="RECRUITER">Recruiters</option>
              <option value="FINANCE">Finance</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          {/* Sort selection */}
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500 font-mono text-[10px]">Sort:</span>
            <button
              onClick={() => setSortBy(prev => prev === 'SCORE' ? 'URGENCY' : 'SCORE')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 border border-[#1f1f23] bg-[#0c0c0e]/80 text-[#fafafa] hover:bg-[#131316] rounded-lg text-[11px] cursor-pointer"
            >
              <ArrowUpDown className="w-3 h-3 text-indigo-400" />
              <span>{sortBy === 'SCORE' ? 'Importance Score' : 'Urgency Bracket'}</span>
            </button>
          </div>
        </div>

        {/* Min importance slider slider */}
        <div className="flex items-center gap-3 w-64">
          <span className="text-zinc-500 font-mono text-[10px] whitespace-nowrap">Min Score: {minImportance}%</span>
          <input
            type="range"
            min="0"
            max="100"
            value={minImportance}
            onChange={(e) => setMinImportance(Number(e.target.value))}
            className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
        </div>
      </div>

      {/* 3. Main ranking index pipeline list */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 max-w-4xl mx-auto w-full scrollbar-none" id="ranking-scroll-pane">
        {filtered.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-[#1f1f23] rounded-2xl flex flex-col items-center justify-center">
            <Award className="w-10 h-10 text-zinc-700 mb-2.5" />
            <p className="text-sm font-semibold text-zinc-400 font-sans">No matching prioritized leads.</p>
            <p className="text-xs text-zinc-650 mt-1">Ingest simulations or decrease importance filters to reveal active opportunities.</p>
          </div>
        ) : (
          <AnimatePresence>
            {filtered.map((item, idx) => {
              const isExpanded = expandedId === item.id;
              const draftText = draftReplies[item.id] !== undefined ? draftReplies[item.id] : (item.opportunity.autoReplyDraft || '');
              
              return (
                <motion.div
                  key={item.id}
                  layoutId={`rank-card-${item.id}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: Math.min(0.2, idx * 0.05) }}
                  className="bg-[#0c0c0e]/60 border border-[#1f1f23] rounded-2xl relative overflow-hidden group hover:border-zinc-800 transition-all shadow-md"
                  id={`ranking-opportunity-card-${item.id}`}
                >
                  <div 
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    className="p-5 flex items-start gap-4 cursor-pointer select-none"
                    id={`card-header-expanded-click-${item.id}`}
                  >
                    {/* Glowing Importance Score Meter dial representation */}
                    <div className={`w-14 h-14 rounded-xl border flex flex-col items-center justify-center shrink-0 shadow-lg ${getDialColor(item.opportunity.importanceScore)}`}>
                      <span className="text-xs font-mono font-bold leading-none">{item.opportunity.importanceScore}</span>
                      <span className="text-[7px] text-zinc-500 uppercase tracking-widest mt-0.5 leading-none">RANK</span>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[10px]">
                        <span className="font-semibold text-zinc-200">{item.senderName}</span>
                        <span className="text-zinc-500 font-mono">• {new Date(item.date).toLocaleDateString()}</span>
                        <span className="px-1.5 py-0.2 bg-[#1b1b1f] border border-zinc-800 rounded font-mono text-zinc-400 font-semibold text-[8px] uppercase">
                          {item.opportunity.category}
                        </span>
                      </div>

                      <h3 className="text-xs font-bold text-zinc-100 group-hover:text-indigo-400 transition-colors truncate">
                        {item.subject}
                      </h3>

                      <p className="text-xs text-zinc-400 line-clamp-1 font-sans">
                        {item.opportunity.summary}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-center">
                      <span className={`inline-flex items-center gap-1 text-[9px] font-mono px-2 py-0.5 border rounded-full ${
                        item.opportunity.urgency === 'HIGH' 
                          ? 'border-red-500/25 text-red-400 bg-red-500/5' 
                          : item.opportunity.urgency === 'MEDIUM'
                          ? 'border-amber-500/25 text-amber-400 bg-amber-500/5'
                          : 'border-zinc-800 text-zinc-400 bg-zinc-900/30'
                      }`}>
                        <Clock className="w-3 h-3" />
                        {item.opportunity.urgency}
                      </span>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-zinc-500" /> : <ChevronDown className="w-4 h-4 text-zinc-500" />}
                    </div>
                  </div>

                  {/* Collapsible expanded section showing detail specs & feedback override desks */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="border-t border-[#1f1f23] bg-[#09090b]/40 overflow-hidden"
                        id={`expansion-holder-${item.id}`}
                      >
                        <div className="p-5 space-y-5 text-xs">
                          {/* 1. Core Summary detailed & Recommended Action */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id={`expansion-grid-${item.id}`}>
                            <div className="p-4 bg-zinc-900/10 border border-zinc-900 rounded-xl space-y-1.5">
                              <h4 className="text-[9px] font-mono font-bold text-zinc-500 tracking-wider uppercase">OPPORTUNITY EXECUTIVE SUM REPORT</h4>
                              <p className="text-zinc-300 leading-relaxed font-sans">{item.opportunity.summary}</p>
                            </div>
                            
                            <div className="p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-xl space-y-1.5">
                              <h4 className="text-[9px] font-mono font-bold text-emerald-400 tracking-wider uppercase flex items-center gap-1">
                                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                                RECOMMENDED ACTION PIPELINE
                              </h4>
                              <p className="text-zinc-200 leading-relaxed font-sans">{item.opportunity.actionRecommendation}</p>
                            </div>
                          </div>

                          {/* 2. Interactive Co-pilot response drafter console */}
                          {item.opportunity.category !== 'SPAM' && (
                            <div className="space-y-2.5" id={`rank-replies-console-${item.id}`}>
                              <h4 className="text-[9px] font-mono font-bold text-zinc-500 tracking-wider uppercase flex items-center gap-1">
                                <Mail className="w-3.5 h-3.5 text-indigo-400" />
                                CO-PILOT CUSTOM AUTOPILOT WRITER
                              </h4>
                              <div className="border border-[#1f1f23] rounded-xl overflow-hidden bg-zinc-950/20 flex flex-col shadow-inner">
                                <textarea
                                  rows={5}
                                  value={draftText}
                                  onChange={(e) => setDraftReplies({ ...draftReplies, [item.id]: e.target.value })}
                                  className="w-full text-xs text-zinc-300 bg-transparent px-4 py-3 outline-none resize-none leading-relaxed font-sans"
                                  placeholder="Co-editor building proposal draft outlines..."
                                />
                                <div className="p-2.5 bg-[#0a0a0c] border-t border-[#1f1f23] flex items-center justify-between text-[11px]">
                                  <span className="text-zinc-500">Draft updates cached locally</span>
                                  <button
                                    onClick={() => handleLocalSendReply(item.id, item.subject)}
                                    disabled={item.opportunity.status === 'REPLIED' || !draftText.trim()}
                                    className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                      item.opportunity.status === 'REPLIED'
                                        ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                                        : 'bg-indigo-600 hover:bg-indigo-500 text-zinc-100 shadow-md shadow-indigo-600/10'
                                    }`}
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>{item.opportunity.status === 'REPLIED' ? 'Released Reply' : 'Release Curated proposal'}</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 3. Priority Calibrator rating weights override */}
                          <div className="flex items-center justify-between p-3.5 bg-indigo-950/10 border border-indigo-500/15 rounded-xl gap-2 text-[11px]" id={`rank-tuners-${item.id}`}>
                            <div>
                              <p className="font-semibold text-zinc-200">Recalibrate Scoring Logic?</p>
                              <p className="text-zinc-500 mt-0.5 leading-normal">Submit manual preference feedback to tune the multi-agent priority neural networks.</p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 relative">
                              {feedbackSuccess[item.id] ? (
                                <span className="text-xs font-bold text-indigo-400 font-mono animate-fade-in">
                                  ✓ Memory weights tuned ({feedbackSuccess[item.id] === 'positive' ? '+15' : '-15'})!
                                </span>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleFeedback(item.id, 'positive')}
                                    disabled={feedbackLoading[item.id]}
                                    className="px-2.5 py-1.5 rounded-lg border border-zinc-800 hover:border-emerald-500/40 hover:bg-emerald-550/5 text-zinc-400 hover:text-emerald-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                                    title="Under-prioritized: Boost importance vectors"
                                  >
                                    <ThumbsUp className="w-3 h-3" />
                                    <span>Boost Score</span>
                                  </button>
                                  <button
                                    onClick={() => handleFeedback(item.id, 'negative')}
                                    disabled={feedbackLoading[item.id]}
                                    className="px-2.5 py-1.5 rounded-lg border border-zinc-800 hover:border-rose-500/40 hover:bg-rose-550/5 text-zinc-400 hover:text-rose-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                                    title="Over-prioritized: Curb importance weightings"
                                  >
                                    <ThumbsDown className="w-3 h-3" />
                                    <span>Dampen Score</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

    </div>
  );
}
