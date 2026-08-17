import React, { useState, useEffect, useCallback } from 'react';
import { X, Search, Link2, Download, ShieldCheck, AlertCircle, CheckCircle2, Copy, Check, User } from 'lucide-react';
import { api } from '../services/api';

interface ShortUrlResolverModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialToken?: string;
}

export const ShortUrlResolverModal: React.FC<ShortUrlResolverModalProps> = ({
  isOpen,
  onClose,
  initialToken,
}) => {
  const [tokenInput, setTokenInput] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<{
    token: string;
    dataUrl: string;
    fileName: string;
    tab: string;
    roll: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const resolveToken = useCallback(async (token: string) => {
    const cleanToken = token.trim().toUpperCase();
    if (!cleanToken) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await api.resolvePhotoToken(cleanToken);
      if (res.success && res.data) {
        setResult(res.data);
      } else {
        setError(res.message || `No photo found matching token "${cleanToken}".`);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to resolve photo token.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      if (initialToken && initialToken.trim()) {
        const tokenUpper = initialToken.trim().toUpperCase();
        setTokenInput(tokenUpper);
        resolveToken(tokenUpper);
      } else {
        setTokenInput('');
        setResult(null);
        setError(null);
      }
    }
  }, [isOpen, initialToken, resolveToken]);

  if (!isOpen) return null;

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    resolveToken(tokenInput);
  };

  const handleCopyLink = () => {
    if (!result) return;
    const url = api.getPhotoShortUrl(result.token);
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!result?.dataUrl) return;
    const a = document.createElement('a');
    a.href = result.dataUrl;
    a.download = `${result.tab}_Roll${result.roll}_Photo_${result.token}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in">
      <div 
        id="short-url-resolver-modal"
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-white flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold">Photo Token Resolver</h3>
              <p className="text-xs text-slate-400">Lookup photo from Google Sheet compact token</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleResolve} className="space-y-3 mb-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
              Enter Short Photo Token (e.g. P8K3X92A)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                placeholder="P8K3X92A"
                className="flex-1 bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-mono tracking-wider focus:ring-2 focus:ring-blue-500 outline-none uppercase placeholder:normal-case"
              />
              <button
                type="submit"
                disabled={loading || !tokenInput.trim()}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center gap-1 shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{loading ? 'Resolving...' : 'Resolve'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Error */}
        {error && (
          <div className="p-3 bg-rose-950/60 border border-rose-800/60 rounded-xl text-xs text-rose-300 flex items-center gap-2 mb-4">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Result view */}
        {result && (
          <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Class & Roll:</span>
              <span className="font-bold text-blue-300">{result.tab} - Roll {result.roll}</span>
            </div>

            <div className="rounded-xl overflow-hidden bg-black/60 border border-slate-800 flex items-center justify-center max-h-56">
              {result.dataUrl ? (
                <img
                  src={result.dataUrl}
                  alt={`Student photo ${result.token}`}
                  className="max-h-56 w-auto object-contain rounded-lg"
                />
              ) : (
                <div className="p-8 text-center text-slate-500">
                  <User className="w-12 h-12 mx-auto mb-2 opacity-40" />
                  <p className="text-xs">No image preview</p>
                </div>
              )}
            </div>

            <div className="text-xs text-slate-400 font-mono truncate">
              Token: <strong className="text-blue-300">{result.token}</strong>
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 hover:underline"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Link Copied!' : 'Copy Short URL'}</span>
              </button>

              {result.dataUrl && (
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1 text-xs px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg border border-slate-700"
                >
                  <Download className="w-3 h-3" />
                  <span>Download</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="mt-auto pt-4 border-t border-slate-800 text-center">
          <p className="text-[11px] text-slate-500">
            Google Sheets stores only this 8-char token instead of huge Drive URLs.
          </p>
        </div>
      </div>
    </div>
  );
};
