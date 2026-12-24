import { useCallback, useState } from 'react';
import { Binary, Check, Copy, Trash2 } from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { usePrivacyWipe } from '../../lib/storage';
import { formatBytes } from './image-utils';

export default function ImgToBase64() {
  const [dataUri, setDataUri] = useState<string>('');
  const [meta, setMeta] = useState<{ name: string; type: string; bytes: number } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleReset = useCallback(() => {
    setDataUri('');
    setMeta(null);
  }, []);

  usePrivacyWipe(handleReset);

  const handleFiles = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDataUri(reader.result);
        setMeta({
          name: file.name,
          type: file.type || 'application/octet-stream',
          bytes: file.size,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const rawBase64 = dataUri.includes(',') ? dataUri.split(',')[1] : '';
  const htmlSnippet = dataUri ? `<img src="${dataUri}" alt="${meta?.name || 'image'}" />` : '';
  const cssSnippet = dataUri ? `background-image: url("${dataUri}");` : '';

  const copyValue = async (key: string, val: string) => {
    if (!val) return;
    await navigator.clipboard.writeText(val);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const blocks = [
    { key: 'uri', title: 'Full Data URI', value: dataUri },
    { key: 'raw', title: 'Raw Base64 String', value: rawBase64 },
    { key: 'html', title: 'HTML <img> Tag', value: htmlSnippet },
    { key: 'css', title: 'CSS background-image', value: cssSnippet },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Binary className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>Image Input</span>
            </h2>
            {dataUri ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            ) : null}
          </div>

          <UniversalUploader
            accept="image/*"
            multiple={false}
            label="Upload Any Image"
            hint="PNG, JPG, WebP, SVG, GIF supported"
            onFiles={handleFiles}
          />

          {meta && dataUri ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
              <img
                src={dataUri}
                alt="Base64 preview"
                className="max-h-44 w-full rounded object-contain"
              />
              <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
                <p>
                  File: <strong>{meta.name}</strong>
                </p>
                <p>MIME: {meta.type}</p>
                <p>
                  Binary Size: {formatBytes(meta.bytes)} → Base64 Length:{' '}
                  {rawBase64.length.toLocaleString()} chars
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 lg:col-span-8">
        {blocks.map((b) => (
          <div
            key={b.key}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-2"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                {b.title}
              </h3>
              <button
                type="button"
                disabled={!b.value}
                onClick={() => copyValue(b.key, b.value)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
              >
                {copiedKey === b.key ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedKey === b.key ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <textarea
              readOnly
              rows={3}
              value={b.value}
              placeholder="Upload an image to generate encoded snippet..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
