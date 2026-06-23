/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Inbox, 
  Terminal, 
  Search, 
  Settings, 
  TrendingUp, 
  RefreshCw, 
  Layers, 
  LogOut, 
  ShieldCheck, 
  HelpCircle,
  Database,
  LayoutDashboard,
  Award
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  setTab: (tab: string) => void;
  activeMode: 'SANDBOX' | 'LIVE';
  toggleMode: () => void;
  isAuthenticated: boolean;
  onLogin: () => void;
  onLogout: () => void;
  userEmail?: string;
  onSync: () => void;
  isSyncing: boolean;
  stats: {
    totalCount: number;
    highPriorityCount: number;
  };
}

export default function Sidebar({
  currentTab,
  setTab,
  activeMode,
  toggleMode,
  isAuthenticated,
  onLogin,
  onLogout,
  userEmail,
  onSync,
  isSyncing,
  stats
}: SidebarProps) {
  return (
    <div className="w-64 bg-[#0c0c0e] border-r border-[#1f1f23] text-zinc-400 flex flex-col h-full select-none" id="sidebar-container">
      {/* Header */}
      <div className="p-5 border-b border-[#1f1f23] flex items-center justify-between" id="sidebar-header">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-indigo-500/10 text-indigo-400 rounded-lg border border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.1)]">
            <Layers className="w-5 font-bold h-5" />
          </div>
          <div>
            <h1 className="font-bold font-display text-transparent bg-clip-text bg-gradient-to-r from-zinc-50 via-zinc-200 to-indigo-300 tracking-tight text-sm leading-tight">OpportunityOS</h1>
            <span className="text-[10px] text-zinc-500 font-mono tracking-wider">AI AGENT ENGINE v1.0</span>
          </div>
        </div>
      </div>

      {/* Sync/Status Indicator */}
      <div className="px-4 py-3 bg-[#131316]/50 border-b border-[#1f1f23] flex flex-col gap-2" id="sidebar-status-box">
        <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
          <span className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
            <span className={`w-1.5 h-1.5 rounded-full ${activeMode === 'LIVE' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-pulse' : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]'}`} />
            {activeMode === 'LIVE' ? 'LIVE INBOX' : 'SANDBOX SIM'}
          </span>
          <button 
            onClick={onSync}
            disabled={isSyncing}
            className="p-1 rounded hover:bg-[#1f1f23] text-zinc-400 hover:text-zinc-200 transition-all cursor-pointer glow-btn"
            title="Sync Inbox"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-indigo-400' : ''}`} />
          </button>
        </div>
        
        {/* Toggle Platform mode */}
        <div className="flex items-center justify-between mt-1">
          <span className="text-[10px] text-zinc-500 font-mono">Execution Stack</span>
          <button 
            onClick={toggleMode}
            className="text-[9px] px-2 py-0.5 rounded border border-[#27272a] bg-[#101012] hover:bg-[#1c1c1f] transition-all font-mono text-indigo-400 font-semibold cursor-pointer"
          >
            Switch to {activeMode === 'LIVE' ? 'Sandbox' : 'Gmail'}
          </button>
        </div>
      </div>

      {/* Navigation menus */}
      <div className="flex-1 p-3 space-y-1 overflow-y-auto" id="sidebar-nav">
        <p className="px-2 py-1 text-[9px] font-bold text-zinc-600 tracking-wider uppercase font-mono">WORKSPACE</p>
        
        <button
          onClick={() => setTab('home')}
          className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            currentTab === 'home' 
              ? 'bg-[#18181b]/80 text-zinc-50 border border-[#27272a] shadow-[0_4px_12px_rgba(0,0,0,0.5)]' 
              : 'hover:bg-zinc-900/40 hover:text-zinc-200 text-zinc-400 border border-transparent'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <LayoutDashboard className={`w-4 h-4 ${currentTab === 'home' ? 'text-indigo-400' : 'text-zinc-500'}`} />
            <span>Home Dashboard</span>
          </div>
        </button>

        <button
          onClick={() => setTab('inbox')}
          className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            currentTab === 'inbox' 
              ? 'bg-[#18181b]/80 text-zinc-50 border border-[#27272a] shadow-[0_4px_12px_rgba(0,0,0,0.5)]' 
              : 'hover:bg-zinc-900/40 hover:text-zinc-200 text-zinc-400 border border-transparent'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Inbox className={`w-4 h-4 ${currentTab === 'inbox' ? 'text-indigo-400' : 'text-zinc-500'}`} />
            <span>Inbox Intelligence</span>
          </div>
          {stats.totalCount > 0 && (
            <span className="px-1.5 py-0.2 bg-[#27272a] text-[10px] rounded text-zinc-400 border border-[#3f3f46] font-mono">
              {stats.totalCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setTab('ranking')}
          className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            currentTab === 'ranking' 
              ? 'bg-[#18181b]/80 text-zinc-50 border border-[#27272a] shadow-[0_4px_12px_rgba(0,0,0,0.5)]' 
              : 'hover:bg-zinc-900/40 hover:text-zinc-200 text-zinc-400 border border-transparent'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Award className={`w-4 h-4 ${currentTab === 'ranking' ? 'text-indigo-400' : 'text-zinc-500'}`} />
            <span>Opportunity Ranking</span>
          </div>
          {stats.highPriorityCount > 0 && (
            <span className="px-1.5 py-0.2 bg-indigo-500/10 text-[9px] rounded text-indigo-300 font-mono font-medium border border-indigo-500/20">
              {stats.highPriorityCount} HIGH
            </span>
          )}
        </button>

        <button
          onClick={() => setTab('search')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            currentTab === 'search' 
              ? 'bg-[#18181b]/80 text-zinc-50 border border-[#27272a] shadow-[0_4px_12px_rgba(0,0,0,0.5)]' 
              : 'hover:bg-zinc-900/40 hover:text-zinc-200 text-zinc-400 border border-transparent'
          }`}
        >
          <Search className={`w-4 h-4 ${currentTab === 'search' ? 'text-indigo-400' : 'text-zinc-500'}`} />
          <span>Semantic Search</span>
        </button>

        <button
          onClick={() => setTab('analytics')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            currentTab === 'analytics' 
              ? 'bg-[#18181b]/80 text-zinc-50 border border-[#27272a] shadow-[0_4px_12px_rgba(0,0,0,0.5)]' 
              : 'hover:bg-zinc-900/40 hover:text-zinc-200 text-zinc-400 border border-transparent'
          }`}
        >
          <TrendingUp className={`w-4 h-4 ${currentTab === 'analytics' ? 'text-indigo-400' : 'text-zinc-500'}`} />
          <span>Analytics Page</span>
        </button>

        <button
          onClick={() => setTab('settings')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            currentTab === 'settings' 
              ? 'bg-[#18181b]/80 text-zinc-50 border border-[#27272a] shadow-[0_4px_12px_rgba(0,0,0,0.5)]' 
              : 'hover:bg-zinc-900/40 hover:text-zinc-200 text-zinc-400 border border-transparent'
          }`}
        >
          <Settings className={`w-4 h-4 ${currentTab === 'settings' ? 'text-indigo-400' : 'text-zinc-500'}`} />
          <span>Settings Page</span>
        </button>

        <button
          onClick={() => setTab('agents')}
          className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            currentTab === 'agents' 
              ? 'bg-[#18181b]/80 text-zinc-50 border border-[#27272a] shadow-[0_4px_12px_rgba(0,0,0,0.5)]' 
              : 'hover:bg-zinc-900/40 hover:text-zinc-200 text-zinc-400 border border-transparent'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Terminal className={`w-4 h-4 ${currentTab === 'agents' ? 'text-indigo-400' : 'text-zinc-500'}`} />
            <span>Multi-Agent Tracing</span>
          </div>
        </button>
      </div>

      {/* Gmail Authorization details */}
      <div className="p-4 border-t border-[#1f1f23] bg-[#0c0c0e]/90" id="sidebar-auth-panel">
        {activeMode === 'LIVE' ? (
          <div>
            {isAuthenticated ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 drop-shadow-[0_0_4px_rgba(16,185,129,0.3)]" />
                  <span className="text-[11px] text-zinc-300 truncate max-w-[150px] font-mono leading-none">
                    {userEmail || 'Gmail Connected'}
                  </span>
                </div>
                <button 
                  onClick={onLogout}
                  className="w-full flex items-center justify-center gap-2 px-2.5 py-1.5 text-[11px] font-medium border border-[#27272a] hover:bg-[#1f1f23] rounded-lg text-zinc-400 hover:text-zinc-200 transition-all cursor-pointer glow-btn"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Disconnect</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-[10px] text-zinc-500 leading-normal">
                  Connect Workspace account to index your official inbox in real-time.
                </p>
                <button 
                  onClick={onLogin}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-indigo-600 hover:bg-indigo-500 text-zinc-100 rounded-lg text-xs font-semibold cursor-pointer transition-all shadow-lg shadow-indigo-600/10 glow-btn"
                >
                  <Database className="w-3.5 h-3.5 text-indigo-200" />
                  <span>Connect Gmail</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center p-2.5 rounded-lg bg-indigo-950/20 border border-indigo-500/20 shadow-[inset_0_1px_20px_rgba(99,102,241,0.05)]">
            <span className="text-[10px] font-mono font-bold text-indigo-400 block mb-0.5 tracking-wide">SANDBOX ACTIVE</span>
            <span className="text-[9px] text-zinc-500 leading-normal">Fully simulated local pipeline running on mock emails. No permissions needed.</span>
          </div>
        )}
      </div>
    </div>
  );
}
