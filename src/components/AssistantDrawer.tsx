import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Check,
  Copy,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import { useNetwork } from '../context/NetworkContext';
import { useShop } from '../context/ShopContext';
import { TOOL_BY_ID } from '../data/tools';
import { findToolsOffline, runAdvancedShopCopilot } from '../lib/assistant';
import {
  desktopAiCopilotChat,
  desktopGetShopContext,
  isDesktopApp,
  waSendMessage,
  type CustomerIndexEntry,
  type ShopContextData,
} from '../lib/desktop';
import { getShopValue, setShopValue } from '../lib/storage';
import type { AssistantRecommendation, AssistantResponse } from '../types/api';
import { ConnectivityBadge } from './ConnectivityBadge';
import { ToolIcon } from './ToolIcon';

interface AssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  currentToolId?: string;
}

type CopilotProvider = 'local' | 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'ollama';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: string;
  recommendations?: AssistantRecommendation[];
  matchedCustomers?: CustomerIndexEntry[];
  actionLinks?: Array<{ label: string; to: string }>;
  draftMessage?: string;
}

const HISTORY_KEY = 'twi:shop:copilot-history';

const QUICK_COMMANDS = [
  { label: '/price 10 bw pages 2 copies', prompt: '/price 10 bw pages 2 copies' },
  { label: '/find customer', prompt: '/find' },
  { label: '/draft order ready', prompt: '/draft order ready' },
  { label: '/workflow govt job', prompt: '/workflow govt job' },
  { label: '/security', prompt: '/security' },
];

