/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Settings, 
  Trash2, 
  PlusCircle, 
  Cpu, 
  Database, 
  Bell, 
  ShieldCheck, 
  Mail, 
  RefreshCw, 
  AlertTriangle,
  Info 
} from 'lucide-react';
import { PreferenceLearningPattern } from '../types.js';

interface SettingsPanelProps {
  preferences: PreferenceLearningPattern[];
  onAddPreference: (pref: { term: string; category: string; importanceAdjustment: number; reason: string }) => void;
  onDeletePreference: (id: string) => void;
  activeMode: 'SANDBOX' | 'LIVE';
  toggleMode: () => void;
  isAuthenticated: boolean;
  onLogin: () => void;
  onLogout: () => void;
  userEmail?: string;
}

export default function SettingsPanel({
  preferences,
  onAddPreference,
  onDeletePreference,
  activeMode,
  toggleMode,
  isAuthenticated,
  onLogin,
  onLogout,
  userEmail
}: SettingsPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<'rules' | 'gmail' | 'notifications'>('rules');

  // Form states for Preference rule
  const [term, setTerm] = useState<string>('');
  const [category, setCategory] = useState<string>('SPONSORSHIP');
  const [adjustment, setAdjustment] = useState<number>(15);
  const [reason, setReason] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);

  // Notification configuration local states
  const [pushAlerts, setPushAlerts] = useState<boolean>(true);
  const [minPushThreshold, setMinPushThreshold] = useState<number>(80);
  const [enableSound, setEnableSound] = useState<boolean>(false);
  const [digestEmailTrigger, setDigestEmailTrigger] = useState<boolean>(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!term.trim()) return;

    onAddPreference({
      term,
      category,
      importanceAdjustment: Number(adjustment),
      reason: reason || "Manual User tuning override."
    });

    // Reset Form
    setTerm('');
    setAdjustment(15);
    setReason('');
    setShowAddForm(false);
  };

  const CATEGORIES = ['ALL', 'SPONSORSHIP', 'CLIENT', 'RECRUITER', 'FINANCE', 'SPAM', 'OTHER'];

  return (
    <div className="flex-1 flex flex-col h-full bg-[#09090b] text-zinc-100 overflow-hidden" id="settings-tab">
      
      {/* 1. Header */}
      <div className="p-4 border-b border-[#1f1f23] flex items-center justify-between min-h-[64px] bg-[#0c0c0e]/40" id="settings-header">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-400" />
          <h2 className="text-sm font-bold text-zinc-100 font-display uppercase tracking-wider">OpportunityOS Control Panel</h2>
        </div>
        <span className="text-[10px] text-zinc-500 font-mono">Customize priority vectors & integration schedules</span>
      </div>

      <div className="flex-1 flex overflow-hidden h-full" id="settings-workbench">
        
        {/* 2. Vertically tabbed settings categories left navigation */}
        <div className="w-56 border-r border-[#1f1f23] p-4 space-y-1.5 shrink-0 bg-[#0c0c0e]/15" id="settings-sidebar">
          <button
            onClick={() => setActiveSubTab('rules')}
            className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'rules'
                ? 'bg-[#18181b]/90 text-zinc-50 border border-[#27272a] shadow'
                : 'hover:bg-zinc-900/40 text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Cpu className="w-4 h-4 text-zinc-550" />
            <span>Memory & Rules Tuning</span>
          </button>

          <button
            onClick={() => setActiveSubTab('gmail')}
            className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'gmail'
                ? 'bg-[#18181b]/90 text-zinc-50 border border-[#27272a] shadow'
                : 'hover:bg-zinc-900/40 text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Database className="w-4 h-4 text-zinc-550" />
            <span>Gmail Integration</span>
          </button>

          <button
            onClick={() => setActiveSubTab('notifications')}
            className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'notifications'
                ? 'bg-[#18181b]/90 text-zinc-50 border border-[#27272a] shadow'
                : 'hover:bg-zinc-900/40 text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Bell className="w-4 h-4 text-zinc-550" />
            <span>Notifications Desk</span>
          </button>
        </div>

        {/* 3. Settings configurations form */}
        <div className="flex-1 overflow-y-auto p-6 scrollbar-none" id="settings-body">
          <AnimatePresence mode="wait">
            
            {/* Rules and Neural Tuning panel */}
            {activeSubTab === 'rules' && (
              <motion.div
                key="subtab-rules"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
                className="space-y-6 max-w-2xl"
                id="panel-rules"
              >
                <div className="p-4 bg-indigo-950/20 border border-indigo-500/20 rounded-2xl space-y-2">
                  <h3 className="text-xs font-bold text-indigo-300 flex items-center gap-1.5 leading-none">
                    <Cpu className="w-4 h-4" />
                    How score rules Recalibrate
                  </h3>
                  <p className="text-[11px] text-zinc-400 leading-relaxed font-sans">
                    Crawl terms and adjust priority levels autonomously. Add keyword vectors below to adjust predicted importance ranks dynamically whenever a message lands.
                  </p>
                </div>

                <div className="space-y-4" id="rules-matrix-header">
                  <div className="flex items-center justify-between pb-2 border-b border-[#1f1f23]">
                    <h3 className="text-[10px] font-bold text-zinc-500 font-mono tracking-wider uppercase">LEARNED WEIGHT PATTERNS ({preferences.length})</h3>
                    <button 
                      onClick={() => setShowAddForm(!showAddForm)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0c0c0e]/80 border border-[#1f1f23] hover:bg-[#151518] rounded-xl text-xs font-semibold cursor-pointer text-zinc-300 transition-all shadow"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Configure Term Match</span>
                    </button>
                  </div>

                  {/* Manual add preference form */}
                  {showAddForm && (
                    <form onSubmit={handleSubmit} className="p-5 bg-[#0c0c0e]/80 border border-[#1f1f23] rounded-2xl flex flex-col gap-4 shadow-xl" id="settings-rules-form">
                      <h4 className="text-xs font-bold text-zinc-200 font-display">Create Manual Tuning Weight</h4>
                      
                      <div className="grid grid-cols-2 gap-4 text-xs" id="rules-form-fields">
                        <div className="space-y-1.5">
                          <label className="text-zinc-400 font-medium font-sans">Target Keyword/Term (e.g., 'React', 'sponsor')</label>
                          <input
                            type="text"
                            required
                            placeholder="Enter keyword..."
                            className="w-full bg-[#050507] border border-[#27272a] rounded-lg px-3 py-2 text-zinc-200 outline-none focus:border-indigo-500 transition-colors"
                            value={term}
                            onChange={(e) => setTerm(e.target.value)}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-zinc-400 font-medium font-sans">Classification Category</label>
                          <select
                            className="w-full bg-[#050507] border border-[#27272a] rounded-lg px-3 py-2 text-zinc-200 outline-none focus:border-indigo-500 transition-colors cursor-pointer"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                          >
                            {CATEGORIES.map(cat => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-zinc-400 font-medium font-sans">Scoring Rank Delta (-50 to +50)</label>
                          <input
                            type="number"
                            min="-50"
                            max="50"
                            className="w-full bg-[#050507] border border-[#27272a] rounded-lg px-3 py-2 text-zinc-200 outline-none focus:border-indigo-500 transition-colors"
                            value={adjustment}
                            onChange={(e) => setAdjustment(Number(e.target.value))}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-zinc-400 font-medium font-sans">Reason/Logical Justification</label>
                          <input
                            type="text"
                            placeholder="e.g. Prioritize high-ticket consult contract leads..."
                            className="w-full bg-[#050507] border border-[#27272a] rounded-lg px-3 py-2 text-zinc-200 outline-none focus:border-indigo-500 transition-colors"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 justify-end text-xs" id="rules-form-actions">
                        <button
                          type="button"
                          onClick={() => setShowAddForm(false)}
                          className="px-3 py-1.5 bg-zinc-950 text-zinc-400 hover:text-zinc-300 border border-[#1f1f23] rounded-lg cursor-pointer font-semibold transition-all"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-zinc-100 rounded-lg cursor-pointer font-semibold transition-all shadow"
                        >
                          Apply Term Weight
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Rules list */}
                  <div className="space-y-3" id="settings-preferences-list">
                    {preferences.map((pref, idx) => (
                      <div 
                        key={pref.id}
                        className="p-4 bg-[#0c0c0e]/60 border border-[#1f1f23] rounded-2xl flex items-center justify-between text-xs hover:border-[#1f1f23]/80 transition-all shadow-sm"
                        id={`pref-rule-item-${idx}`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`p-2 rounded-lg font-mono font-bold border ${
                            pref.importanceAdjustment >= 0 
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25' 
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/25'
                          }`}>
                            {pref.importanceAdjustment >= 0 ? '+' : ''}{pref.importanceAdjustment}%
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-zinc-200">"{pref.term}"</span>
                              <span className="text-[8px] text-[#818cf8] font-mono bg-indigo-950/40 border border-indigo-500/20 px-1.5 py-0.5 rounded font-bold uppercase tracking-wide">
                                {pref.category}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500 mt-1 leading-normal font-sans">{pref.reason}</p>
                          </div>
                        </div>

                        <button
                          onClick={() => onDeletePreference(pref.id)}
                          className="p-1.5 rounded hover:bg-[#1f1f23] hover:text-rose-400 text-zinc-650 transition-colors cursor-pointer"
                          title="Wipe Preference Rule"
                        >
                          <Trash2 className="w-4.5 h-4.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Gmail integration control board block */}
            {activeSubTab === 'gmail' && (
              <motion.div
                key="subtab-gmail"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
                className="space-y-6 max-w-2xl"
                id="panel-gmail"
              >
                <div className="p-4 bg-[#0c0c0e]/40 border border-[#1f1f23] rounded-2xl space-y-4 shadow-md">
                  <div className="flex items-center justify-between border-b border-[#1f1f23] pb-3">
                    <div className="flex items-center gap-2">
                      <Database className="w-4.5 h-4.5 text-indigo-400" />
                      <h3 className="text-xs font-bold text-zinc-200 font-display">Google Workspace Authorization Gateway</h3>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border ${
                      activeMode === 'LIVE' ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' : 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                    }`}>
                      {activeMode === 'LIVE' ? 'LIVE SYNC MODE' : 'SANDBOX SIMULATOR'}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed font-sans">
                    Toggle your sandbox simulation mode, or configure a real Google OAuth credential pipeline to index, crawl, summarize, and prioritize official inbox threads dynamically.
                  </p>

                  <div className="p-4 bg-[#0a0a0c] border border-[#1f1f23] rounded-xl flex items-center justify-between gap-4" id="mode-switcher-card">
                    <div>
                      <span className="text-[10px] text-zinc-500 font-mono font-semibold uppercase block">Execution Ingress Stack</span>
                      <span className="text-xs font-semibold text-zinc-200 mt-0.5 block">
                        Currently running: {activeMode === 'LIVE' ? 'Live Workspace OAuth Syncs' : 'Local Sandbox Mock Threads'}
                      </span>
                    </div>

                    <button
                      onClick={toggleMode}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#121215] border border-zinc-800 hover:bg-[#1a1a1f] transition-all cursor-pointer text-indigo-400 hover:text-indigo-300"
                    >
                      Switch to {activeMode === 'LIVE' ? 'Sandbox Simulation' : 'Live Gmail Auth'}
                    </button>
                  </div>
                </div>

                <div className="p-5 border border-[#1f1f23] bg-[#0c0c0e]/30 rounded-2xl space-y-4" id="oauth-credentials-settings">
                  <h4 className="text-xs font-bold text-zinc-200 font-display uppercase tracking-wide">Gmail OAuth Credentials Configuration</h4>
                  
                  {activeMode === 'LIVE' ? (
                    <div>
                      {isAuthenticated ? (
                        <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-xl space-y-3">
                          <div className="flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-emerald-400 drop-shadow-[0_0_5px_rgba(16,185,129,0.3)]" />
                            <div>
                              <span className="text-xs font-bold text-zinc-200 block leading-tight">Access Token Verified</span>
                              <span className="text-[10px] text-zinc-500 font-mono mt-0.5 block">Authenticated Operator: {userEmail}</span>
                            </div>
                          </div>
                          
                          <p className="text-[11px] text-zinc-400 leading-relaxed">
                            Your Gmail access sessions keys are bound correctly over secure HTTPS. Indexers will run scheduled vector updates automatically.
                          </p>

                          <button 
                            onClick={onLogout}
                            className="px-3.5 py-1.5 border border-[#27272a] hover:bg-zinc-800 rounded-lg text-[11px] font-semibold text-rose-400 cursor-pointer"
                          >
                            Revoke Authorizations
                          </button>
                        </div>
                      ) : (
                        <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-3">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5 text-amber-400" />
                            <div>
                              <span className="text-xs font-bold text-zinc-200 block leading-tight">Awaiting Google Authentication</span>
                              <p className="text-[10px] text-zinc-500 mt-0.5">Please authorize access to complete live indexing</p>
                            </div>
                          </div>

                          <button 
                            onClick={onLogin}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-zinc-100 font-semibold text-xs rounded-xl cursor-pointer transition-all shadow"
                          >
                            Authorize Google Account
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 bg-zinc-900/10 border border-[#27272a] rounded-xl text-center space-y-2">
                      <Mail className="w-8 h-8 text-zinc-700 mx-auto" />
                      <h4 className="text-xs font-semibold text-zinc-300">Simulation active. No credentials required.</h4>
                      <p className="text-[11px] text-zinc-550 max-w-sm mx-auto">
                        Your workspace is running off the offline sandbox pool. Toggling back to Gmail Mode will enable real Workspace access.
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* Notifications panel block */}
            {activeSubTab === 'notifications' && (
              <motion.div
                key="subtab-notifications"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
                className="space-y-6 max-w-2xl"
                id="panel-notifications"
              >
                <div className="p-4 border border-[#1f1f23] bg-[#0c0c0e]/30 rounded-2xl space-y-4 shadow-md">
                  <div className="flex items-center gap-2 border-b border-[#1f1f23] pb-3">
                    <Bell className="w-4.5 h-4.5 text-indigo-400" />
                    <h3 className="text-xs font-bold text-zinc-200 font-display">System Notifications Desk</h3>
                  </div>

                  {/* Toggle notification rule 1 */}
                  <div className="flex items-center justify-between p-3.5 bg-[#0d0d10] border border-[#1f1f23] rounded-xl" id="notify-row-push">
                    <div>
                      <span className="text-xs font-bold text-zinc-200 block">Push High Priority Alerts</span>
                      <p className="text-[11px] text-zinc-500 mt-0.5">Push desktop notifications when a high focus level opportunity is indexed.</p>
                    </div>

                    <button
                      onClick={() => setPushAlerts(!pushAlerts)}
                      className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                        pushAlerts ? 'bg-indigo-600' : 'bg-zinc-800'
                      }`}
                    >
                      <div className={`w-4 h-4 bg-zinc-100 rounded-full transition-transform ${pushAlerts ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  {/* Rating Threshold Slider slider */}
                  {pushAlerts && (
                    <div className="p-4 bg-zinc-950 border border-[#1f1f23]/80 rounded-xl space-y-2" id="notify-row-threshold">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300 font-medium font-sans">Min Score for Push Priority</span>
                        <span className="text-indigo-400 font-mono font-bold">{minPushThreshold}% score</span>
                      </div>
                      <input
                        type="range"
                        min="50"
                        max="95"
                        value={minPushThreshold}
                        onChange={(e) => setMinPushThreshold(Number(e.target.value))}
                        className="w-full h-1 bg-zinc-850 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                        id="threshold-slider-alert"
                      />
                    </div>
                  )}

                  {/* Toggle notification rule 2 */}
                  <div className="flex items-center justify-between p-3.5 bg-[#0d0d10] border border-[#1f1f23] rounded-xl" id="notify-row-digest">
                    <div>
                      <span className="text-xs font-bold text-zinc-200 block">Daily Briefings compilation</span>
                      <p className="text-[11px] text-zinc-500 mt-0.5">Send a morning briefing summary direct to the configured email.</p>
                    </div>

                    <button
                      onClick={() => setDigestEmailTrigger(!digestEmailTrigger)}
                      className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                        digestEmailTrigger ? 'bg-indigo-600' : 'bg-zinc-800'
                      }`}
                    >
                      <div className={`w-4 h-4 bg-zinc-100 rounded-full transition-transform ${digestEmailTrigger ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  {/* Toggle Sound */}
                  <div className="flex items-center justify-between p-3.5 bg-[#0d0d10] border border-[#1f1f23] rounded-xl" id="notify-row-sound">
                    <div>
                      <span className="text-xs font-bold text-zinc-200 block">Audio Ping alert</span>
                      <p className="text-[11px] text-zinc-500 mt-0.5">Play a soft radar click whenever a critical opportunity is extracted.</p>
                    </div>

                    <button
                      onClick={() => setEnableSound(!enableSound)}
                      className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                        enableSound ? 'bg-indigo-600' : 'bg-zinc-800'
                      }`}
                    >
                      <div className={`w-4 h-4 bg-zinc-100 rounded-full transition-transform ${enableSound ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                  </div>

                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>

      </div>

    </div>
  );
}
