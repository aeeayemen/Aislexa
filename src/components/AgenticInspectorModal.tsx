import React, { useState, useEffect } from 'react';
import type {
  InferenceMode,
  BYOKConfig,
  ExecutionHop,
  TraceEvent,
  ExecutionBudget,
  ConsentRecord,
} from '../types/agentWeb';
import { BYOKManager } from '../inference/byokManager';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  mode: InferenceMode;
  onModeChange: (mode: InferenceMode) => void;
  byokConfig: BYOKConfig;
  onSaveBYOKConfig: (config: BYOKConfig) => void;
  hops: ExecutionHop[];
  traces: TraceEvent[];
  budget: ExecutionBudget;
  consentAudit: ConsentRecord[];
  activeNodeId: string | null;
}

export const AgenticInspectorModal: React.FC<Props> = ({
  isOpen,
  onClose,
  mode,
  onModeChange,
  byokConfig,
  onSaveBYOKConfig,
  hops,
  traces,
  budget,
  consentAudit,
  activeNodeId,
}) => {
  const [activeTab, setActiveTab] = useState<'artifacts' | 'byok' | 'telemetry' | 'security'>('artifacts');
  const [artifactTab, setArtifactTab] = useState<'manifest' | 'network' | 'links'>('manifest');
  const [artifactContent, setArtifactContent] = useState<string>('Loading artifact...');
  const [copiedArtifact, setCopiedArtifact] = useState<boolean>(false);
  const [copiedStoreUrl, setCopiedStoreUrl] = useState<boolean>(false);

  // Local BYOK Form state
  const [routerUrl, setRouterUrl] = useState(byokConfig.routerUrl);
  const [apiKey, setApiKey] = useState(byokConfig.apiKey);
  const [model, setModel] = useState(byokConfig.model);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';

  const artifactPaths = {
    manifest: '/agents/agent-manifest.json',
    network: '/agents/aislexa_store.network.json',
    links: '/agents/links.json',
  };

  const loadArtifact = () => {
    const path = artifactPaths[artifactTab];
    fetch(path)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setArtifactContent(JSON.stringify(data, null, 2));
      })
      .catch((err) => {
        setArtifactContent(`Error loading artifact: ${err.message}`);
      });
  };

  useEffect(() => {
    if (isOpen) {
      loadArtifact();
    }
  }, [isOpen, artifactTab]);

  if (!isOpen) return null;

  const handleCopyArtifact = () => {
    navigator.clipboard.writeText(artifactContent);
    setCopiedArtifact(true);
    setTimeout(() => setCopiedArtifact(false), 2000);
  };

  const handleCopyStoreUrl = () => {
    const url = `${origin}/agents/aislexa_store`;
    navigator.clipboard.writeText(url);
    setCopiedStoreUrl(true);
    setTimeout(() => setCopiedStoreUrl(false), 2000);
  };

  const handleSaveBYOK = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: BYOKConfig = {
      routerUrl: routerUrl.trim(),
      apiKey: apiKey.trim(),
      model: model.trim(),
    };
    BYOKManager.saveConfig(updated);
    onSaveBYOKConfig(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleWipeKey = () => {
    BYOKManager.wipeConfig();
    setApiKey('');
    onSaveBYOKConfig({
      routerUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o',
    });
  };

  const tabMeta = [
    { id: 'artifacts', label: 'Public Artifacts', icon: 'fa-solid fa-file-code' },
    { id: 'byok', label: `Inference & BYOK [${mode.toUpperCase()}]`, icon: 'fa-solid fa-key' },
    { id: 'telemetry', label: 'Agent Graph & Hops', icon: 'fa-solid fa-microchip' },
    { id: 'security', label: 'Sly_Data & Consent', icon: 'fa-solid fa-lock' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-800">
        {/* Header (Walmart Primary Blue) */}
        <div className="bg-[#0071DC] px-6 py-4 text-white flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-white/15 rounded-xl">
              <i className="fa-solid fa-shield-halved text-[#FFC220]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">Worldwide Agentic Web (MVP 0.3) Inspector</h3>
                <span className="bg-[#FFC220] text-slate-900 text-[10px] px-2 py-0.5 rounded-full font-bold">
                  Cognizant Challenge
                </span>
              </div>
              <p className="text-xs text-white/80">
                Aislexa Smart Retail · Autonomous In-Browser Multi-Agent Architecture
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <i className="fa-solid fa-xmark w-5 h-5 flex items-center justify-center" />
          </button>
        </div>

        {/* Top Tab Bar */}
        <div className="bg-slate-50 px-6 pt-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex space-x-1 text-xs">
            {tabMeta.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2.5 rounded-t-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === tab.id
                    ? 'bg-white text-[#0071DC] border-t-2 border-t-[#0071DC] border-x border-slate-200 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <i className={`${tab.icon} text-[11px]`} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <button
            onClick={handleCopyStoreUrl}
            className="flex items-center gap-1.5 px-3 py-1.5 mb-2 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0071DC] text-xs font-bold transition-colors cursor-pointer"
            title="Copy this store's agent URL for external peer sites"
          >
            {copiedStoreUrl ? <i className="fa-solid fa-circle-check text-emerald-600 text-xs" /> : <i className="fa-solid fa-copy text-xs" />}
            <span>{copiedStoreUrl ? 'Copied Store URL!' : 'Copy Store Agent URL'}</span>
          </button>
        </div>

        {/* Modal Tab Content Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/40">
          {/* TAB 1: Public Artifacts */}
          {activeTab === 'artifacts' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex gap-2 text-xs">
                  {(['manifest', 'network', 'links'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setArtifactTab(t)}
                      className={`px-3 py-1.5 rounded-full border transition-all cursor-pointer font-bold ${
                        artifactTab === t
                          ? 'bg-[#0071DC] text-white border-[#0071DC]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t === 'manifest'
                        ? 'agent-manifest.json'
                        : t === 'network'
                        ? 'aislexa_store.network.json'
                        : 'links.json'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={loadArtifact}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                    title="Reload artifact"
                  >
                    <i className="fa-solid fa-arrows-rotate text-xs" />
                  </button>
                  <button
                    onClick={handleCopyArtifact}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-xs text-slate-700 font-medium transition-colors cursor-pointer shadow-xs"
                  >
                    {copiedArtifact ? <i className="fa-solid fa-circle-check text-emerald-600 text-xs" /> : <i className="fa-solid fa-copy text-xs" />}
                    <span>{copiedArtifact ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                  <a
                    href={artifactPaths[artifactTab]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-xs text-slate-700 font-medium transition-colors shadow-xs"
                  >
                    <i className="fa-solid fa-arrow-up-right-from-square text-xs" />
                    <span>Raw</span>
                  </a>
                </div>
              </div>

              {/* Code Viewer */}
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 font-mono text-xs text-teal-300 overflow-x-auto h-96 shadow-inner">
                <pre>{artifactContent}</pre>
              </div>
            </div>
          )}

          {/* TAB 2: Inference & BYOK */}
          {activeTab === 'byok' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              {/* Mode Switcher */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
                <h4 className="font-bold text-sm text-slate-900">Active Inference Mode</h4>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onModeChange('demo')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      mode === 'demo'
                        ? 'bg-blue-50/80 border-[#0071DC] ring-2 ring-[#0071DC]/20'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-slate-900">Demo Engine</span>
                      {mode === 'demo' && <span className="w-2 h-2 rounded-full bg-[#0071DC]" />}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Zero-friction deterministic simulation. No API keys required.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onModeChange('byok')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      mode === 'byok'
                        ? 'bg-blue-50/80 border-[#0071DC] ring-2 ring-[#0071DC]/20'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-slate-900">Bring-Your-Own-Key (BYOK)</span>
                      {mode === 'byok' && <span className="w-2 h-2 rounded-full bg-[#0071DC]" />}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      OpenAI-compatible router with strict origin-scoped localStorage storage.
                    </p>
                  </button>
                </div>
              </div>

              {/* BYOK Form */}
              <form onSubmit={handleSaveBYOK} className="space-y-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    OpenAI-Compatible Router URL:
                  </label>
                  <input
                    type="text"
                    value={routerUrl}
                    onChange={(e) => setRouterUrl(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:border-[#0071DC]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Model Name:
                  </label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:border-[#0071DC]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    BYOK API Key (Stored strictly in origin localStorage):
                  </label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="sk-proj-..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:border-[#0071DC]"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={handleWipeKey}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <i className="fa-solid fa-trash-can text-xs" />
                    <span>Wipe Stored Key</span>
                  </button>

                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[#0071DC] hover:bg-[#004F9A] text-white font-bold text-xs transition-colors cursor-pointer shadow-sm"
                  >
                    {savedSuccess ? 'Saved!' : 'Save Configuration'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 3: Agent Graph & Telemetry */}
          {activeTab === 'telemetry' && (
            <div className="space-y-6">
              {/* Budget Gauges */}
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Hops Budget</span>
                  <div className="text-xl font-bold font-mono text-[#0071DC]">
                    {budget.usedHops} / {budget.maxHops}
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-[#0071DC] h-full"
                      style={{ width: `${(budget.usedHops / budget.maxHops) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Agent Invocations</span>
                  <div className="text-xl font-bold font-mono text-indigo-600">
                    {budget.usedInvocations} / {budget.maxInvocations}
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full"
                      style={{ width: `${(budget.usedInvocations / budget.maxInvocations) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Execution Limit</span>
                  <div className="text-xl font-bold font-mono text-amber-600">
                    {(budget.timeoutMs / 1000).toFixed(0)}s limit
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">Fail-closed budget watch</span>
                </div>
              </div>

              {/* Active Graph Nodes Card */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
                <h4 className="font-bold text-xs text-slate-900 uppercase">Collaborating Agents Graph</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div
                    className={`p-3.5 rounded-2xl border ${
                      activeNodeId === 'shopping_concierge'
                        ? 'bg-blue-50 border-[#0071DC] ring-2 ring-[#0071DC]/20'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 mb-1">
                      <span className="w-2 h-2 rounded-full bg-[#0071DC]" />
                      <span>shopping_concierge</span>
                    </div>
                    <span className="text-[11px] text-[#0071DC] font-semibold">front_man · Director</span>
                  </div>

                  <div
                    className={`p-3.5 rounded-2xl border ${
                      activeNodeId === 'customer_support_agent' || activeNodeId === 'customer_support'
                        ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600/20'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 mb-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-600" />
                      <span>customer_support_agent</span>
                    </div>
                    <span className="text-[11px] text-emerald-700 font-semibold">Returns & Care Specialist</span>
                  </div>

                  <div
                    className={`p-3.5 rounded-2xl border ${
                      activeNodeId === 'rate_calculator' || activeNodeId === 'shipping_estimator' || activeNodeId === 'shipvex_shipping'
                        ? 'bg-purple-50 border-purple-600 ring-2 ring-purple-600/20'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 mb-1">
                      <span className="w-2 h-2 rounded-full bg-purple-600" />
                      <span>shipvex_shipping</span>
                    </div>
                    <span className="text-[11px] text-purple-700 font-semibold">ShipVex Logistics Peer</span>
                  </div>
                </div>
              </div>

              {/* Execution Hops Log */}
              <div className="space-y-2">
                <h4 className="font-bold text-xs text-slate-900 uppercase">Hop Progression History</h4>
                {hops.length === 0 ? (
                  <p className="text-xs text-slate-400 font-medium">No execution hops yet in this session.</p>
                ) : (
                  hops.map((hop, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center text-[#0071DC] font-bold text-[10px]">
                          {hop.hopNumber}
                        </span>
                        <span className="text-slate-800 font-medium">
                          {hop.sourceAgent} ➔ {hop.targetAgent} {hop.isPeer ? '(Peer)' : ''}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        hop.status === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {hop.status.toUpperCase()}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* Recent System Traces */}
              <div className="space-y-2 pt-2">
                <h4 className="font-bold text-xs text-slate-900 uppercase">Recent System Traces</h4>
                <div className="max-h-36 overflow-y-auto space-y-1.5 font-mono text-[11px]">
                  {traces.length === 0 ? (
                    <p className="text-slate-400 font-sans text-xs">No traces recorded yet.</p>
                  ) : (
                    traces.slice(0, 8).map((tr) => (
                      <div key={tr.id} className="p-2 rounded-lg bg-white border border-slate-200 shadow-xs flex items-center justify-between">
                        <span className="text-[#0071DC] font-bold">[{tr.type}]</span>
                        <span className="text-slate-700 truncate max-w-md">{tr.details}</span>
                        <span className="text-slate-400 text-[10px]">{tr.agentId}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Security & Sly_Data */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2">
                <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <i className="fa-solid fa-shield-halved text-emerald-600" />
                  <span>Deny-by-Default Sly_Data Boundary Guarantee</span>
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  The Worldwide Agentic Web MVP Profile 0.3 specification strictly prohibits leaking user authentication tokens, payment card numbers (PAN/CVV), passwords, or raw session cookies to external peer agent sites. All outgoing payloads are sanitized before transit.
                </p>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-emerald-700">
                  ✅ Strictly Blocked Patterns: *key*, *secret*, *token*, *auth*, *password*, *card*, *cvv*, *profile*
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-xs text-slate-900 uppercase">Third-Party Origin Consent Audit Trail</h4>
                {consentAudit.length === 0 ? (
                  <p className="text-xs text-slate-400 font-medium">
                    No third-party peer connections requested yet. Tap "Calculate Exact Delivery via Shipping Partner Agent" in your cart to test!
                  </p>
                ) : (
                  consentAudit.map((c, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{c.origin}</div>
                        <span className="text-[11px] text-slate-500">Target: {c.targetNetwork}</span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          c.decision !== 'deny'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {c.decision.toUpperCase()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
