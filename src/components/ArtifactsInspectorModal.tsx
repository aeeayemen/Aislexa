import React, { useState, useEffect } from 'react';
import { FileJson, X, Copy, Check, ExternalLink, ShieldCheck } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const ArtifactsInspectorModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'manifest' | 'network' | 'links'>('manifest');
  const [content, setContent] = useState<string>('Loading artifact...');
  const [copied, setCopied] = useState<boolean>(false);
  const [corsVerified, setCorsVerified] = useState<boolean>(true);

  const tabs: Record<'manifest' | 'network' | 'links', { title: string; path: string; desc: string }> = {
    manifest: {
      title: 'agent-manifest.json',
      path: '/agents/agent-manifest.json',
      desc: 'Storefront discovery manifest declaring fashion_store, order_concierge, and peer policies.',
    },
    network: {
      title: 'fashion_store.network.json',
      path: '/agents/fashion_store.network.json',
      desc: 'Resolved Neuro SAN network graph with order_concierge and customer_support agents.',
    },
    links: {
      title: 'links.json',
      path: '/agents/links.json',
      desc: 'Default peer-network link bindings mapping symbolic shipping_estimator to logistics peers.',
    },
  };

  useEffect(() => {
    if (!isOpen) return;
    const target = tabs[activeTab];
    setContent('Fetching ' + target.path + '...');

    fetch(target.path)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setContent(JSON.stringify(data, null, 2));
        setCorsVerified(true);
      })
      .catch((err) => {
        setContent(`Error fetching artifact: ${err.message}`);
        setCorsVerified(false);
      });
  }, [isOpen, activeTab]);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-4xl w-full h-[85vh] shadow-2xl flex flex-col text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-teal-500/10 text-teal-400 rounded-lg border border-teal-500/20">
              <FileJson className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">Storefront Agent Artifacts Inspector</h3>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono bg-emerald-950/60 text-emerald-400 border border-emerald-800/60 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3 h-3" />
                  {corsVerified ? 'CORS Enabled (*)' : 'CORS Error'}
                </span>
              </div>
              <p className="text-xs text-slate-400">Machine-readable Neuro SAN HOCON data model published at public endpoints</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Buttons */}
        <div className="bg-slate-950/60 px-6 pt-3 flex gap-2 border-b border-slate-800 text-xs font-mono">
          {(Object.keys(tabs) as Array<'manifest' | 'network' | 'links'>).map((tabKey) => (
            <button
              key={tabKey}
              onClick={() => setActiveTab(tabKey)}
              className={`px-4 py-2 rounded-t-lg font-medium transition-all cursor-pointer ${
                activeTab === tabKey
                  ? 'bg-slate-900 text-teal-400 border-t-2 border-t-teal-400 border-x border-slate-800'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              {tabs[tabKey].title}
            </button>
          ))}
        </div>

        {/* Path info and toolbar */}
        <div className="px-6 py-3 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between text-xs font-mono">
          <div className="text-slate-400 flex items-center gap-2">
            <span className="text-slate-500">Path:</span>
            <span className="text-teal-300 font-semibold">{tabs[activeTab].path}</span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400 hidden sm:inline">{tabs[activeTab].desc}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
            <a
              href={tabs[activeTab].path}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Raw URL
            </a>
          </div>
        </div>

        {/* Content Viewer */}
        <div className="flex-1 p-6 overflow-hidden bg-slate-950">
          <pre className="h-full overflow-y-auto p-4 rounded-lg bg-slate-900 border border-slate-800/80 text-xs font-mono text-teal-300 whitespace-pre-wrap leading-relaxed select-text">
            {content}
          </pre>
        </div>
      </div>
    </div>
  );
};
