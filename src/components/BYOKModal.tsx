import React, { useState } from 'react';
import { KeyRound, ShieldCheck, Trash2, Check, X, Eye, EyeOff, Server } from 'lucide-react';
import type { BYOKConfig } from '../types/agentWeb';
import { BYOKManager } from '../inference/byokManager';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  config: BYOKConfig;
  onSave: (config: BYOKConfig) => void;
}

const PRESETS = [
  { name: 'OpenAI Direct', url: 'https://api.openai.com/v1', model: 'gpt-4o' },
  { name: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-3.5-sonnet' },
  { name: 'Groq Cloud', url: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { name: 'Local Ollama', url: 'http://localhost:11434/v1', model: 'llama3.2' },
  { name: 'Local LM Studio', url: 'http://localhost:1234/v1', model: 'local-model' },
];

export const BYOKModal: React.FC<Props> = ({ isOpen, onClose, config, onSave }) => {
  const [routerUrl, setRouterUrl] = useState(config.routerUrl);
  const [model, setModel] = useState(config.model);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [showKey, setShowKey] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSave = () => {
    const updated: BYOKConfig = {
      routerUrl: routerUrl.trim(),
      model: model.trim(),
      apiKey: apiKey.trim(),
    };
    BYOKManager.saveConfig(updated);
    onSave(updated);
    setStatusMsg('BYOK Profile saved successfully to origin localStorage!');
    setTimeout(() => {
      setStatusMsg(null);
      onClose();
    }, 1200);
  };

  const handleWipe = () => {
    if (window.confirm('Are you sure you want to completely wipe the stored API key and BYOK profile from this browser origin?')) {
      BYOKManager.wipeConfig();
      const emptyConfig: BYOKConfig = {
        routerUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o',
        apiKey: '',
      };
      setApiKey('');
      setRouterUrl(emptyConfig.routerUrl);
      setModel(emptyConfig.model);
      onSave(emptyConfig);
      setStatusMsg('Key completely wiped from origin storage.');
      setTimeout(() => setStatusMsg(null), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-xl w-full shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg border border-indigo-500/20">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Bring Your Own Key (BYOK) Inference</h3>
              <p className="text-xs text-slate-400">Strict origin-scoped trust isolation & zero secret leakage</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Presets */}
          <div>
            <label className="text-xs font-mono text-slate-400 block mb-2">Quick Presets:</label>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setRouterUrl(p.url);
                    setModel(p.model);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300 border border-slate-700 transition-colors cursor-pointer"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {/* Router Base URL */}
          <div className="space-y-1.5">
            <label className="text-xs font-mono text-slate-300 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-indigo-400" />
              OpenAI-Compatible Router Base URL:
            </label>
            <input
              type="text"
              value={routerUrl}
              onChange={(e) => setRouterUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          {/* Model Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-mono text-slate-300 block">Model Name:</label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="gpt-4o"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          {/* API Key */}
          <div className="space-y-1.5">
            <label className="text-xs font-mono text-slate-300 block">API Key (Strictly isolated in client origin):</label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-3.5 pr-10 py-2 text-xs font-mono text-white focus:outline-none focus:border-indigo-500 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Security Guarantee Box */}
          <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-lg p-3 text-xs text-emerald-300 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              Strict Security Isolation Guarantee:
            </div>
            <p className="text-[11px] text-emerald-200/90 leading-relaxed">
              Your API key is stored exclusively in this origin&apos;s <code className="text-emerald-400 font-mono">localStorage</code>. It is attached strictly as an <code className="text-emerald-400 font-mono">Authorization: Bearer</code> header sent to your specified router. It is <strong>never</strong> transmitted to peer sites, logs, traces, manifests, or sly_data. Loaded peer agents inherit this caller runtime and have zero visibility into your credentials.
            </p>
          </div>

          {statusMsg && (
            <div className="p-2.5 bg-emerald-950 border border-emerald-500/50 rounded text-xs font-mono text-emerald-300 flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400" />
              {statusMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-950 px-6 py-4 border-t border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={handleWipe}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Wipe Stored Key
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-900/40 transition-all cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save Configuration
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

