import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  CheckCircle2,
  FolderOpen,
  KeyRound,
  Save,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { useCustomer } from '../../context/CustomerContext';
import { useShop } from '../../context/ShopContext';
import {
  DEFAULT_SHOP_CONTEXT,
  EMPTY_VAULT_SECRETS,
  desktopCompleteOnboarding,
  desktopGetShopContext,
  desktopGetVaultSecretsForEdit,
  desktopGetVaultSecretsMasked,
  desktopSaveShopContext,
  desktopSaveVaultSecrets,
  isDesktopApp,
  type ShopContextData,
  type VaultSecretsMasked,
  type VaultSecretsPayload,
} from '../../lib/desktop';

export type SettingsTab = 'profile' | 'api' | 'ai';

interface ShopOnboardingModalProps {
  open: boolean;
  onClose: () => void;
  forceShow?: boolean;
  initialTab?: SettingsTab;
}

export function ShopOnboardingModal({
  open,
  onClose,
  forceShow = false,
  initialTab = 'profile',
}: ShopOnboardingModalProps) {
  const { workspace, changeWorkspaceFolder, refreshCustomers } = useCustomer();
  const { branding, updateBranding } = useShop();

  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [shopName, setShopName] = useState(branding.shopName || '');
  const [ownerName, setOwnerName] = useState(branding.ownerName || '');
  const [phone, setPhone] = useState(branding.phone || '');
  const [address, setAddress] = useState(branding.address || '');
  const [bkash, setBkash] = useState(branding.bkashNumber || '');
  const [nagad, setNagad] = useState(branding.nagadNumber || '');
  const [openingHours, setOpeningHours] = useState('9:00 AM - 10:00 PM');
  const [weeklyOffDay, setWeeklyOffDay] = useState('Friday');

  // API Keys (Encrypted Vault) state
  const [secrets, setSecrets] = useState<VaultSecretsPayload>({ ...EMPTY_VAULT_SECRETS });
  const [masked, setMasked] = useState<VaultSecretsMasked | null>(null);

  // AI Auto-Reply state
  const [shopContext, setShopContext] = useState<ShopContextData>(DEFAULT_SHOP_CONTEXT);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setStatusMsg(null);
      setErrorMsg(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    desktopGetShopContext()
      .then((ctx) => {
        if (!alive) return;
        setShopContext(ctx);
        setShopName(ctx.shopName || branding.shopName || '');
        setOwnerName(ctx.ownerName || branding.ownerName || '');
        setPhone(ctx.phone || branding.phone || '');
        setAddress(ctx.address || branding.address || '');
        setBkash(ctx.paymentNumbers.bkash || branding.bkashNumber || '');
        setNagad(ctx.paymentNumbers.nagad || branding.nagadNumber || '');
        setOpeningHours(ctx.openingHours || '9:00 AM - 10:00 PM');
        setWeeklyOffDay(ctx.weeklyOffDay || 'Friday');
      })
      .catch(() => {
        // fallback to existing branding
      });

    if (isDesktopApp()) {
      (async () => {
        try {
          const raw = await desktopGetVaultSecretsForEdit();
          const m = await desktopGetVaultSecretsMasked();
          if (!alive) return;
          setSecrets(raw);
          setMasked(m);
        } catch {
          // Vault may be PIN-locked — user can unlock from Security page
        }
      })();
    }
    return () => {
      alive = false;
    };
  }, [open, branding]);

  if (!open) return null;

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setErrorMsg(null);
    window.setTimeout(() => setStatusMsg(null), 3500);
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]';

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await desktopCompleteOnboarding({
        shopName: shopName.trim(),
        ownerName: ownerName.trim() || 'Owner',
        phone: phone.trim(),
        address: address.trim(),
        bkash: bkash.trim(),
        nagad: nagad.trim(),
        openingHours: openingHours.trim(),
        weeklyOffDay: weeklyOffDay.trim(),
        workspacePath: workspace?.workspacePath,
      });

      await updateBranding({
        ...branding,
        shopName: shopName.trim(),
        ownerName: ownerName.trim() || 'Owner',
        phone: phone.trim(),
        address: address.trim(),
        bkashNumber: bkash.trim(),
        nagadNumber: nagad.trim(),
      });

      await refreshCustomers();
      if (forceShow) {
        flash('Shop profile saved successfully.');
      } else {
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveApiKeys = async () => {
    if (!isDesktopApp()) {
      setErrorMsg('Encrypted API Vault runs inside the Windows Desktop App (.exe).');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await desktopSaveVaultSecrets(secrets);
      const m = await desktopGetVaultSecretsMasked();
      setMasked(m);
      flash('API keys encrypted (AES-256-GCM) and synced to WhatsApp Bridge!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAiSettings = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const saved = await desktopSaveShopContext(shopContext);
      setShopContext(saved);
      flash('AI Auto-Reply settings saved successfully!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shop Profile Setup"
    >
      <div className="cloud-glass-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 text-slate-950 shadow-2xl dark:text-slate-100">
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="cloud-pill-active flex h-10 w-10 items-center justify-center rounded-xl">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {forceShow ? 'Shop Settings, API Keys & AI Reply' : 'Welcome — Set Up Your Shop'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Manage shop identity, encrypted API keys, and automatic AI customer replies.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Close setup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Tabs */}
        <div className="mb-4 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-white/[0.04]">
          {(
            [
              { id: 'profile', label: 'Shop Profile', icon: Store },
              { id: 'api', label: 'API Keys (Encrypted)', icon: KeyRound },
              { id: 'ai', label: 'AI Auto-Reply', icon: Bot },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setStatusMsg(null);
                  setErrorMsg(null);
                }}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'cloud-pill-active'
                    : 'text-slate-700 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {statusMsg ? (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        ) : null}

        {errorMsg ? (
          <div className="mb-3 rounded-xl border border-red-400/40 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900 dark:bg-red-500/15 dark:text-red-200">
            {errorMsg}
          </div>
        ) : null}

        {/* TAB 1: Shop Profile */}
        {tab === 'profile' ? (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs sm:col-span-2">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Shop Name *
                </span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Ibrahim Computer & Studio"
                  className={inputClass}
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Owner Name
                </span>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="MD Ibrahim"
                  className={inputClass}
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Shop Phone Number
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className={inputClass}
                />
              </label>

              <label className="block text-xs sm:col-span-2">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Full Shop Address
                </span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Market name, road, city"
                  className={inputClass}
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  bKash Number
                </span>
                <input
                  type="tel"
                  value={bkash}
                  onChange={(e) => setBkash(e.target.value)}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Nagad Number
                </span>
                <input
                  type="tel"
                  value={nagad}
                  onChange={(e) => setNagad(e.target.value)}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Opening Hours
                </span>
                <input
                  type="text"
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  placeholder="9:00 AM - 10:00 PM"
                  className={inputClass}
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Weekly Off-Day
                </span>
                <input
                  type="text"
                  value={weeklyOffDay}
                  onChange={(e) => setWeeklyOffDay(e.target.value)}
                  placeholder="Friday"
                  className={inputClass}
                />
              </label>
            </div>

            {isDesktopApp() && workspace ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#141422]">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    Shop Data Folder
                  </div>
                  <div className="truncate font-mono text-[11px] text-slate-600 dark:text-slate-400">
                    {workspace.workspacePath}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void changeWorkspaceFolder()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-900 hover:bg-slate-100 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Change
                </button>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
              >
                {forceShow ? 'Close' : 'Skip for now'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="cloud-pill-active rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {saving ? 'Saving...' : forceShow ? 'Save Profile' : 'Save & Start'}
              </button>
            </div>
          </form>
        ) : null}

        {/* TAB 2: API Keys (Encrypted Vault) */}
        {tab === 'api' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Saved with AES-256-GCM encryption inside shop-vault.enc (never plaintext)
              </span>
              <Link
                to="/security"
                onClick={onClose}
                className="font-bold underline"
              >
                Master PIN Lock
              </Link>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                AI Engine API Keys
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Google Gemini API Key {masked?.geminiApiKey.isSet ? `(${masked.geminiApiKey.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.geminiApiKey}
                    onChange={(e) => setSecrets({ ...secrets, geminiApiKey: e.target.value })}
                    placeholder="Paste Gemini API key"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    OpenAI API Key {masked?.openaiApiKey.isSet ? `(${masked.openaiApiKey.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.openaiApiKey}
                    onChange={(e) => setSecrets({ ...secrets, openaiApiKey: e.target.value })}
                    placeholder="Paste OpenAI API key"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Anthropic Claude API Key {masked?.anthropicApiKey.isSet ? `(${masked.anthropicApiKey.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.anthropicApiKey}
                    onChange={(e) => setSecrets({ ...secrets, anthropicApiKey: e.target.value })}
                    placeholder="Paste Anthropic API key"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    OpenRouter API Key {masked?.openrouterApiKey.isSet ? `(${masked.openrouterApiKey.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.openrouterApiKey}
                    onChange={(e) => setSecrets({ ...secrets, openrouterApiKey: e.target.value })}
                    placeholder="Paste OpenRouter API key"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs sm:col-span-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Local Ollama URL
                  </span>
                  <input
                    type="text"
                    value={secrets.ollamaUrl}
                    onChange={(e) => setSecrets({ ...secrets, ollamaUrl: e.target.value })}
                    placeholder="http://127.0.0.1:11434"
                    className={inputClass}
                  />
                </label>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 dark:border-white/10">
              <h3 className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                WhatsApp Cloud API &amp; Webhooks
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Meta Phone Number ID
                  </span>
                  <input
                    type="text"
                    value={secrets.metaPhoneNumberId}
                    onChange={(e) => setSecrets({ ...secrets, metaPhoneNumberId: e.target.value })}
                    placeholder="e.g. 123456789012345"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Meta WABA ID
                  </span>
                  <input
                    type="text"
                    value={secrets.metaWabaId}
                    onChange={(e) => setSecrets({ ...secrets, metaWabaId: e.target.value })}
                    placeholder="Business Account ID"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs sm:col-span-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Meta Permanent Access Token {masked?.metaAccessToken.isSet ? `(${masked.metaAccessToken.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.metaAccessToken}
                    onChange={(e) => setSecrets({ ...secrets, metaAccessToken: e.target.value })}
                    placeholder="Paste Meta Graph API token"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Webhook Verify Token
                  </span>
                  <input
                    type="password"
                    value={secrets.metaWebhookVerifyToken}
                    onChange={(e) => setSecrets({ ...secrets, metaWebhookVerifyToken: e.target.value })}
                    placeholder="Secret verify token"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Outbound Webhook URL
                  </span>
                  <input
                    type="text"
                    value={secrets.webhookUrl}
                    onChange={(e) => setSecrets({ ...secrets, webhookUrl: e.target.value })}
                    placeholder="https://your-server/hook"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Webhook HMAC Secret
                  </span>
                  <input
                    type="password"
                    value={secrets.webhookSecret}
                    onChange={(e) => setSecrets({ ...secrets, webhookSecret: e.target.value })}
                    placeholder="Signing secret"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Custom Gateway URL
                  </span>
                  <input
                    type="text"
                    value={secrets.customGatewayUrl}
                    onChange={(e) => setSecrets({ ...secrets, customGatewayUrl: e.target.value })}
                    placeholder="https://gateway.example/send"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs sm:col-span-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Custom Gateway Token {masked?.customGatewayToken.isSet ? `(${masked.customGatewayToken.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.customGatewayToken}
                    onChange={(e) => setSecrets({ ...secrets, customGatewayToken: e.target.value })}
                    placeholder="Bearer / API token for custom gateway"
                    className={inputClass}
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
              >
                Close
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveApiKeys()}
                className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Encrypting...' : 'Encrypt & Save API Keys'}
              </button>
            </div>
          </div>
        ) : null}

        {/* TAB 3: AI Auto-Reply Settings */}
        {tab === 'ai' ? (
          <div className="space-y-4">
            <label className="block text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                WhatsApp AI Reply Mode
              </span>
              <select
                value={shopContext.replyMode}
                onChange={(e) =>
                  setShopContext({
                    ...shopContext,
                    replyMode: e.target.value as ShopContextData['replyMode'],
                  })
                }
                className={inputClass}
              >
                <option value="auto">AI Auto-Reply (Instant Automatic Replies to Customers)</option>
                <option value="draft">Draft + 3 Smart Suggestions (Review Before Sending)</option>
                <option value="off">OFF (Receive Messages &amp; Show Suggestions Only)</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                AI Engine Provider (Uses API Keys from Encrypted Vault)
              </span>
              <select
                value={shopContext.aiProvider}
                onChange={(e) =>
                  setShopContext({
                    ...shopContext,
                    aiProvider: e.target.value as ShopContextData['aiProvider'],
                  })
                }
                className={inputClass}
              >
                <option value="local">Built-in Local Engine (Free, No Key Required)</option>
                <option value="gemini">Google Gemini (Vault API Key)</option>
                <option value="openai">OpenAI GPT (Vault API Key)</option>
                <option value="anthropic">Anthropic Claude (Vault API Key)</option>
                <option value="openrouter">OpenRouter (Vault API Key)</option>
                <option value="ollama">Local Ollama</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Optional Model Override
              </span>
              <input
                type="text"
                value={shopContext.model}
                onChange={(e) => setShopContext({ ...shopContext, model: e.target.value })}
                placeholder="e.g. gemini-2.0-flash, gpt-4o-mini, claude-3-5-haiku-latest, llama3.2"
                className={inputClass}
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/10 dark:bg-[#141422]">
              <input
                type="checkbox"
                checked={shopContext.autoReplyOnAccept}
                onChange={(e) =>
                  setShopContext({ ...shopContext, autoReplyOnAccept: e.target.checked })
                }
                className="h-4 w-4 accent-indigo-600"
              />
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Automatically notify customer on WhatsApp with Token # when print is ready
              </span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/10 dark:bg-[#141422]">
              <input
                type="checkbox"
                checked={shopContext.requireCustomerConfirm ?? true}
                onChange={(e) =>
                  setShopContext({ ...shopContext, requireCustomerConfirm: e.target.checked })
                }
                className="h-4 w-4 accent-indigo-600"
              />
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Require 2-step confirmation (ask customer to confirm before notifying shopkeeper to print)
              </span>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Custom Shop Rules / Instructions for AI Replies
              </span>
              <textarea
                rows={3}
                value={shopContext.customRules}
                onChange={(e) => setShopContext({ ...shopContext, customRules: e.target.value })}
                placeholder="e.g. Passport photos ready in 5 minutes. We do not offer home delivery."
                className={inputClass}
              />
            </label>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTab('api')}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
              >
                Need to paste an API key? Go to API Keys →
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveAiSettings()}
                  className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save AI Reply Settings'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
