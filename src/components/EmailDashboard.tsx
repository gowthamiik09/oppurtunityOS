/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Mail, 
  Trash2, 
  CheckCircle2, 
  ChevronRight, 
  Star, 
  Sparkles, 
  Send, 
  AlertTriangle, 
  ExternalLink,
  DollarSign,
  Briefcase,
  User,
  Shield,
  FileCheck2,
  Calendar,
  X,
  RefreshCw,
  Clock
} from 'lucide-react';
import { Email, Opportunity, OpportunityCategory } from '../types.js';

interface EmailDashboardProps {
  emails: Array<Email & { opportunity: Opportunity | null }>;
  isSyncing: boolean;
  onRefresh: () => void;
  onAnalyzeEmail: (emailId: string) => void;
  onUpdateStatus: (emailId: string, status: 'NEW' | 'REPLIED' | 'ARCHIVED' | 'STARRED') => void;
  onSendReply: (emailId: string, subject: string, body: string) => Promise<boolean>;
  analyzingIds: string[];
  initialSelectedEmail?: (Email & { opportunity: Opportunity | null }) | null;
  onClearSelectedEmail?: () => void;
}

export default function EmailDashboard({
  emails,
  isSyncing,
  onRefresh,
  onAnalyzeEmail,
  onUpdateStatus,
  onSendReply,
  analyzingIds,
  initialSelectedEmail = null,
  onClearSelectedEmail
}: EmailDashboardProps) {
  const [selectedEmail, setSelectedEmail] = useState<(Email & { opportunity: Opportunity | null }) | null>(initialSelectedEmail);

  React.useEffect(() => {
    if (initialSelectedEmail) {
      setSelectedEmail(initialSelectedEmail);
    }
  }, [initialSelectedEmail]);
  const [filter, setFilter] = useState<OpportunityCategory | 'ALL' | 'UNANALYZED'>('ALL');
  const [draftReplyBody, setDraftReplyBody] = useState<string>('');
  const [draftReplySubject, setDraftReplySubject] = useState<string>('');
  const [showConfirmSend, setShowConfirmSend] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);

  const getCategoryBadge = (cat: string | undefined) => {
    switch (cat?.toUpperCase()) {
      case 'SPONSORSHIP':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded font-mono">SPONSOR</span>;
      case 'CLIENT':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded font-mono">CLIENT</span>;
      case 'RECRUITER':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded font-mono">CAREER</span>;
      case 'FINANCE':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded font-mono">FINANCE</span>;
      case 'SPAM':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-red-400/10 text-red-400 border border-red-500/10 rounded font-mono">SPAM</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-zinc-800 text-zinc-400 border border-zinc-700 rounded font-mono">OTHER</span>;
    }
  };

  const getUrgencyIndicator = (urg: string | undefined) => {
    switch (urg?.toUpperCase()) {
      case 'HIGH':
        return <span className="inline-flex items-center gap-1 text-[10px] text-red-400 font-medium font-mono"><Clock className="w-3 h-3 text-red-500" /> URGENT</span>;
      case 'MEDIUM':
        return <span className="inline-flex items-center gap-1 text-[10px] text-zinc-400 font-medium font-mono"><Clock className="w-3 h-3 text-zinc-500" /> NORMAL</span>;
      default:
        return <span className="inline-flex items-center gap-1 text-[10px] text-zinc-500 font-medium font-mono"><Clock className="w-3 h-3 text-zinc-600" /> DEFERRED</span>;
    }
  };

  const filteredEmails = emails.filter(item => {
    if (filter === 'ALL') return item.opportunity?.status !== 'ARCHIVED';
    if (filter === 'UNANALYZED') return item.opportunity === null;
    return item.opportunity?.category === filter && item.opportunity?.status !== 'ARCHIVED';
  });

  const handleSelectEmail = (item: (Email & { opportunity: Opportunity | null })) => {
    setSelectedEmail(item);
    if (item.opportunity) {
      setDraftReplySubject(`Re: ${item.subject}`);
      setDraftReplyBody(item.opportunity.autoReplyDraft || '');
    } else {
      setDraftReplySubject('');
      setDraftReplyBody('');
    }
  };

  const triggerAnalyze = (item: any) => {
    onAnalyzeEmail(item.id);
    // Auto re-select to load analyze trace state
    setTimeout(() => {
      const refreshedItem = emails.find(e => e.id === item.id);
      if (refreshedItem) setSelectedEmail(refreshedItem);
    }, 1000);
  };

  const handleReleaseReply = async () => {
    if (!selectedEmail) return;
    setIsSending(true);
    try {
      const success = await onSendReply(selectedEmail.id, draftReplySubject, draftReplyBody);
      if (success) {
        setShowConfirmSend(false);
        onUpdateStatus(selectedEmail.id, 'REPLIED');
        // Refresh selected
        setSelectedEmail({
          ...selectedEmail,
          opportunity: selectedEmail.opportunity ? {
            ...selectedEmail.opportunity,
            status: 'REPLIED'
          } : null
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex-1 flex overflow-hidden h-full bg-[#09090b] text-zinc-100" id="dashboard-wrapper">
      
      {/* 1. Email Inbox List View */}
      <div className="flex-1 flex flex-col h-full overflow-hidden border-r border-[#1f1f23]" id="inbox-list-pane">
        
        {/* Sub-Header */}
        <div className="p-4 border-b border-[#1f1f23] flex items-center justify-between min-h-[64px] bg-[#0c0c0e]/40" id="inbox-pane-header">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-zinc-100 font-display tracking-wide uppercase">Focus Streams</h2>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#1c1c1f] border border-[#27272a] text-zinc-400 font-mono font-bold">
              {filteredEmails.length} Streamed
            </span>
          </div>
          <button 
            onClick={onRefresh}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#27272a] rounded-lg text-xs hover:bg-[#1f1f23] transition-all bg-[#0d0d0f] text-zinc-300 font-medium cursor-pointer glow-btn"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-indigo-400' : 'text-zinc-500'}`} />
            <span>{isSyncing ? 'Syncing...' : 'Fetch Sync'}</span>
          </button>
        </div>

        {/* Filter categories tabs */}
        <div className="px-4 py-2.5 bg-[#0c0c0e]/20 border-b border-[#1f1f23]/80 flex items-center gap-1.5 overflow-x-auto text-[11px] select-none scrollbar-none" id="inbox-filters">
          {[
            { id: 'ALL', label: 'All Active' },
            { id: 'SPONSORSHIP', label: 'Sponsorship' },
            { id: 'CLIENT', label: 'Freelance & Contract' },
            { id: 'RECRUITER', label: 'Careers' },
            { id: 'FINANCE', label: 'Finance & Overdue' },
            { id: 'UNANALYZED', label: 'Pending AI Analysis' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id as any)}
              className={`px-3 py-1 rounded-full cursor-pointer transition-all whitespace-nowrap border text-[10px] font-medium ${
                filter === tab.id 
                  ? 'bg-[#1a1a1e] text-zinc-100 border-[#3f3f46]' 
                  : 'text-zinc-500 hover:text-zinc-300 border-transparent hover:bg-zinc-900/30'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* List Content */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#1f1f23]/40" id="inbox-list-elements">
          {filteredEmails.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center justify-center h-64">
              <div className="p-3 bg-zinc-900/50 rounded-full text-zinc-600 mb-3 border border-[#1f1f23]">
                <Mail className="w-6 h-6" />
              </div>
              <p className="text-sm font-medium text-zinc-400">Empty Inbox Stream</p>
              <p className="text-xs text-zinc-600 mt-1">Select simulated sandbox feed to verify all agent systems.</p>
            </div>
          ) : (
            filteredEmails.map(item => {
              const isSelected = selectedEmail?.id === item.id;
              const isAnalyzing = analyzingIds.includes(item.id);
              
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelectEmail(item)}
                  className={`p-4 flex flex-col gap-2 transition-all hover:bg-[#131316]/50 cursor-pointer ${
                    isSelected ? 'bg-[#18181b]/90 border-l-2 border-indigo-400 shadow-[inset_1px_0_0_rgba(99,102,241,0.2)]' : 'border-l-2 border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-300 truncate max-w-[150px]">
                      {item.senderName}
                    </span>
                    <span className="text-[10px] text-zinc-500 font-mono">
                      {new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <h3 className="text-xs font-semibold text-zinc-200 line-clamp-1">
                    {item.subject}
                  </h3>

                  <p className="text-xs text-zinc-500 line-clamp-2">
                    {item.opportunity?.summary || item.snippet}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-900/30">
                    <div className="flex items-center gap-1.5">
                      {item.opportunity ? (
                        <>
                          {getCategoryBadge(item.opportunity.category)}
                          {getUrgencyIndicator(item.opportunity.urgency)}
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] bg-indigo-950 text-indigo-400 border border-indigo-900/30 rounded font-mono font-medium animate-pulse">
                          PENDING AI DECLASSIFICATION
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Importance bar indicator */}
                      {item.opportunity && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] text-zinc-500 font-mono">Rank:</span>
                          <div className="w-16 h-1.5 bg-zinc-800 rounded-full overflow-hidden border border-zinc-700/50">
                            <div 
                              className={`h-full ${
                                item.opportunity.importanceScore >= 75 
                                  ? 'bg-rose-500' 
                                  : item.opportunity.importanceScore >= 50 
                                  ? 'bg-amber-500' 
                                  : 'bg-zinc-600'
                              }`}
                              style={{ width: `${item.opportunity.importanceScore}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-zinc-300 font-mono font-bold">
                            {item.opportunity.importanceScore}
                          </span>
                        </div>
                      )}

                      {/* Sparkle Re-analyze or initial run trigger */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerAnalyze(item);
                        }}
                        disabled={isAnalyzing}
                        className="p-1 rounded hover:bg-zinc-800/80 hover:text-indigo-400 text-zinc-600 transition-all cursor-pointer"
                        title="Force Multi-Agent Pipeline"
                      >
                        <Sparkles className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin text-indigo-400' : ''}`} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Side Opportunity Detail Drawer */}
      <div className={`bg-[#0c0c0e] flex flex-col h-full transform transition-all duration-300 overflow-hidden shrink-0 ${
        selectedEmail 
          ? 'w-[480px] border-l border-[#1f1f23] translate-x-0' 
          : 'w-0 border-none translate-x-full'
      }`} id="email-detail-drawer">
        {selectedEmail && (
          <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#0c0c0e]" id="drawer-inner">
            
            {/* Drawer Header Controls */}
            <div className="p-4 border-b border-[#1f1f23] flex items-center justify-between min-h-[64px] bg-[#0c0c0e]" id="drawer-header">
              <div className="flex items-center gap-1.5">
                <button 
                  onClick={() => {
                    setSelectedEmail(null);
                    if (onClearSelectedEmail) onClearSelectedEmail();
                  }}
                  className="p-1.5 rounded hover:bg-[#1f1f23] text-zinc-400 cursor-pointer transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="h-4 w-px bg-[#1f1f23]" />
                <span className="text-xs font-bold text-zinc-300 font-display uppercase tracking-wider">Opportunity Profile</span>
              </div>

              {selectedEmail.opportunity && (
                <div className="flex items-center gap-1.5">
                  <button 
                    onClick={() => onUpdateStatus(selectedEmail.id, selectedEmail.opportunity?.status === 'ARCHIVED' ? 'NEW' : 'ARCHIVED')}
                    className="px-2 py-1 border border-zinc-800 hover:bg-zinc-900 rounded text-[11px] text-zinc-400 cursor-pointer"
                    title="Archive Item"
                  >
                    Archive
                  </button>
                  <button 
                    onClick={() => onUpdateStatus(selectedEmail.id, selectedEmail.opportunity?.status === 'STARRED' ? 'NEW' : 'STARRED')}
                    className={`p-1.5 rounded border border-zinc-800 cursor-pointer ${
                      selectedEmail.opportunity?.status === 'STARRED' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>
              )}
            </div>

            {/* Scrollable details Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6" id="drawer-scroll-body">
              
              {/* Header block with values */}
              <div className="space-y-2 border-b border-zinc-900/50 pb-5" id="drawer-subject-block">
                <h1 className="text-sm font-bold text-zinc-100 font-sans tracking-tight">
                  {selectedEmail.subject}
                </h1>
                <div className="flex items-center gap-2 text-xs text-zinc-400" id="drawer-sender-profile">
                  <span className="font-semibold text-zinc-300">{selectedEmail.senderName}</span>
                  <span className="text-zinc-600 font-mono">&lt;{selectedEmail.senderEmail}&gt;</span>
                </div>
                <div className="text-[10px] text-zinc-600 font-mono font-medium">
                  Date: {new Date(selectedEmail.date).toLocaleString()}
                </div>
              </div>

              {/* Multi-Agent Analysis Assessment Card */}
              {selectedEmail.opportunity ? (
                <div className="p-4 bg-[#111113] rounded-xl border border-[#27272a] space-y-4 shadow-xl" id="ai-assessment-card">
                  <div className="flex items-center justify-between border-b border-[#27272a] pb-3">
                    <span className="text-[10px] font-bold text-zinc-400 flex items-center gap-1.5 font-mono tracking-wider">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                      SYSTEM INTELLIGENCE SCORE
                    </span>
                    <span className="text-[11px] font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 shadow-[0_0_10px_rgba(99,102,241,0.1)]">
                      RANK CODE: {selectedEmail.opportunity.importanceScore}
                    </span>
                  </div>

                  {/* Summary Block */}
                  <div className="space-y-1.5">
                    <p className="text-[9px] font-semibold text-zinc-500 font-mono tracking-wider uppercase font-mono">Extracted Summary</p>
                    <p className="text-xs text-zinc-300 leading-relaxed font-sans">{selectedEmail.opportunity.summary}</p>
                  </div>

                  {/* Action recommendation */}
                  <div className="space-y-1.5 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                    <p className="text-[9px] font-semibold text-emerald-400 flex items-center gap-1 font-mono tracking-wider uppercase">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> 
                      AI RECOMMENDED NEXT OPERATION
                    </p>
                    <p className="text-xs text-emerald-300/90 leading-relaxed font-sans">{selectedEmail.opportunity.actionRecommendation}</p>
                  </div>
                </div>
              ) : (
                <div className="p-5 bg-indigo-950/10 rounded-xl border border-indigo-500/20 text-center flex flex-col items-center justify-center space-y-3">
                  <span className="p-2 bg-indigo-500/5 border border-indigo-500/10 text-indigo-400 rounded-full">
                    <Sparkles className="w-5 h-5 animate-pulse" />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-zinc-200">Pending AI Intel Classification</h4>
                    <p className="text-[11px] text-zinc-500 mt-1">Run our Supervisor Multi-Agent workflow to extract priorities, action items, and draft responses.</p>
                  </div>
                  <button
                    onClick={() => triggerAnalyze(selectedEmail)}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded text-xs font-semibold text-zinc-100 transition-colors cursor-pointer"
                  >
                    Analyze Opportunity
                  </button>
                </div>
              )}

              {/* Auto Reply Generation & Outbound Drafting */}
              {selectedEmail.opportunity && selectedEmail.opportunity.category !== 'SPAM' && (
                <div className="space-y-3 pt-2" id="outbound-reply-block">
                  <p className="text-[10px] font-semibold text-zinc-500 font-mono tracking-wider uppercase flex items-center gap-1.5 font-mono">
                    <FileCheck2 className="w-4 h-4 text-indigo-400" />
                    AUTOPILOT CO-PILOT RESPONSE WRITER
                  </p>

                  <div className="border border-[#27272a] rounded-xl bg-zinc-950/40 overflow-hidden flex flex-col space-y-2.5 shadow-lg">
                    <div className="bg-[#111113] px-4 py-2 flex items-center justify-between border-b border-[#27272a] min-h-[40px]">
                      <span className="text-[10px] text-zinc-400 font-mono font-semibold">Subject Draft:</span>
                      <input 
                        className="text-[10px] text-[#e4e4e7] bg-transparent outline-none w-2/3 text-right focus:text-indigo-300 transition-colors" 
                        value={draftReplySubject}
                        onChange={(e) => setDraftReplySubject(e.target.value)}
                      />
                    </div>
                    <textarea
                      rows={8}
                      className="w-full text-xs text-zinc-300 bg-transparent px-4 py-1 outline-none resize-none leading-relaxed font-sans"
                      value={draftReplyBody}
                      onChange={(e) => setDraftReplyBody(e.target.value)}
                      placeholder="Co-writer drafting empty..."
                    />
                    
                    {/* Release Outgoing gate */}
                    <div className="p-3 bg-[#111113] border-t border-[#27272a] flex items-center justify-between">
                      <span className="text-[10px] text-zinc-500">Requires manual checkout clearance</span>
                      
                      {showConfirmSend ? (
                        <div className="flex items-center gap-1.5">
                          <button 
                            onClick={handleReleaseReply}
                            disabled={isSending}
                            className="bg-emerald-600 hover:bg-emerald-500 text-zinc-100 font-semibold text-[11px] px-3 py-1.5 rounded flex items-center gap-1 cursor-pointer"
                          >
                            {isSending ? 'Sending...' : 'Confirm'}
                          </button>
                          <button 
                            onClick={() => setShowConfirmSend(false)}
                            className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] px-2.5 py-1.5 rounded cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            if (draftReplyBody.trim()) {
                              setShowConfirmSend(true);
                            }
                          }}
                          disabled={selectedEmail.opportunity.status === 'REPLIED'}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                            selectedEmail.opportunity.status === 'REPLIED' 
                              ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-transparent' 
                              : 'bg-indigo-600 hover:bg-indigo-500 text-zinc-100 shadow-md shadow-indigo-600/10'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{selectedEmail.opportunity.status === 'REPLIED' ? 'Released' : 'Release Reply'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Original Content text snippet card */}
              <div className="space-y-3 pt-2" id="original-email-text">
                <p className="text-[10px] font-semibold text-zinc-500 font-mono tracking-wider uppercase border-b border-zinc-900/60 pb-1.5">Original Email Ingest</p>
                <div className="p-4 bg-zinc-900/10 border border-zinc-900 rounded-xl leading-relaxed text-xs text-zinc-400 whitespace-pre-wrap font-sans">
                  {selectedEmail.body}
                </div>
              </div>

              {/* Attachments Section if exists */}
              {selectedEmail.attachments && selectedEmail.attachments.length > 0 && (
                <div className="space-y-2.5 pt-2" id="original-attachments">
                  <p className="text-[10px] font-semibold text-zinc-500 font-mono tracking-wider uppercase">Ingested Attachments ({selectedEmail.attachments.length})</p>
                  <div className="flex flex-col gap-2">
                    {selectedEmail.attachments.map((file, idx) => (
                      <div key={idx} className="p-3 bg-zinc-900/30 border border-zinc-800 rounded-lg flex items-center justify-between text-xs">
                        <span className="font-mono text-zinc-300 max-w-[280px] truncate">{file.name}</span>
                        <span className="text-[10px] text-zinc-500 font-mono">{file.sizeKb} KB</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        )}
      </div>

    </div>
  );
}
