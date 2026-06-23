/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Terminal, 
  Cpu, 
  UserCheck, 
  ShieldAlert, 
  Play, 
  Sparkles,
  Layers,
  Clock,
  ArrowRight
} from 'lucide-react';
import { Email, Opportunity } from '../types.js';

interface AgentPlaygroundProps {
  emails: Array<Email & { opportunity: Opportunity | null }>;
  onAnalyzeEmail: (emailId: string) => void;
  analyzingIds: string[];
}

export default function AgentPlayground({
  emails,
  onAnalyzeEmail,
  analyzingIds
}: AgentPlaygroundProps) {
  const [selectedEmailId, setSelectedEmailId] = useState<string>('');
  
  const analyzedEmails = emails.filter(e => e.opportunity !== null);
  const selectedEmail = emails.find(e => e.id === (selectedEmailId || analyzedEmails[0]?.id));

  const triggerAnalyze = (id: string) => {
    onAnalyzeEmail(id);
  };

  const currentOpportunity = selectedEmail?.opportunity;

  return (
    <div className="flex-1 flex flex-col h-full bg-[#09090b] text-zinc-100 overflow-hidden" id="agent-playground">
      
      {/* Page Header */}
      <div className="p-4 border-b border-[#1f1f23] flex items-center justify-between min-h-[64px] bg-[#0c0c0e]/40" id="playground-header">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-indigo-400" />
          <h2 className="text-sm font-bold text-zinc-100 font-display uppercase tracking-wide">Multi-Agent Workflow Playground</h2>
        </div>
        <p className="text-xs text-zinc-500 font-mono">LangGraph Orchestration Trace Trace</p>
      </div>

      <div className="flex-1 flex overflow-hidden" id="playground-grid">
        {/* Left selector panel of emails */}
        <div className="w-72 border-r border-[#1f1f23] flex flex-col h-full overflow-hidden bg-[#0c0c0e]/30" id="playground-sidebar">
          <div className="p-3.5 bg-[#0a0a0c]/80 border-b border-[#1f1f23]">
            <span className="text-[9px] font-bold text-zinc-500 font-mono tracking-wider uppercase">Select Analyzed Execution</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#1f1f23]/40" id="playground-list">
            {emails.map(item => {
              const isSelected = selectedEmail?.id === item.id;
              const isAnalyzed = item.opportunity !== null;
              
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedEmailId(item.id)}
                  className={`p-3 text-xs cursor-pointer transition-all hover:bg-[#131316]/50 font-sans ${
                    isSelected ? 'bg-[#18181b]/80 border-l-2 border-indigo-400 text-zinc-50 shadow-[0_4px_12px_rgba(0,0,0,0.5)]' : 'text-zinc-400 border-l-2 border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[9px] text-zinc-500 mb-1">
                    <span>{item.senderName}</span>
                    <span className={isAnalyzed ? 'text-emerald-400 font-medium' : 'text-amber-500 font-medium animate-pulse'}>
                      {isAnalyzed ? 'Trace Ready' : 'Unanalyzed'}
                    </span>
                  </div>
                  <p className="font-semibold text-zinc-200 line-clamp-1">{item.subject}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right workspace panel illustrating Graph and traces */}
        <div className="flex-1 flex flex-col h-full overflow-hidden p-6 space-y-6 bg-[#09090b]" id="playground-canvas">
          {selectedEmail ? (
            <div className="flex-1 flex flex-col h-full space-y-5 overflow-hidden" id="playground-details">
              
              {/* Micro specs of the graph */}
              <div className="flex items-center justify-between p-4 bg-[#0c0c0e]/85 border border-[#1f1f23] rounded-xl shadow-xl" id="agent-specs-card">
                <div>
                  <h3 className="text-xs font-bold text-zinc-200 font-display">{selectedEmail.subject}</h3>
                  <p className="text-[10px] text-zinc-500 font-mono mt-1">Sender: {selectedEmail.senderEmail} | Ingest ID: {selectedEmail.id}</p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-zinc-400 font-mono bg-zinc-950 px-2 py-1 rounded border border-[#27272a]">
                    Tokens: ~1.2K
                  </span>
                  <button 
                    onClick={() => triggerAnalyze(selectedEmail.id)}
                    disabled={analyzingIds.includes(selectedEmail.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-zinc-100 rounded-lg text-xs font-semibold cursor-pointer select-none transition-all shadow-md shadow-indigo-600/10 glow-btn"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Run Pipeline</span>
                  </button>
                </div>
              </div>

              {/* Agent Orchestration Steps Timeline & Tree visual */}
              <div className="flex-1 flex gap-5 overflow-hidden" id="trace-visuals-row">
                
                 {/* Visual state machine topology map */}
                <div className="w-48 bg-[#0a0a0c] border border-[#1f1f23] rounded-xl p-4 flex flex-col space-y-3 shrink-0 shadow-lg" id="orchestrator-nodes-graph">
                  <p className="text-[9px] text-zinc-500 font-mono font-bold tracking-wider uppercase">GRAPH NODES MAP</p>
                  
                  <div className="flex-1 flex flex-col justify-between items-center py-2 relative" id="graph-edges">
                    {/* Visual Vertical line */}
                    <div className="absolute w-px bg-[#27272a] h-4/5 top-10 left-1/2 -translate-x-1/2 z-0" />

                    {/* Node 1 */}
                    <div className="p-2 bg-[#141416] border border-[#27272a] rounded-lg text-center w-full z-10 text-[10px] font-medium text-zinc-400">
                      Input Node: Inbox Synced
                    </div>

                    <ArrowRight className="w-3 h-3 text-zinc-600 rotate-90" />

                    {/* Node 2 */}
                    <div className="p-2 border bg-indigo-950/40 text-indigo-300 border-indigo-500/20 rounded-lg text-center w-full z-10 leading-normal text-[10px] font-bold shadow-lg shadow-indigo-600/5">
                      Supervisor Agent
                      <span className="text-[9px] text-[#52525b] block font-normal">Routes & Quality check</span>
                    </div>

                    <ArrowRight className="w-3 h-3 text-zinc-600 rotate-90" />

                    {/* Node 3 */}
                    <div className="p-2 bg-[#141416] border border-[#27272a] rounded-lg text-center w-full z-10 text-[10px] font-medium text-zinc-400">
                      {currentOpportunity ? `${currentOpportunity.category} AGENT` : 'SPECIALIZED AGENTS'}
                      <span className="text-[9px] text-[#52525b] block font-normal">Domain Extractor</span>
                    </div>

                    <ArrowRight className="w-3 h-3 text-zinc-600 rotate-90" />

                    {/* Node 4 */}
                    <div className="p-2 bg-[#141416] border border-[#27272a] rounded-lg text-center w-full z-10 text-[10px] font-mono text-zinc-400">
                      Output: Draft + Rank
                    </div>
                  </div>
                </div>

                {/* Actual trace streams terminal */}
                <div className="flex-1 bg-[#0a0a0c] border border-[#1f1f23] rounded-xl p-4 flex flex-col overflow-hidden shadow-lg" id="agent-console">
                  <div className="flex items-center justify-between border-b border-[#1f1f23] pb-2.5 mb-3" id="console-header">
                    <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5 font-mono">
                      <Terminal className="w-4 h-4 text-[#a5b4fc] drop-shadow-[0_0_4px_rgba(165,180,252,0.3)]" />
                      REASONING TRACE LOGS
                    </span>
                    <span className="text-[9px] text-zinc-600 font-mono tracking-wider">SYSTEM: ACTIVE</span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-4 font-mono text-[11px] pr-2" id="console-scroller">
                    {currentOpportunity && currentOpportunity.agentSteps ? (
                      currentOpportunity.agentSteps.map((step, idx) => (
                        <div key={idx} className="p-3.5 rounded-lg bg-[#09090b]/80 border border-[#1f1f23] leading-relaxed text-zinc-400 space-y-1.5 shadow" id={`console-step-${idx}`}>
                          <div className="flex items-center justify-between text-[9px]">
                            <span className="font-bold text-[#818cf8] flex items-center gap-1 font-mono tracking-wide uppercase">
                              <Cpu className="w-3 h-3 text-[#a5b4fc]" />
                              {step.agent}
                            </span>
                            <span className="text-zinc-650 font-mono">{new Date(step.timestamp).toLocaleTimeString()}</span>
                          </div>
                          
                          <p className="text-[#f4f4f5] font-semibold text-xs pt-0.5">{step.action}</p>
                          
                          <p className="text-zinc-400 text-[11px] pt-1.5 border-t border-[#1f1f23]/60 font-sans leading-relaxed">
                            {step.result}
                          </p>
                        </div>
                      ))
                    ) : (
                      <div className="p-6 text-center text-zinc-500 flex flex-col items-center justify-center h-full">
                        <Terminal className="w-8 h-8 text-[#27272a] mb-2" />
                        <span className="text-xs leading-relaxed font-sans">No trace metrics recorded yet. Run pipeline analysis or synchronize streams to generate trace nodes.</span>
                      </div>
                    )}
                  </div>
                </div>

              </div>

            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center h-full text-zinc-600">
              <Cpu className="w-10 h-10 text-zinc-800 mb-3" />
              <p className="text-sm font-semibold">Select an email execution block on the left panel to display Agent Trace Trees.</p>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
