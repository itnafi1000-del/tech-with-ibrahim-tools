import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Webhook,
} from 'lucide-react';
import {
  EMPTY_VAULT_SECRETS,
  desktopGetSecurityStatus,
  desktopGetVaultSecretsForEdit,
  desktopGetVaultSecretsMasked,
  desktopLockVault,
  desktopRemoveVaultPin,
  desktopResetVault,
  desktopSaveVaultSecrets,
  desktopSetVaultPin,
  desktopUnlockVault,
  isDesktopApp,
  type SecurityStatus,
  type VaultSecretsMasked,
  type VaultSecretsPayload,
} from '../lib/desktop';

type VaultTab = 'ai' | 'meta' | 'webhook' | 'utility';

export function SecurityPage() {
  const [status, setStatus] = useState<SecurityStatus | null>(null);
  const [masked, setMasked] = useState<VaultSecretsMasked | null>(null);
  const [secrets, setSecrets] = useState<VaultSecretsPayload>({ ...EMPTY_VAULT_SECRETS });
  const [tab, setTab] = useState<VaultTab>('ai');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [currentPin, setCurrentPin] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const s = await desktopGetSecurityStatus();
      setStatus(s);
      if (s.unlocked) {
        const raw = await desktopGetVaultSecretsForEdit();
        const m = await desktopGetVaultSecretsMasked();
        setSecrets(raw);
        setMasked(m);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const flash = (text: string) => {
    setMsg(text);
    setErr(null);
    window.setTimeout(() => setMsg(null), 4000);
  };

  const handleSaveVault = async () => {
    setBusy(true);
    setErr(null);
    try {
      const next = await desktopSaveVaultSecrets(secrets);
      setStatus(next);
      const m = await desktopGetVaultSecretsMasked();
      setMasked(m);
      flash('Secrets encrypted with AES-256-GCM and synced to bridge RAM.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async () => {
    if (!pinInput.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const next = await desktopUnlockVault(pinInput.trim());
      setStatus(next);
      setPinInput('');
      await loadAll();
      flash('Encrypted vault unlocked.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleLock = async () => {
    const next = await desktopLockVault();
    setStatus(next);
    setSecrets({ ...EMPTY_VAULT_SECRETS });
    flash('Vault locked and RAM keys zeroized.');
  };

  const handleSetPin = async () => {
    if (newPin.trim().length < 4) {
      setErr('Master PIN must be at least 4 characters.');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const next = await desktopSetVaultPin(
        newPin.trim(),
        status?.pinProtected ? currentPin.trim() : undefined,
      );
      setStatus(next);
      setNewPin('');
      setCurrentPin('');
      flash('Master PIN enabled — vault re-encrypted with Argon2id + AES-256-GCM.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRemovePin = async () => {
    if (!currentPin.trim()) {
      setErr('Enter your current Master PIN first.');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const next = await desktopRemoveVaultPin(currentPin.trim());
      setStatus(next);
      setCurrentPin('');
      flash('Master PIN removed. Secrets remain AES-256-GCM device-encrypted.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleResetVault = async () => {
    if (
      !window.confirm(
        'Reset the encrypted vault? A backup of the old file (shop-vault.enc.bak) will be kept and a fresh unlocked vault will be created so you can save new API keys.',
      )
    ) {
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const next = await desktopResetVault();
      setStatus(next);
      setSecrets({ ...EMPTY_VAULT_SECRETS });
      setPinInput('');
      setCurrentPin('');
      await loadAll();
      flash('Vault reset cleanly. You can now paste and save your API keys.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]';

  return (
    <div className="space-y-6">
      <div className="cloud-glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="cloud-pill-active flex h-10 w-10 items-center justify-center rounded-xl">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-950 dark:text-white">
                Security &amp; E2E Encrypted Vault
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                AES-256-GCM encryption + Argon2id key derivation + anti-attack bridge hardening
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <Shield className="h-3.5 w-3.5" />
            {status?.cipher ?? 'AES-256-GCM'} · {status?.kdf ?? 'Argon2id'}
          </span>
          {status?.pinProtected && status.unlocked ? (
            <button
              type="button"
              onClick={() => void handleLock()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <Lock className="h-3.5 w-3.5" />
              Lock Vault
            </button>
          ) : null}
        </div>
      </div>

      {!isDesktopApp() ? (
        <div className="cloud-glass-card rounded-2xl border-amber-500/40 p-4 text-xs text-amber-800 dark:text-amber-200">
          <strong>Desktop Feature:</strong> Hardware-backed local AES-256-GCM vault file encryption (`shop-vault.enc`) and `.twienc` customer file encryption run inside the Windows Desktop App (.exe).
        </div>
      ) : null}

      {msg ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {msg}
        </div>
      ) : null}

      {err ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/40 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-900 dark:bg-red-500/15 dark:text-red-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{err}</span>
          </div>
          {isDesktopApp() && /decrypt|corrupt|pin|vault/i.test(err) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResetVault()}
              className="rounded-lg border border-red-400/60 bg-white px-3 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:bg-red-500/20 dark:text-red-100 dark:hover:bg-red-500/30"
            >
              Reset Vault
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Security Posture Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Secrets Vault',
            value: status?.vaultExists ? 'Encrypted' : 'Ready',
            sub: `${status?.configuredProviders.length ?? 0} API provider(s) active`,
          },
          {
            label: 'Encrypted Customer Files',
            value: String(status?.encryptedFilesCount ?? 0),
            sub: 'Protected as .twienc (AES-256-GCM)',
          },
          {
            label: 'Bridge Auth & CORS',
            value: 'Hardened',
            sub: 'Timing-safe token + loopback-only Host',
          },
          {
            label: 'Webhooks & Rate Limit',
            value: 'Active',
            sub: 'HMAC-SHA256 signing + 2 MB body cap',
          },
        ].map((card) => (
          <div key={card.label} className="cloud-glass-card rounded-2xl p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              {card.label}
            </p>
            <p className="mt-1.5 text-xl font-extrabold text-slate-950 dark:text-white">
              {card.value}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Master PIN Unlock Card when locked */}
      {status?.pinProtected && !status.unlocked ? (
        <div className="cloud-glass-card mx-auto max-w-md rounded-2xl p-6 text-center">
          <div className="cloud-pill-active mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-950 dark:text-white">
            Vault Is Locked
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Enter your Master PIN to view or update encrypted API keys and `.twienc` customer files.
          </p>
          <div className="mt-4 flex gap-2">
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter Master PIN..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleUnlock();
              }}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:border-white/15 dark:bg-[#141422] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-[#1b1b2e]"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleUnlock()}
              className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Unlock className="h-4 w-4" />
              Unlock
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleResetVault()}
            className="mt-4 text-[11px] font-semibold text-slate-500 underline hover:text-red-500 dark:text-slate-400 dark:hover:text-red-300"
          >
            Forgot PIN or unreadable vault? Reset Vault (keeps backup)
          </button>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Encrypted API Vault */}
          <div className="cloud-glass-card rounded-2xl p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-white/[0.08]">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
                <KeyRound className="h-4 w-4 text-indigo-500" />
                Encrypted API Keys &amp; Integrations
              </h2>
              <button
                type="button"
                disabled={busy || !isDesktopApp()}
                onClick={() => void handleSaveVault()}
                className="cloud-pill-active inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                Encrypt &amp; Save
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {(
                [
                  ['ai', 'AI Providers'],
                  ['meta', 'Meta WhatsApp Cloud API'],
                  ['webhook', 'Webhooks & Custom Gateway'],
                  ['utility', 'Courier & Extras'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    tab === id
                      ? 'cloud-pill-active'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'ai' ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
                    value={secrets.ollamaUrl}
                    onChange={(e) => setSecrets({ ...secrets, ollamaUrl: e.target.value })}
                    placeholder="http://127.0.0.1:11434"
                    className={inputClass}
                  />
                </label>
              </div>
            ) : null}

            {tab === 'meta' ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Phone Number ID
                  </span>
                  <input
                    value={secrets.metaPhoneNumberId}
                    onChange={(e) => setSecrets({ ...secrets, metaPhoneNumberId: e.target.value })}
                    placeholder="e.g. 123456789012345"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    WABA (Business Account) ID
                  </span>
                  <input
                    value={secrets.metaWabaId}
                    onChange={(e) => setSecrets({ ...secrets, metaWabaId: e.target.value })}
                    placeholder="e.g. 987654321098765"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs sm:col-span-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Permanent Access Token {masked?.metaAccessToken.isSet ? `(${masked.metaAccessToken.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.metaAccessToken}
                    onChange={(e) => setSecrets({ ...secrets, metaAccessToken: e.target.value })}
                    placeholder="Paste Meta Graph API permanent access token"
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
                    placeholder="Secret verify string"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Graph API Version
                  </span>
                  <input
                    value={secrets.metaApiVersion}
                    onChange={(e) => setSecrets({ ...secrets, metaApiVersion: e.target.value })}
                    placeholder="v21.0"
                    className={inputClass}
                  />
                </label>
              </div>
            ) : null}

            {tab === 'webhook' ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block text-xs sm:col-span-2">
                  <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                    <Webhook className="h-3.5 w-3.5" />
                    Outbound Webhook URL (receives new_message &amp; new_print_job)
                  </span>
                  <input
                    value={secrets.webhookUrl}
                    onChange={(e) => setSecrets({ ...secrets, webhookUrl: e.target.value })}
                    placeholder="https://your-server.example.com/whatsapp-hook"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs sm:col-span-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    HMAC-SHA256 Signing Secret {masked?.webhookSecret.isSet ? `(${masked.webhookSecret.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.webhookSecret}
                    onChange={(e) => setSecrets({ ...secrets, webhookSecret: e.target.value })}
                    placeholder="Shared secret used for X-TWI-Signature"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs sm:col-span-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Custom WhatsApp REST Gateway URL
                  </span>
                  <input
                    value={secrets.customGatewayUrl}
                    onChange={(e) => setSecrets({ ...secrets, customGatewayUrl: e.target.value })}
                    placeholder="https://api.your-provider.com/send-message"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Auth Header Name
                  </span>
                  <input
                    value={secrets.customGatewayAuthHeader}
                    onChange={(e) => setSecrets({ ...secrets, customGatewayAuthHeader: e.target.value })}
                    placeholder="Authorization"
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Gateway Token {masked?.customGatewayToken.isSet ? `(${masked.customGatewayToken.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.customGatewayToken}
                    onChange={(e) => setSecrets({ ...secrets, customGatewayToken: e.target.value })}
                    placeholder="Paste bearer/API token"
                    className={inputClass}
                  />
                </label>
              </div>
            ) : null}

            {tab === 'utility' ? (
              <div className="mt-4">
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Courier Fraud API Key {masked?.courierApiKey.isSet ? `(${masked.courierApiKey.hint})` : ''}
                  </span>
                  <input
                    type="password"
                    value={secrets.courierApiKey}
                    onChange={(e) => setSecrets({ ...secrets, courierApiKey: e.target.value })}
                    placeholder="Optional courier API token"
                    className={inputClass}
                  />
                </label>
              </div>
            ) : null}
          </div>

          {/* Master PIN Control */}
          <div className="cloud-glass-card rounded-2xl p-5 lg:col-span-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
              <Lock className="h-4 w-4 text-indigo-500" />
              Master PIN Protection
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {status?.pinProtected
                ? 'Master PIN is ON. Vault keys and .twienc files require your PIN on each session, with automatic brute-force cooldown after 5 wrong tries.'
                : 'Currently encrypted with a device-bound key automatically. Add a Master PIN for extra shop PC lock protection.'}
            </p>

            <div className="mt-4 space-y-2.5">
              {status?.pinProtected ? (
                <label className="block text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Current PIN
                  </span>
                  <input
                    type="password"
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value)}
                    placeholder="Current Master PIN"
                    className={inputClass}
                  />
                </label>
              ) : null}
              <label className="block text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {status?.pinProtected ? 'New Master PIN' : 'Set Master PIN (min 4 chars)'}
                </span>
                <input
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Enter new PIN"
                  className={inputClass}
                />
              </label>
              <button
                type="button"
                disabled={busy || !isDesktopApp() || newPin.trim().length < 4}
                onClick={() => void handleSetPin()}
                className="cloud-pill-active w-full rounded-xl py-2 text-xs font-semibold disabled:opacity-45"
              >
                {status?.pinProtected ? 'Update Master PIN' : 'Enable Master PIN'}
              </button>
              {status?.pinProtected ? (
                <button
                  type="button"
                  disabled={busy || !currentPin.trim()}
                  onClick={() => void handleRemovePin()}
                  className="w-full rounded-xl border border-red-400/40 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  Remove PIN (Keep Device Encryption)
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