export function AssistantDrawer({
  open,
  onClose,
  currentToolId,
}: AssistantDrawerProps) {
  const { isOnline } = useNetwork();
  const { shopModeEnabled } = useShop();
  const { customers, activeCustomer, selectCustomer } = useCustomer();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState<CopilotProvider>('local');
  const [shopContext, setShopContext] = useState<ShopContextData | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>(() => {
    const initial = findToolsOffline({ query: '', shopMode: false });
    return [
      {
        id: 'welcome',
        role: 'assistant',
        text: initial.reply,
        source: 'Shop Copilot (Offline Ready)',
        recommendations: initial.recommendations,
      },
    ];
  });

  useEffect(() => {
    if (!open) return;
    desktopGetShopContext()
      .then((ctx) => setShopContext(ctx))
      .catch(() => setShopContext(null));

    getShopValue<ChatTurn[] | null>(HISTORY_KEY, null)
      .then((saved) => {
        if (saved && saved.length > 0) {
          setTurns(saved.slice(-30));
        }
      })
      .catch(() => {
        // ignore storage errors
      });
  }, [open]);

  if (!open) return null;

  const persistTurns = (next: ChatTurn[]) => {
    setTurns(next);
    void setShopValue(HISTORY_KEY, next.slice(-30));
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {
      // ignore clipboard errors
    });
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleClear = () => {
    const initial = findToolsOffline({ query: '', shopMode: shopModeEnabled });
    const reset: ChatTurn[] = [
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        text: initial.reply,
        source: 'Shop Copilot',
        recommendations: initial.recommendations,
      },
    ];
    persistTurns(reset);
  };

  const submitQuery = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const withUser = [...turns, userTurn];
    persistTurns(withUser);
    setInput('');
    setLoading(true);

    // Local command / slash-command check first (fast, offline, actionable!)
    const isSlash = trimmed.startsWith('/');
    if (isSlash) {
      const res = runAdvancedShopCopilot({
        query: trimmed,
        currentToolId,
        shopMode: shopModeEnabled,
        shopContext,
        customers,
        activeCustomer,
      });
      if (res.command === 'clear') {
        handleClear();
        setLoading(false);
        return;
      }
      const nextTurn: ChatTurn = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        source: `Shop Copilot (/${res.command})`,
        recommendations: res.recommendations,
        matchedCustomers: res.matchedCustomers,
        actionLinks: res.actionLinks,
        draftMessage: res.draftMessage,
      };
      persistTurns([...withUser, nextTurn]);
      setLoading(false);
      return;
    }

    // Cloud / Local Ollama LLM proxy via Rust Encrypted Vault when chosen on Desktop
    let cloudErrorNote = '';
    if (provider !== 'local' && isDesktopApp()) {
      try {
        const servicesSummary = (shopContext?.services ?? [])
          .filter((s) => s.enabled)
          .map((s) => `${s.name}: ${s.price}`)
          .join('; ');
        const systemPrompt = [
          `You are the advanced Shop Copilot inside "Tech With Ibrahim Tools".`,
          `Shop: ${shopContext?.shopName ?? 'Shop'}, Phone: ${shopContext?.phone ?? 'N/A'}, Hours: ${shopContext?.openingHours ?? 'N/A'}.`,
          `Services: ${servicesSummary || 'Print & studio services'}.`,
          `Active customer: ${activeCustomer ? `${activeCustomer.name} (${activeCustomer.phone})` : 'Walk-In'}.`,
          `Answer clearly and concisely with practical steps or draft replies.`,
        ].join('\n');

        const history = withUser.slice(-8).map((t) => ({
          role: t.role,
          content: t.text,
        }));
        const ai = await desktopAiCopilotChat({
          provider,
          systemPrompt,
          messages: history,
        });
        const localRecs = findToolsOffline({
          query: trimmed,
          currentToolId,
          shopMode: shopModeEnabled,
        }).recommendations.slice(0, 3);
        const assistantTurn: ChatTurn = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: ai.reply,
          source: `${ai.provider.toUpperCase()} (${ai.model}) via AES-256 Vault`,
          recommendations: localRecs,
        };
        persistTurns([...withUser, assistantTurn]);
        setLoading(false);
        return;
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        cloudErrorNote = `\n\n(Cloud AI note: ${detail.slice(0, 180)} — fell back to Offline Shop Copilot.)`;
      }
    }

    // Online Cloudflare Worker assistant endpoint fallback when online & local mode
    let workerRes: AssistantResponse | null = null;
    if (isOnline && provider === 'local' && !isDesktopApp()) {
      try {
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: trimmed,
            currentToolId,
            shopMode: shopModeEnabled,
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const json = (await res.json()) as AssistantResponse;
          if (json && json.ok) {
            workerRes = json;
          }
        }
      } catch {
        // Smooth offline fallback
      }
    }

    if (workerRes) {
      persistTurns([
        ...withUser,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: workerRes.reply,
          source: 'Worker API match',
          recommendations: workerRes.recommendations,
        },
      ]);
      setLoading(false);
      return;
    }

    const copilot = runAdvancedShopCopilot({
      query: trimmed,
      currentToolId,
      shopMode: shopModeEnabled,
      shopContext,
      customers,
      activeCustomer,
    });
    persistTurns([
      ...withUser,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: `${copilot.reply}${cloudErrorNote}`,
        source: cloudErrorNote ? 'Offline Copilot (Cloud Fallback)' : 'Offline Shop Copilot',
        recommendations: copilot.recommendations,
        matchedCustomers: copilot.matchedCustomers,
        actionLinks: copilot.actionLinks,
        draftMessage: copilot.draftMessage,
      },
    ]);
    setLoading(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuery(input);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Smart Tool Assistant"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cloud-sidebar-glow flex h-full w-full max-w-md flex-col border-l border-slate-200 shadow-2xl dark:border-white/10">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="cloud-pill-active flex h-9 w-9 items-center justify-center rounded-xl">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                Shop AI Copilot
              </h2>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Quotes · Customer Lookup · Drafts · Tool Workflows
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleClear}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-white/10"
              title="Clear chat history"
              aria-label="Clear chat history"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-white/10"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Provider Selector */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-2 text-[11px] dark:border-white/[0.06]">
          <span className="font-semibold text-slate-600 dark:text-slate-300">Engine:</span>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as CopilotProvider)}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
            aria-label="Select AI Copilot provider"
          >
            <option value="local">Auto Local (Offline &amp; Commands)</option>
            <option value="gemini">Gemini (AES-256 Vault)</option>
            <option value="openai">OpenAI (AES-256 Vault)</option>
            <option value="anthropic">Claude (AES-256 Vault)</option>
            <option value="openrouter">OpenRouter (AES-256 Vault)</option>
            <option value="ollama">Local Ollama</option>
          </select>
        </div>

        {/* Quick Command Chips */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 px-4 py-2.5 dark:border-white/[0.06]">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd.label}
              type="button"
              onClick={() => void submitQuery(cmd.prompt)}
              className="inline-flex items-center gap-1 rounded-full border border-indigo-400/35 bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25"
            >
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              <span>{cmd.label}</span>
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex flex-col ${
                turn.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  turn.role === 'user'
                    ? 'cloud-pill-active'
                    : 'cloud-glass-card text-slate-800 dark:text-slate-100'
                }`}
              >
                <p className="whitespace-pre-line">{turn.text}</p>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[9px] opacity-70">
                  <span>{turn.source ?? ''}</span>
                  {turn.role === 'assistant' ? (
                    <button
                      type="button"
                      onClick={() => handleCopy(turn.id, turn.draftMessage ?? turn.text)}
                      className="inline-flex items-center gap-0.5 hover:opacity-100"
                    >
                      {copiedId === turn.id ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
                      {copiedId === turn.id ? 'Copied' : 'Copy'}
                    </button>
                  ) : null}
                </div>
              </div>

              {turn.draftMessage && activeCustomer?.phone && isDesktopApp() ? (
                <button
                  type="button"
                  onClick={() => {
                    void waSendMessage(
                      activeCustomer.phone,
                      turn.draftMessage!,
                      activeCustomer.name,
                    );
                  }}
                  className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                >
                  <Send className="h-2.5 w-2.5" />
                  Send Draft to {activeCustomer.name} on WhatsApp
                </button>
              ) : null}

              {turn.matchedCustomers && turn.matchedCustomers.length > 0 ? (
                <div className="mt-2 w-full space-y-1.5">
                  {turn.matchedCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectCustomer(c)}
                      className="cloud-glass-card flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:border-indigo-400"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {c.phone || 'No phone'} · {c.fileCount} files
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-500">
                        <UserCheck className="h-3 w-3" /> Set Active
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}

              {turn.actionLinks && turn.actionLinks.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {turn.actionLinks.map((lnk) => (
                    <Link
                      key={lnk.to}
                      to={lnk.to}
                      onClick={onClose}
                      className="rounded-lg bg-indigo-500/15 px-2.5 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-500/25 dark:text-indigo-200"
                    >
                      {lnk.label}
                    </Link>
                  ))}
                </div>
              ) : null}

              {turn.recommendations && turn.recommendations.length > 0 ? (
                <div className="mt-2 w-full space-y-1.5">
                  {turn.recommendations.map((rec) => {
                    const meta = TOOL_BY_ID[rec.id];
                    return (
                      <Link
                        key={rec.id}
                        to={`/tools/${rec.slug}`}
                        onClick={onClose}
                        className="cloud-glass-card flex items-center justify-between gap-2 rounded-xl p-2.5 transition hover:border-indigo-400/70"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                            <ToolIcon name={meta?.icon ?? 'Wrench'} className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {rec.title}
                            </div>
                            <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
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
              Thinking...
            </div>
          ) : null}
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-white/[0.08]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask what you need to build, convert, or print..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="cloud-pill-active inline-flex h-9 w-9 items-center justify-center rounded-xl disabled:opacity-50"
            aria-label="Send query"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
