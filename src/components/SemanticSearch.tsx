/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Sparkles, 
  Compass, 
  HelpCircle, 
  Layers, 
  Star,
  CornerDownRight, 
  ArrowRight,
  RefreshCw,
  Database
} from 'lucide-react';
import { RAGQueryResult } from '../types.js';

interface SemanticSearchProps {
  onSearchQuery: (query: string) => Promise<RAGQueryResult[]>;
}

export default function SemanticSearch({ onSearchQuery }: SemanticSearchProps) {
  const [query, setQuery] = useState<string>('');
  const [results, setResults] = useState<RAGQueryResult[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  const SUGGESTED_QUERIES = [
    { text: "Show sponsorship emails", icon: "💎" },
    { text: "Find unpaid invoices", icon: "💵" },
    { text: "Show recruiter emails", icon: "💼" },
    { text: "Find urgent messages", icon: "🚨" }
  ];

  const handleSearch = async (targetQuery: string) => {
    if (!targetQuery.trim()) return;
    setIsSearching(true);
    setQuery(targetQuery);
    try {
      const resp = await onSearchQuery(targetQuery);
      setResults(resp);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearching(false);
    }
  };

  const getPercentageColor = (score: number) => {
    const s = score * 100;
    if (s >= 75) return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    if (s >= 50) return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    return 'text-zinc-500 bg-zinc-900 border-zinc-800';
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#09090b] text-zinc-100 overflow-hidden" id="rag-search-tab">
      
      {/* Header */}
      <div className="p-4 border-b border-[#1f1f23] flex items-center justify-between min-h-[64px] bg-[#0c0c0e]/40" id="search-header">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-indigo-400" />
          <h2 className="text-sm font-bold text-zinc-100 font-display uppercase tracking-wider">Hybrid Semantic RAG Query</h2>
        </div>
        <span className="text-[10px] text-zinc-500 font-mono">Vector Embeddings Model: gemini-embedding-preview</span>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-4xl mx-auto w-full" id="search-body">
        
        {/* Large Search entry */}
        <div className="flex flex-col gap-3" id="search-input-group">
          <div className="relative flex items-center bg-[#0d0d0f] border border-[#1f1f23] rounded-2xl px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.5)] focus-within:border-[#27272a] transition-all">
            <Search className="w-5 h-5 text-zinc-500 mr-3" />
            <input
              type="text"
              className="flex-1 text-sm bg-transparent outline-none text-zinc-200 placeholder-zinc-550 font-sans"
              placeholder="Search semantically over inboxes, e.g. 'Show sponsorship queries over $10K'..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearch(query);
              }}
            />
            <button
              onClick={() => handleSearch(query)}
              disabled={isSearching}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-zinc-100 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-indigo-600/10 glow-btn"
            >
              {isSearching ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{isSearching ? 'Searching' : 'Query RAG'}</span>
            </button>
          </div>

          {/* Quick preset recommendations */}
          <div className="flex flex-wrap gap-2 pt-1" id="preset-queries">
            {SUGGESTED_QUERIES.map((preset, idx) => (
              <button
                key={idx}
                onClick={() => handleSearch(preset.text)}
                className="px-3.5 py-1.5 rounded-xl border border-[#1f1f23] bg-[#0c0c0e]/30 hover:bg-[#151518] text-zinc-450 hover:text-zinc-200 text-xs transition-all flex items-center gap-1.5 cursor-pointer font-sans"
              >
                <span>{preset.icon}</span>
                <span>{preset.text}</span>
              </button>
            ))}
          </div>
            {/* Query Results Section */}
        <div className="space-y-4 pt-2" id="search-results-section">
          {isSearching ? (
            <div className="p-12 text-center flex flex-col items-center justify-center space-y-3">
              <RefreshCw className="w-6 h-6 animate-spin text-indigo-400" />
              <p className="text-xs text-zinc-500 font-mono">Running vector similarity matching on database index...</p>
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-4" id="results-list">
              <p className="text-[9px] font-bold text-zinc-500 font-mono tracking-wider uppercase">QUERY MATCH RESULTS ({results.length})</p>
              
              {results.map((result, idx) => (
                <div key={idx} className="p-5 bg-[#0c0c0e]/40 border border-[#1f1f23] rounded-2xl flex flex-col gap-3 hover:border-[#27272a] transition-all shadow-md" id={`result-card-${idx}`}>
                  
                  {/* Card Header */}
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-indigo-400 font-semibold uppercase">{result.opportunity?.category || 'OTHER'}</span>
                      <h3 className="text-sm font-bold text-zinc-200 mt-1 line-clamp-1">{result.email.subject}</h3>
                      <p className="text-[10px] text-zinc-500 font-mono mt-0.5">From: {result.email.senderName} ({result.email.senderEmail})</p>
                    </div>

                    <span className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${getPercentageColor(result.score)}`}>
                      MATCH: {Math.round(result.score * 100)}%
                    </span>
                  </div>

                  {/* Summary/snippet */}
                  <p className="text-xs text-zinc-400 font-sans leading-relaxed">
                    {result.opportunity?.summary || result.email.snippet}
                  </p>

                  {/* Paragraph matches */}
                  {result.matchedParagraphs && result.matchedParagraphs.length > 0 && (
                    <div className="p-3.5 bg-[#09090b]/80 border border-[#1f1f23] rounded-xl space-y-1.5" id={`result-matched-${idx}`}>
                      <p className="text-[9px] font-bold text-zinc-500 font-mono tracking-wider uppercase flex items-center gap-1">
                        <CornerDownRight className="w-3.5 h-3.5 text-indigo-500" />
                        KNOWLEDGE RETRIEVED SPLIT BLOCKS:
                      </p>
                      {result.matchedParagraphs.map((para, pIdx) => (
                        <p key={pIdx} className="text-xs text-zinc-450 italic font-serif border-l-2 border-[#27272a] pl-2.5 py-0.5 leading-relaxed">
                          "...{para.substring(0, 200)}..."
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Action recommendation bottom row */}
                  {result.opportunity?.actionRecommendation && (
                    <div className="flex items-center gap-2 text-xs font-sans text-emerald-400 bg-emerald-500/5 p-2 rounded-lg border border-emerald-500/10 mt-1">
                      <span className="font-bold font-mono text-[9px] uppercase tracking-wider">RAG Suggestion:</span>
                      <span className="text-zinc-300">{result.opportunity.actionRecommendation}</span>
                    </div>
                  )}

                </div>
              ))}
            </div>
          ) : query ? (
            <div className="p-12 text-center text-zinc-500 border border-dashed border-[#1f1f23] rounded-2xl flex flex-col items-center justify-center">
              <Compass className="w-8 h-8 text-zinc-700 mb-2" />
              <p className="text-sm font-semibold">No relevant match clusters found.</p>
              <p className="text-xs text-zinc-650 mt-1">Try general prompt targets like "sponsorship" or "invoice".</p>
            </div>
          ) : (
            <div className="p-12 text-center text-zinc-500 flex flex-col items-center justify-center space-y-3 bg-[#0a0a0c]/20 border border-[#1f1f23] rounded-2xl">
              <Compass className="w-8 h-8 text-zinc-700 mb-2" />
              <div>
                <h4 className="text-xs font-bold text-[#fafafa] font-display uppercase tracking-wider">Sandbox Ingest Indexed & Queryable</h4>
                <p className="text-[11px] text-zinc-500 mt-1">Both hybrid BM25 and vector embeddings are ready to cluster opportunities dynamically.</p>
              </div>
            </div>
          )}
        </div>      </div>

      </div>

    </div>
  );
}
