/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  TrendingUp, 
  BarChart3, 
  FileCheck2, 
  Sparkles, 
  Clock, 
  Settings, 
  ShieldCheck,
  CheckCircle,
  HelpCircle,
  Database
} from 'lucide-react';

interface CategoryStat {
  category: string;
  count: number;
  avgImportance: number;
  color: string;
}

interface DailyDigest {
  date: string;
  criticalSummary: string;
  overallHealthScore: number;
}

interface AnalyticsPanelProps {
  stats: {
    totalCount: number;
    analyzedCount: number;
    highPriorityCount: number;
    responseCount: number;
    distribution: CategoryStat[];
  } | null;
  digest: DailyDigest | null;
  onRefreshDigest: (instructions: string) => void;
  isGeneratingDigest: boolean;
}

export default function AnalyticsPanel({
  stats,
  digest,
  onRefreshDigest,
  isGeneratingDigest
}: AnalyticsPanelProps) {
  const [instructions, setInstructions] = useState<string>('');

  const triggerGenerateDigest = (e: React.FormEvent) => {
    e.preventDefault();
    onRefreshDigest(instructions);
  };

  const placeholderStats = {
    totalCount: 7,
    analyzedCount: 7,
    highPriorityCount: 4,
    responseCount: 2,
    distribution: [
      { category: 'SPONSORSHIP', count: 2, avgImportance: 85, color: '#10B981' },
      { category: 'CLIENT', count: 1, avgImportance: 90, color: '#3B82F6' },
      { category: 'RECRUITER', count: 1, avgImportance: 75, color: '#8B5CF6' },
      { category: 'FINANCE', count: 2, avgImportance: 80, color: '#F59E0B' },
      { category: 'SPAM', count: 1, avgImportance: 10, color: '#EF4444' }
    ]
  };

  const liveStats = stats || placeholderStats;

  return (
    <div className="flex-1 flex flex-col h-full bg-zinc-950 text-zinc-100 overflow-hidden" id="analytics-tab">
      
      {/* Header */}
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between min-h-[64px]" id="analytics-header">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-indigo-400" />
          <h2 className="text-sm font-semibold text-zinc-100">Inbox Yield & Daily Digest</h2>
        </div>
        <span className="text-[10px] text-zinc-500 font-mono">Statistical model evaluation</span>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-4xl mx-auto w-full" id="analytics-body">
        
        {/* Metric Cards row */}
        <div className="grid grid-cols-4 gap-4" id="analytics-metrics-grid">
          <div className="p-4 bg-zinc-900/30 border border-zinc-900 rounded-2xl space-y-1" id="metric-total-inflow">
            <span className="text-[10px] text-zinc-500 font-mono font-bold tracking-wider uppercase">Active Inflow</span>
            <div className="text-xl font-bold font-sans text-zinc-100">{liveStats.totalCount} Ingested</div>
            <p className="text-[10px] text-zinc-600">Simulated or OAuth streams</p>
          </div>

          <div className="p-4 bg-zinc-900/30 border border-zinc-900 rounded-2xl space-y-1" id="metric-analyzed">
            <span className="text-[10px] text-zinc-500 font-mono font-bold tracking-wider uppercase">AI Evaluated</span>
            <div className="text-xl font-bold font-sans text-indigo-400">{liveStats.analyzedCount} Analyzed</div>
            <p className="text-[10px] text-zinc-600">Multi-agent parsed success rate</p>
          </div>

          <div className="p-4 bg-zinc-900/30 border border-zinc-900 rounded-2xl space-y-1" id="metric-high-priority">
            <span className="text-[10px] text-zinc-500 font-mono font-bold tracking-wider uppercase">Critical Leads</span>
            <div className="text-xl font-bold font-sans text-emerald-400">{liveStats.highPriorityCount} Leads</div>
            <p className="text-[10px] text-zinc-600">Importance Rank &ge; 75</p>
          </div>

          <div className="p-4 bg-zinc-900/30 border border-zinc-900 rounded-2xl space-y-1" id="metric-health">
            <span className="text-[10px] text-zinc-500 font-mono font-bold tracking-wider uppercase">Inbox Focus Health</span>
            <div className="text-xl font-bold font-sans text-zinc-100">{digest?.overallHealthScore || 85}% Score</div>
            <p className="text-[10px] text-zinc-600">Percentage of actionable mails</p>
          </div>
        </div>

        {/* Mid grid - charts and digest generation */}
        <div className="grid grid-cols-5 gap-6" id="analytics-visuals-grid">
          
          {/* Custom SVG Distribution Chart (3 cols) */}
          <div className="col-span-3 bg-zinc-900/10 border border-zinc-900 rounded-2xl p-5 space-y-4 flex flex-col h-[320px]" id="svg-dist-chart">
            <h3 className="text-xs font-bold text-zinc-400 font-mono tracking-wider uppercase flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-indigo-400" />
              OPPORTUNITY CATEGORY MATRIX
            </h3>

            <div className="flex-1 flex flex-col justify-between space-y-3 pt-2" id="distribution-chart-bars">
              {liveStats.distribution.map((item, idx) => {
                const percentage = liveStats.totalCount > 0 ? (item.count / liveStats.totalCount) * 100 : 0;
                
                return (
                  <div key={idx} className="space-y-1.5" id={`stat-row-${idx}`}>
                    <div className="flex items-center justify-between text-[11px] font-sans">
                      <span className="font-semibold text-zinc-300">{item.category} ({item.count})</span>
                      <span className="text-zinc-500 font-mono">Avg Rank: {item.avgImportance}/100</span>
                    </div>

                    <div className="h-2 w-full bg-zinc-900 rounded-full overflow-hidden border border-zinc-800/80">
                      <div 
                        className="h-full rounded-full transition-all duration-500" 
                        style={{ 
                          width: `${Math.max(4, percentage)}%`, 
                          backgroundColor: item.color 
                        }} 
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Digest custom constraints form (2 cols) */}
          <div className="col-span-2 bg-zinc-900/10 border border-zinc-900 rounded-2xl p-5 space-y-4 h-[320px] flex flex-col" id="digest-controller-card">
            <h3 className="text-xs font-bold text-zinc-400 font-mono tracking-wider uppercase flex items-center gap-1.5">
              <Settings className="w-4 h-4 text-indigo-400" />
              CONFIGURE INTELLIGENCE REPORT
            </h3>

            <p className="text-[11px] text-zinc-500 leading-normal">
              Instruct the Daily Focus summarizer. Focus priorities on specific contract thresholds, salary targets, or reply goals.
            </p>

            <form onSubmit={triggerGenerateDigest} className="flex-1 flex flex-col justify-between" id="digest-gen-form">
              <textarea
                className="w-full text-xs bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-300 outline-none focus:border-zinc-700 resize-none flex-1 mb-3 leading-relaxed"
                rows={4}
                placeholder="e.g. Focus on sponsorships above $10K, and ignore job alerts below $150K staff rate..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />

              <button
                type="submit"
                disabled={isGeneratingDigest}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-zinc-100 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/10 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-zinc-200" />
                <span>{isGeneratingDigest ? 'Generating Focus Report...' : 'Recompile Daily Digest'}</span>
              </button>
            </form>
          </div>

        </div>

        {/* Daily Digest Report (Printed Section if exist) */}
        <div className="space-y-4 pt-2" id="daily-digest-display">
          <p className="text-[10px] font-bold text-zinc-500 font-mono tracking-wider uppercase">PREVIEW: REGISTERED INTELLIGENCE DIGEST</p>

          <div className="p-6 bg-zinc-900/20 border border-zinc-900 rounded-2xl space-y-4 leading-relaxed font-sans" id="daily-digest-report-card">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
              <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-indigo-400" />
                DAILY OPPORTUNITY RECORD DIGEST
              </span>
              <span className="text-[10px] text-zinc-500 font-mono">Date Compiled: {digest?.date || new Date().toLocaleDateString()}</span>
            </div>

            <div className="text-xs text-zinc-400 leading-relaxed space-y-3 prose prose-invert max-w-none" id="digest-summary-markdown">
              {digest && digest.criticalSummary ? (
                // Safe basic mock line splitter to format list parameters 
                digest.criticalSummary.split('\n').map((line, lIdx) => {
                  if (line.startsWith('### ')) {
                    return <h3 key={lIdx} className="text-sm font-bold text-zinc-200 pt-2">{line.replace('### ', '')}</h3>;
                  }
                  if (line.startsWith('1. ') || line.startsWith('2. ') || line.startsWith('3. ')) {
                    return <p key={lIdx} className="ml-4 pl-1 text-[11px] text-zinc-300 font-sans border-l border-zinc-800"><strong className="text-zinc-200">{line.split(': ')[0]}</strong>: {line.split(': ')[1]}</p>;
                  }
                  return <p key={lIdx} className="text-[11px] font-normal leading-normal">{line}</p>;
                })
              ) : (
                <div id="no-digest-display" className="text-zinc-600 italic py-4">Click "Recompile Daily Digest" above to load dynamic overall executive report summary.</div>
              )}
            </div>

            {/* Inflow health disclaimer footer */}
            <div className="pt-3 border-t border-zinc-900 flex items-center gap-1.5 text-[10px] text-zinc-500" id="digest-card-footer">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
              <span>Inbox streams analyzed against personalized triggers. RAG indexing completed.</span>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
