import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { useNetwork } from '../context/NetworkContext';
import { useShop } from '../context/ShopContext';
import { TOOL_BY_ID } from '../data/tools';
import { findToolsOffline } from '../lib/assistant';
import type { AssistantRecommendation, AssistantResponse } from '../types/api';
import { ConnectivityBadge } from './ConnectivityBadge';
import { ToolIcon } from './ToolIcon';

interface AssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  currentToolId?: string;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'online-api' | 'offline-fallback';
  recommendations?: AssistantRecommendation[];
}

const SUGGESTED_PROMPTS = [
  'Print 4R passport photos with suit',
  'Compress photo to 100KB for BD govt job',
  'Convert Banglish to Bangla offline',
  'Put NID front and back on one A4 PDF',
  'Check courier parcel fraud history',
];

export function AssistantDrawer({
  open,
  onClose,
  currentToolId,
}: AssistantDrawerProps) {
  const { isOnline } = useNetwork();
  const { shopModeEnabled } = useShop();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>(() => {
    const initial = findToolsOffline({ query: '', shopMode: false });
    return [
      {
        id: 'welcome',
        role: 'assistant',
        text: initial.reply,
        source: 'offline-fallback',
        recommendations: initial.recommendations,
      },
    ];
  });

  if (!open) return null;

  const submitQuery = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setTurns((prev) => [...prev, userTurn]);
    setInput('');
    setLoading(true);

    let responseData: AssistantResponse | null = null;
    let source: 'online-api' | 'offline-fallback' = 'offline-fallback';

    if (isOnline) {
      try {
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: trimmed,
            currentToolId,
            shopMode: shopModeEnabled,
          }),
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const json = (await res.json()) as AssistantResponse;
          if (json && json.ok) {
            responseData = json;
            source = 'online-api';
          }
        }
      } catch {
        // Fallback smoothly to offline engine
      }
    }

    if (!responseData) {
      responseData = findToolsOffline({
        query: trimmed,
        currentToolId,
        shopMode: shopModeEnabled,
      });
      source = 'offline-fallback';
    }

    const assistantTurn: ChatTurn = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: responseData.reply,
      source,
      recommendations: responseData.recommendations,
    };
    setTurns((prev) => [...prev, assistantTurn]);
    setLoading(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuery(input);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Smart Tool Assistant"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Smart Tool Assistant
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isOnline
                  ? 'Connected to Worker Assistant (offline fallback ready)'
                  : 'Running 100% offline rule-based tool finder'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Close assistant"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => void submitQuery(prompt)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500"
            >
              <Sparkles className="h-3 w-3 text-indigo-500" aria-hidden="true" />
              <span>{prompt}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex flex-col ${
                turn.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm ${
                  turn.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-100'
                }`}
              >
                <p>{turn.text}</p>
                {turn.source ? (
                  <p className="mt-1 text-[10px] opacity-65">
                    {turn.source === 'online-api'
                      ? 'Worker API match'
                      : 'Offline rule-based match'}
                  </p>
                ) : null}
              </div>

              {turn.recommendations && turn.recommendations.length > 0 ? (
                <div className="mt-2 w-full space-y-1.5">
                  {turn.recommendations.map((rec) => {
                    const meta = TOOL_BY_ID[rec.id];
                    return (
                      <Link
                        key={rec.id}
                        to={`/tools/${rec.slug}`}
                        onClick={onClose}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 transition hover:border-indigo-400 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                            <ToolIcon
                              name={meta?.icon ?? 'Wrench'}
                              className="h-4 w-4"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {rec.title}
                            </div>
                            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {rec.reason}
                            </div>
                          </div>
                        </div>
                        <ConnectivityBadge
                          mode={rec.executionMode}
                          requiresWasmPack={meta?.requiresWasmPack}
                          compact
                        />
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ))}
          {loading ? (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Finding matching tools...
            </div>
          ) : null}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-slate-800"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask what you need to build, convert, or print..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:opacity-50"
            aria-label="Send query"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
