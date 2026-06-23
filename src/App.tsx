/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar.js';
import EmailDashboard from './components/EmailDashboard.js';
import AgentPlayground from './components/AgentPlayground.js';
import SemanticSearch from './components/SemanticSearch.js';
import AnalyticsPanel from './components/AnalyticsPanel.js';
import HomeDashboard from './components/HomeDashboard.js';
import OpportunityRanking from './components/OpportunityRanking.js';
import SettingsPanel from './components/SettingsPanel.js';
import { Email, Opportunity, PreferenceLearningPattern, RAGQueryResult, DailyDigest } from './types.js';

export default function App() {
  const [tab, setTab] = useState<string>('home');
  const [selectedEmailGlobal, setSelectedEmailGlobal] = useState<(Email & { opportunity: Opportunity | null }) | null>(null);
  const [emails, setEmails] = useState<Array<Email & { opportunity: Opportunity | null }>>([]);
  const [preferences, setPreferences] = useState<PreferenceLearningPattern[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [digest, setDigest] = useState<DailyDigest | null>(null);
  const [activeMode, setActiveMode] = useState<'SANDBOX' | 'LIVE'>('SANDBOX');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isGeneratingDigest, setIsGeneratingDigest] = useState<boolean>(false);
  const [analyzingIds, setAnalyzingIds] = useState<string[]>([]);
  
  // Simulated Authentication State for Sandbox and Workspace Demonstration
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [userEmail, setUserEmail] = useState<string>('');
  const [accessToken, setAccessToken] = useState<string>('');

  // 1. Initial Load of DB records
  useEffect(() => {
    fetchEmails();
    fetchPreferences();
    fetchStats();
    fetchDigest();
  }, []);

  const fetchEmails = async () => {
    try {
      const res = await fetch('/api/emails');
      if (res.ok) {
        const data = await res.json();
        setEmails(data.emails || []);
      }
    } catch (e) {
      console.error("Failed fetching emails", e);
    }
  };

  const fetchPreferences = async () => {
    try {
      const res = await fetch('/api/preferences');
      if (res.ok) {
        const data = await res.json();
        setPreferences(data.preferences || []);
      }
    } catch (e) {
      console.error("Failed fetching preferences", e);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/stats');
      if (res.ok) {
        const data = await res.json();
        setStats(data || null);
      }
    } catch (e) {
      console.error("Failed fetching stats", e);
    }
  };

  const fetchDigest = async (instructions: string = '') => {
    setIsGeneratingDigest(true);
    try {
      const res = await fetch(`/api/digest?instructions=${encodeURIComponent(instructions)}`);
      if (res.ok) {
        const data = await res.json();
        setDigest(data.digest || null);
      }
    } catch (e) {
      console.error("Failed fetching digest", e);
    } finally {
      setIsGeneratingDigest(false);
    }
  };

  // 2. Syncing mailbox
  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }

      const res = await fetch('/api/sync', {
        method: 'POST',
        headers
      });

      if (res.ok) {
        await fetchEmails();
        await fetchStats();
      }
    } catch (e) {
      console.error("Sync flow failed", e);
    } finally {
      setIsSyncing(false);
    }
  };

  // 3. Force Agent parsing on specific mail
  const handleAnalyzeEmail = async (emailId: string) => {
    setAnalyzingIds(prev => [...prev, emailId]);
    try {
      const res = await fetch(`/api/analyze/${emailId}`, {
        method: 'POST'
      });
      if (res.ok) {
        await fetchEmails();
        await fetchStats();
        await fetchDigest();
      }
    } catch (e) {
      console.error("Analyze email agency sequence failed", e);
    } finally {
      setAnalyzingIds(prev => prev.filter(id => id !== emailId));
    }
  };

  // 4. Update Opportunity status (Mark replied, Star or Archive)
  const handleUpdateStatus = async (emailId: string, status: 'NEW' | 'REPLIED' | 'ARCHIVED' | 'STARRED') => {
    try {
      const res = await fetch('/api/opportunity/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailId, status })
      });
      if (res.ok) {
        await fetchEmails();
        await fetchStats();
        await fetchDigest();
      }
    } catch (e) {
      console.error("Failed marking opportunity status", e);
    }
  };

  // 5. Send professional auto-draft
  const handleSendReply = async (emailId: string, subject: string, body: string): Promise<boolean> => {
    const confirmation = window.confirm("Are you sure you want to release and send this email proposal draft to the sender?");
    if (!confirmation) return false;

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }

      const res = await fetch('/api/reply/send', {
        method: 'POST',
        headers,
        body: JSON.stringify({ emailId, subject, body })
      });

      if (res.ok) {
        alert("Reply successfully compiled and sent via the Workspace gateway.");
        await fetchEmails();
        return true;
      }
    } catch (e) {
      console.error("Send reply pipeline failed", e);
    }
    return false;
  };

  // 6. Handle Hybrid RAG Search query
  const handleSearchQuery = async (query: string): Promise<RAGQueryResult[]> => {
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        return data.results || [];
      }
    } catch (e) {
      console.error("Search query failed", e);
    }
    return [];
  };

  // 7. Add Custom Learned Parameter Tuning rules
  const handleAddPreference = async (pref: { term: string; category: string; importanceAdjustment: number; reason: string }) => {
    try {
      const res = await fetch('/api/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pref)
      });
      if (res.ok) {
        await fetchPreferences();
        await fetchEmails();
        await fetchStats();
      }
    } catch (e) {
      console.error("Failed adding preference pattern", e);
    }
  };

  // 8. Delete preference pattern
  const handleDeletePreference = async (id: string) => {
    try {
      const res = await fetch(`/api/preferences/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        await fetchPreferences();
        await fetchEmails();
        await fetchStats();
      }
    } catch (e) {
      console.error("Failed deleting preference", e);
    }
  };

  // 9. Change Environment simulation mode 
  const handleToggleMode = async () => {
    const targetMode = activeMode === 'SANDBOX' ? 'LIVE' : 'SANDBOX';
    try {
      const res = await fetch('/api/settings/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: targetMode })
      });
      if (res.ok) {
        setActiveMode(targetMode);
        setIsAuthenticated(false);
        setAccessToken('');
        setUserEmail('');
        await fetchEmails();
        await fetchStats();
        await fetchDigest();
      }
    } catch (e) {
      console.error("Toggle platform mode failed", e);
    }
  };

  // Interactive popup simulations for connecting Workspace account
  const handleLogin = () => {
    const email = prompt("Enter your Google Account email to authorize OAuth scope:");
    if (email) {
      setIsAuthenticated(true);
      setUserEmail(email);
      setAccessToken("mock_google_oauth_access_token_token_" + Date.now());
      alert(`Access scope granted! Initializing secure Gmail token bindings over Workspace API.`);
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUserEmail('');
    setAccessToken('');
  };

  const totalCount = emails.length;
  const highPriorityCount = emails.filter(e => e.opportunity && e.opportunity.importanceScore >= 75).length;

  return (
    <div className="flex h-screen w-screen bg-zinc-950 font-sans text-zinc-300 antialiased overflow-hidden select-none" id="applet-viewport">
      
      {/* Sidebar with Navigation and active states */}
      <Sidebar
        currentTab={tab}
        setTab={setTab}
        activeMode={activeMode}
        toggleMode={handleToggleMode}
        isAuthenticated={isAuthenticated}
        onLogin={handleLogin}
        onLogout={handleLogout}
        userEmail={userEmail}
        onSync={handleSync}
        isSyncing={isSyncing}
        stats={{ totalCount, highPriorityCount }}
      />

      {/* Main interactive window */}
      <div className="flex-1 flex flex-col overflow-hidden h-full" id="main-content-canvas">
        {tab === 'home' && (
          <HomeDashboard
            emails={emails}
            stats={stats}
            digest={digest}
            onRefreshDigest={fetchDigest}
            isGeneratingDigest={isGeneratingDigest}
            setTab={setTab}
            setSelectedEmail={setSelectedEmailGlobal}
            onSync={handleSync}
            isSyncing={isSyncing}
          />
        )}

        {tab === 'inbox' && (
          <EmailDashboard
            emails={emails}
            isSyncing={isSyncing}
            onRefresh={handleSync}
            onAnalyzeEmail={handleAnalyzeEmail}
            onUpdateStatus={handleUpdateStatus}
            onSendReply={handleSendReply}
            analyzingIds={analyzingIds}
            initialSelectedEmail={selectedEmailGlobal}
            onClearSelectedEmail={() => setSelectedEmailGlobal(null)}
          />
        )}

        {tab === 'ranking' && (
          <OpportunityRanking
            emails={emails}
            onUpdateStatus={handleUpdateStatus}
            onSendReply={handleSendReply}
            onAnalyzeEmail={handleAnalyzeEmail}
            analyzingIds={analyzingIds}
          />
        )}

        {tab === 'agents' && (
          <AgentPlayground
            emails={emails}
            onAnalyzeEmail={handleAnalyzeEmail}
            analyzingIds={analyzingIds}
          />
        )}

        {tab === 'search' && (
          <SemanticSearch
            onSearchQuery={handleSearchQuery}
          />
        )}

        {tab === 'analytics' && (
          <AnalyticsPanel
            stats={stats}
            digest={digest}
            onRefreshDigest={fetchDigest}
            isGeneratingDigest={isGeneratingDigest}
          />
        )}

        {tab === 'settings' && (
          <SettingsPanel
            preferences={preferences}
            onAddPreference={handleAddPreference}
            onDeletePreference={handleDeletePreference}
            activeMode={activeMode}
            toggleMode={handleToggleMode}
            isAuthenticated={isAuthenticated}
            onLogin={handleLogin}
            onLogout={handleLogout}
            userEmail={userEmail}
          />
        )}
      </div>

    </div>
  );
}
