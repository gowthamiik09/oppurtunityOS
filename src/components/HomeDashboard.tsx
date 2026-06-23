/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { 
  Sparkles, 
  Layers, 
  TrendingUp, 
  Mail, 
  CheckCircle, 
  ArrowRight, 
  Activity, 
  FileCheck2, 
  Clock, 
  ShieldAlert,
  Cpu,
  RefreshCw,
  Search
} from 'lucide-react';
import { Email, Opportunity, DailyDigest } from '../types.js';

interface HomeDashboardProps {
  emails: Array<Email & { opportunity: Opportunity | null }>;
  stats: {
    totalCount: number;
    analyzedCount: number;
    highPriorityCount: number;
    responseCount: number;
  } | null;
  digest: DailyDigest | null;
  onRefreshDigest: () => void;
  isGeneratingDigest: boolean;
  setTab: (tab: string) => void;
  setSelectedEmail: (email: (Email & { opportunity: Opportunity | null }) | null) => void;
  onSync: () => void;
  isSyncing: boolean;
}

export default function HomeDashboard({
  emails,
  stats,
  digest,
  onRefreshDigest,
  isGeneratingDigest,
  setTab,
  setSelectedEmail,
  onSync,
  isSyncing
}: HomeDashboardProps) {

  // Sort opportunities by score descending
  const priorityOpps = [...emails]
    .filter(e => e.opportunity && e.opportunity.status !== 'ARCHIVED')
    .sort((a, b) => {
      const scoreA = a.opportunity?.importanceScore || 0;
      const scoreB = b.opportunity?.importanceScore || 0;
      return scoreB - scoreA;
    })
    .slice(0, 5);

  const totalEmailsCount = emails.length;
  const analyzedCount = emails.filter(e => e.opportunity !== null).length;
  const highPriorityCount = emails.filter(e => e.opportunity && e.opportunity.importanceScore >= 75).length;
  const repliedCount = emails.filter(e => e.opportunity && e.opportunity.status === 'REPLIED').length;

  const handleViewEmail = (email: Email & { opportunity: Opportunity | null }) => {
    setSelectedEmail(email);
    setTab('inbox');
  };

  // Generate dynamic recent activity from emails and opportunity timestamps
  const activities = React.useMemo(() => {
    const list: Array<{ id: string; type: 'sync' | 'analyze' | 'reply'; title: string; time: string; desc: string }> = [];
    
    // Add sync event
    list.push({
      id: 'act_1',
      type: 'sync',
      title: 'Inbox Stream Sync Completed',
      time: 'Just now',
      desc: `Successfully synchronized ${totalEmailsCount} email blocks from indexer.`
    });

    // Extract analyzed opportunities
    emails.forEach((e, idx) => {
      if (e.opportunity) {
        list.push({
          id: `act_analyze_${e.id}`,
          type: 'analyze',
          title: `AI Intelligence Extracted`,
          time: e.opportunity.analyzedAt ? new Date(e.opportunity.analyzedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently',
          desc: `Supervisor categorized "${e.subject.substring(0, 30)}..." as ${e.opportunity.category} (Score: ${e.opportunity.importanceScore})`
        });

        if (e.opportunity.status === 'REPLIED') {
          list.push({
            id: `act_reply_${e.id}`,
            type: 'reply',
            title: `Proposal Reply Transmitted`,
            time: 'Recently',
            desc: `Released curated auto-proposal for "${e.senderName}"`
          });
        }
      }
    });

    // Sort by mock chronological ordering
    return list.slice(0, 5);
  }, [emails, totalEmailsCount]);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100 } }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#09090b] text-zinc-100 flex flex-col h-full scrollbar-none" id="home-dashboard">
      
      {/* 1. Welcoming Hero Section */}
      <div className="p-6 md:p-8 border-b border-[#1f1f23] bg-[#0c0c0e]/40 flex flex-col md:flex-row md:items-center md:justify-between gap-4" id="home-welcome">
        <div>
          <h2 className="text-xl font-bold font-display tracking-tight text-zinc-50 bg-clip-text bg-gradient-to-r from-zinc-50 via-zinc-200 to-indigo-300">
            Welcome to OpportunityOS
          </h2>
          <p className="text-xs text-zinc-400 mt-1 font-sans">
            Your real-time AI supervisor is monitoring streams, compiling vector indexes, and surfacing deep revenue opportunities.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button 
            onClick={onSync}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-[#27272a] rounded-xl text-xs hover:bg-[#1f1f23] transition-all bg-[#0d0d0f] text-zinc-300 font-medium cursor-pointer shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-zinc-400 ${isSyncing ? 'animate-spin text-indigo-400' : ''}`} />
            <span>Sync Mailbox</span>
          </button>
          <button 
            onClick={() => setTab('search')}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-zinc-100 rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-lg shadow-indigo-600/10"
          >
            <Search className="w-3.5 h-3.5" />
            <span>RAG Query</span>
          </button>
        </div>
      </div>

      <div className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl mx-auto w-full" id="home-grid-container">
        
        {/* 2. Bento Statistics Cards Strip */}
        <motion.div 
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          id="home-bento-strip"
        >
          <motion.div 
            variants={itemVariants}
            className="p-5 bg-[#0d0d10] border border-[#1f1f23] rounded-2xl flex flex-col justify-between h-32 relative overflow-hidden group hover:border-[#27272a] transition-all"
            id="strip-total-inflow"
          >
            <span className="text-[10px] text-zinc-500 font-mono font-bold tracking-wider uppercase">Active Inflow</span>
            <div>
              <div className="text-3xl font-bold font-sans text-zinc-50 tracking-tight">{totalEmailsCount}</div>
              <p className="text-[10px] text-zinc-500 mt-1">Simulated & Live Workspace</p>
            </div>
            <div className="absolute right-4 bottom-4 p-2.5 bg-zinc-900/50 rounded-xl text-zinc-650 group-hover:text-zinc-400 transition-colors">
              <Mail className="w-5 h-5" />
            </div>
          </motion.div>

          <motion.div 
            variants={itemVariants}
            className="p-5 bg-[#0d0d10] border border-[#1f1f23] rounded-2xl flex flex-col justify-between h-32 relative overflow-hidden group hover:border-[#27272a] transition-all"
            id="strip-analyzed"
          >
            <span className="text-[10px] text-zinc-500 font-mono font-bold tracking-wider uppercase font-mono">AI Evaluated</span>
            <div>
              <div className="text-3xl font-bold font-sans text-indigo-400 tracking-tight">
                {analyzedCount}
              </div>
              <p className="text-[10px] text-zinc-500 mt-1">Multi-agent parsed accuracy ({totalEmailsCount > 0 ? Math.round((analyzedCount / totalEmailsCount) * 100) : 0}%)</p>
            </div>
            <div className="absolute right-4 bottom-4 p-2.5 bg-indigo-500/10 rounded-xl text-indigo-400/50 group-hover:text-indigo-400 transition-colors">
              <Cpu className="w-5 h-5" />
            </div>
          </motion.div>

          <motion.div 
            variants={itemVariants}
            className="p-5 bg-[#0d0d10] border border-[#1f1f23] rounded-2xl flex flex-col justify-between h-32 relative overflow-hidden group hover:border-[#27272a] transition-all"
            id="strip-high-priority"
          >
            <span className="text-[10px] text-zinc-500 font-mono font-bold tracking-wider uppercase text-rose-400">Critical Leads</span>
            <div>
              <div className="text-3xl font-bold font-sans text-emerald-400 tracking-tight">{highPriorityCount}</div>
              <p className="text-[10px] text-zinc-500 mt-1">Importance score &ge; 75%</p>
            </div>
            <div className="absolute right-4 bottom-4 p-2.5 bg-emerald-500/10 rounded-xl text-emerald-400/50 group-hover:text-emerald-400 transition-colors">
              <TrendingUp className="w-5 h-5" />
            </div>
          </motion.div>

          <motion.div 
            variants={itemVariants}
            className="p-5 bg-[#0d0d10] border border-[#1f1f23] rounded-2xl flex flex-col justify-between h-32 relative overflow-hidden group hover:border-[#27272a] transition-all"
            id="strip-replied"
          >
            <span className="text-[10px] text-zinc-500 font-mono font-bold tracking-wider uppercase">Responses Released</span>
            <div>
              <div className="text-3xl font-bold font-sans text-zinc-50 tracking-tight">{repliedCount}</div>
              <p className="text-[10px] text-zinc-500 mt-1">Autopilot proposal checkout</p>
            </div>
            <div className="absolute right-4 bottom-4 p-2.5 bg-zinc-900/50 rounded-xl text-zinc-650 group-hover:text-zinc-400 transition-colors">
              <CheckCircle className="w-5 h-5" />
            </div>
          </motion.div>
        </motion.div>

        {/* 3. Daily Executive Digest Preview */}
        <motion.div 
          className="p-6 bg-[#0c0c0f] border border-[#1f1f23] rounded-2xl space-y-4 shadow-xl relative overflow-hidden"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          id="home-digest-card"
        >
          <div className="absolute top-0 right-0 p-12 bg-indigo-500/5 rounded-full blur-3xl" />
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[#1f1f23] pb-3.5 gap-2 relative z-10">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-indigo-400" />
              <h3 className="text-xs font-bold text-zinc-100 font-display uppercase tracking-wide">
                Daily Focus Intelligence Summary
              </h3>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[10px] text-zinc-500 font-mono">Date: {digest?.date || new Date().toLocaleDateString()}</span>
              <button 
                onClick={onRefreshDigest}
                disabled={isGeneratingDigest}
                className="text-[10px] px-2.5 py-1 text-indigo-400 hover:text-indigo-300 font-mono border border-indigo-500/25 bg-indigo-950/20 rounded cursor-pointer flex items-center gap-1 transition-all"
              >
                <Sparkles className={`w-3 h-3 ${isGeneratingDigest ? 'animate-spin' : ''}`} />
                {isGeneratingDigest ? 'Compiling...' : 'Recompile Digest'}
              </button>
            </div>
          </div>

          <div className="text-xs text-zinc-400 leading-relaxed font-sans max-w-none relative z-10" id="digest-core-text">
            {digest && digest.criticalSummary ? (
              <div className="space-y-2">
                {digest.criticalSummary.split('\n').slice(0, 4).map((line, lIdx) => {
                  if (line.startsWith('### ')) {
                    return <h4 key={lIdx} className="text-xs font-semibold text-zinc-100 pt-1">{line.replace('### ', '')}</h4>;
                  }
                  if (line.startsWith('1. ') || line.startsWith('2. ') || line.startsWith('3. ')) {
                    const content = line.split(': ');
                    return (
                      <p key={lIdx} className="ml-3 pl-1.5 text-[11px] text-indigo-300/90 border-l border-zinc-800">
                        <strong className="text-zinc-200">{content[0]}</strong>: {content[1] || ''}
                      </p>
                    );
                  }
                  return <p key={lIdx} className="text-[11px] text-zinc-400 leading-relaxed">{line}</p>;
                })}
              </div>
            ) : (
              <p className="text-[#a1a1aa] italic">Loading daily executive briefing report. Select Recompile above or analyze some sandbox emails to build summary intelligence.</p>
            )}
          </div>
        </motion.div>

        {/* 4. Priorities & Traces Double Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6" id="home-lower-grid">
          
          {/* Priority lane: 3 cols */}
          <motion.div 
            className="lg:col-span-3 bg-[#0c0c0e]/60 border border-[#1f1f23] p-5 rounded-2xl flex flex-col h-[400px]"
            initial={{ opacity: 0, x: -15 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
            id="home-priority-lane"
          >
            <div className="flex items-center justify-between border-b border-[#1f1f23] pb-3 mb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
                <h3 className="text-xs font-bold text-zinc-200 font-display uppercase tracking-wide">Priority Leads Pipeline</h3>
              </div>
              <button 
                onClick={() => setTab('inbox')}
                className="text-[10px] text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 cursor-pointer font-sans"
              >
                <span>View Full Inbox</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-none" id="home-priority-list">
              {priorityOpps.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 text-center h-full">
                  <Mail className="w-8 h-8 text-zinc-700 mb-2" />
                  <p className="text-xs font-medium text-zinc-500 font-sans">No focus opportunities identified yet.</p>
                  <p className="text-[10px] text-zinc-650 mt-1">Sync your inbox or run real-time supervisor agents.</p>
                </div>
              ) : (
                priorityOpps.map((item, idx) => (
                  <div 
                    key={item.id}
                    onClick={() => handleViewEmail(item)}
                    className="p-3 bg-[#0d0d0f] border border-[#1f1f23] rounded-xl hover:border-zinc-800 transition-all cursor-pointer flex items-center justify-between gap-3 group relative overflow-hidden"
                    id={`priority-item-${idx}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-semibold text-zinc-200 truncate max-w-[120px]">{item.senderName}</span>
                        <span className="text-[9px] px-1.5 py-0.2 bg-[#1b1b1f] border border-zinc-800 rounded font-mono text-zinc-500 uppercase">
                          {item.opportunity?.category}
                        </span>
                      </div>
                      <h4 className="text-xs font-semibold text-zinc-300 group-hover:text-indigo-400 transition-colors truncate">
                        {item.subject}
                      </h4>
                      <p className="text-[11px] text-zinc-500 line-clamp-1 mt-0.5 font-sans">
                        {item.opportunity?.summary}
                      </p>
                    </div>

                    <div className="flex flex-col items-end shrink-0 gap-1.5">
                      <span className="text-[10px] font-bold font-mono text-indigo-400 flex items-center gap-1">
                        Score {item.opportunity?.importanceScore}
                      </span>
                      <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded border ${
                        item.opportunity?.urgency === 'HIGH' 
                          ? 'border-red-500/20 text-red-400 bg-red-500/5' 
                          : 'border-zinc-800 text-zinc-500 bg-zinc-900/30'
                      }`}>
                        {item.opportunity?.urgency || 'MEDIUM'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>

          {/* Activity / trace log: 2 cols */}
          <motion.div 
            className="lg:col-span-2 bg-[#0c0c0e]/60 border border-[#1f1f23] p-5 rounded-2xl flex flex-col h-[400px]"
            initial={{ opacity: 0, x: 15 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
            id="home-activity-feed"
          >
            <div className="flex items-center gap-2 border-b border-[#1f1f23] pb-3 mb-3 shrink-0">
              <Activity className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-bold text-zinc-200 font-display uppercase tracking-wide">System Activity Log</h3>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 scrollbar-none" id="home-activity-list">
              {activities.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 text-center h-full">
                  <Activity className="w-8 h-8 text-zinc-700 mb-2" />
                  <p className="text-xs font-semibold text-zinc-500">Log terminal idle</p>
                </div>
              ) : (
                activities.map((act) => (
                  <div key={act.id} className="flex gap-3 text-xs leading-normal" id={`act-item-${act.id}`}>
                    <div className="flex flex-col items-center shrink-0">
                      <div className={`p-1.5 rounded-full border ${
                        act.type === 'sync' 
                          ? 'bg-zinc-900 text-zinc-400 border-zinc-800' 
                          : act.type === 'analyze' 
                          ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' 
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      }`}>
                        {act.type === 'sync' && <Mail className="w-3 h-3" />}
                        {act.type === 'analyze' && <Cpu className="w-3 h-3" />}
                        {act.type === 'reply' && <CheckCircle className="w-3 h-3" />}
                      </div>
                      <div className="w-px bg-[#1f1f23] flex-1 min-h-[16px] mt-1" />
                    </div>

                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="font-semibold text-zinc-300 font-sans">{act.title}</span>
                        <span className="text-[9px] text-zinc-500 font-mono whitespace-nowrap">{act.time}</span>
                      </div>
                      <p className="text-[10px] text-zinc-500 leading-relaxed font-mono">
                        {act.desc}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>

        </div>

      </div>

    </div>
  );
}
