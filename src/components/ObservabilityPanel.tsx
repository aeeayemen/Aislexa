import React, { useState } from 'react';
import {
  Activity,
  ShieldCheck,
  Code2,
  Lock,
  ArrowRight,
  ShoppingBag,
  Truck
} from 'lucide-react';
import type {
  ExecutionHop,
  TraceEvent,
  ExecutionBudget,
  ConsentRecord,
} from '../types/agentWeb';

interface Props {
  hops: ExecutionHop[];
  traces: TraceEvent[];
  budget: ExecutionBudget;
  consentAudit: ConsentRecord[];
  activeNodeId: string | null;
}

export const ObservabilityPanel: React.FC<Props> = ({
  hops,
  traces,
  budget,
  consentAudit,
  activeNodeId,
}) => {
  const [activeTab, setActiveTab] = useState<'graph' | 'security' | 'traces'>('graph');

  // Storefront Graph nodes
  const nodes = [
    { id: 'order_concierge', label: 'Order Concierge', type: 'front_man', desc: 'Personal Shopper & Concierge Front Man' },
    { id: 'customer_support', label: 'Customer Support', type: 'internal', desc: 'Garment Care & Return Policy Specialist' },
    { id: 'shipping_estimator', label: 'Logistics Peer', type: 'peer', desc: 'External Carrier Delivery SLA Estimator' },
    { id: 'add_to_cart', label: 'Add to Cart', type: 'action', desc: 'Mutating Site Action (Confirmed)' },
    { id: 'check_inventory_and_sizing', label: 'Inventory / Sizing', type: 'action', desc: 'Safe Read Inventory Action' },
  ];

  return (
    <div className="w-full lg:w-96 flex flex-col h-[calc(100vh-4rem)] bg-slate-950 text-slate-200 border-l border-slate-800 select-none overflow-hidden">
      {/* Tab Header */}
      <div className="flex border-b border-slate-800 bg-slate-950 p-2 gap-1 text-xs font-mono">
        <button
          onClick={() => setActiveTab('graph')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md transition-colors cursor-pointer ${
            activeTab === 'graph'
              ? 'bg-slate-800 text-teal-300 font-semibold border border-slate-700'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Activity className="w-3.5 h-3.5 text-teal-400" />
          <span>Graph</span>
        </button>
        <button
          onClick={() => setActiveTab('security')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md transition-colors cursor-pointer ${
            activeTab === 'security'
              ? 'bg-slate-800 text-teal-300 font-semibold border border-slate-700'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Security</span>
        </button>
        <button
          onClick={() => setActiveTab('traces')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md transition-colors cursor-pointer ${
            activeTab === 'traces'
              ? 'bg-slate-800 text-teal-300 font-semibold border border-slate-700'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Code2 className="w-3.5 h-3.5 text-blue-400" />
          <span>Traces ({traces.length})</span>
        </button>
      </div>

      {/* Budget Counters Bar */}
      <div className="bg-slate-900/90 px-4 py-2 border-b border-slate-800 flex justify-between items-center text-[11px] font-mono">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">Hops:</span>
          <span className={`font-bold ${budget.usedHops >= budget.maxHops ? 'text-rose-400' : 'text-teal-400'}`}>
            {budget.usedHops}/{budget.maxHops}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">Invocations:</span>
          <span className="font-bold text-blue-400">
            {budget.usedInvocations}/{budget.maxInvocations}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">Timeout:</span>
          <span className="text-slate-400 font-medium">30s</span>
        </div>
      </div>

      {/* Main Panel Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* TAB 1: VISUAL NODE GRAPH */}
        {activeTab === 'graph' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono font-semibold text-slate-300">Commerce Agent Execution Graph</span>
              <span className="text-[10px] font-mono text-teal-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-400"></span>
                Live Topology
              </span>
            </div>

            {/* Visual Node Flow Cards */}
            <div className="space-y-2.5">
              {nodes.map((node) => {
                const isActive = activeNodeId === node.id;
                const isExecutedInHop = hops.some((h) => h.sourceAgent === node.id || h.targetAgent === node.id);

                return (
                  <div
                    key={node.id}
                    className={`p-3 rounded-lg border transition-all duration-300 ${
                      isActive
                        ? 'bg-teal-950/60 border-teal-400 shadow-lg shadow-teal-500/20 ring-1 ring-teal-400'
                        : isExecutedInHop
                        ? 'bg-slate-900 border-slate-700'
                        : 'bg-slate-950 border-slate-800 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isActive
                              ? 'bg-teal-400 animate-ping'
                              : isExecutedInHop
                              ? 'bg-emerald-400'
                              : 'bg-slate-600'
                          }`}
                        />
                        <span className="text-xs font-mono font-bold text-slate-100">{node.label}</span>
                      </div>
                      <span
                        className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded ${
                          node.type === 'front_man'
                            ? 'bg-teal-950 text-teal-300 border border-teal-800'
                            : node.type === 'peer'
                            ? 'bg-purple-950 text-purple-300 border border-purple-800'
                            : node.type === 'action'
                            ? 'bg-amber-950 text-amber-300 border border-amber-800'
                            : 'bg-blue-950 text-blue-300 border border-blue-800'
                        }`}
                      >
                        {node.type}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-sans">{node.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* Hop Chain */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <span className="text-xs font-mono font-semibold text-slate-300 block">Execution Hops ({hops.length})</span>
              {hops.length === 0 ? (
                <p className="text-xs text-slate-500 font-mono italic">No delegation hops recorded yet.</p>
              ) : (
                <div className="space-y-1.5 font-mono text-[11px]">
                  {hops.map((hop) => (
                    <div key={hop.hopNumber} className="p-2 rounded bg-slate-900 border border-slate-800">
                      <div className="flex items-center justify-between text-slate-400 mb-1">
                        <span className="text-teal-400 font-bold">Hop #{hop.hopNumber}</span>
                        <span className={`text-[10px] px-1 rounded ${hop.status === 'success' ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>
                          {hop.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-200">
                        <span className="text-teal-300">{hop.sourceAgent}</span>
                        <ArrowRight className="w-3 h-3 text-slate-500" />
                        <span className={hop.isPeer ? 'text-purple-300 font-semibold' : 'text-blue-300 font-semibold'}>
                          {hop.targetAgent} {hop.isPeer && '(Peer)'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: SECURITY & TRUST AUDIT LOG */}
        {activeTab === 'security' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-400" />
              <h4 className="text-xs font-mono font-bold text-white">Trust & Security Telemetry</h4>
            </div>

            {/* Zero-Leakage Guarantee */}
            <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-lg text-xs space-y-1">
              <div className="font-semibold text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" />
                Shopper Privacy & Zero Secret Leakage
              </div>
              <p className="text-[11px] text-emerald-200/90 leading-relaxed font-sans">
                Shopper credentials, auth tokens, and payment identifiers are never transmitted across peer boundaries or exposed to peer networks.
              </p>
            </div>

            {/* Sly_data Boundary Filter Status */}
            <div className="space-y-2">
              <span className="text-xs font-mono font-semibold text-slate-300 block">Sly_Data Boundary Audit</span>
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-2 text-xs font-mono">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">Permitted Across Peer Boundary:</span>
                  <div className="flex flex-wrap gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-teal-950 text-teal-300 border border-teal-800 text-[10px]">destination_city</span>
                    <span className="px-1.5 py-0.5 rounded bg-teal-950 text-teal-300 border border-teal-800 text-[10px]">package_weight_kg</span>
                    <span className="px-1.5 py-0.5 rounded bg-teal-950 text-teal-300 border border-teal-800 text-[10px]">cart_items_summary</span>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-800">
                  <span className="text-rose-400 block text-[10px] uppercase font-bold mb-1">Strictly Blocked by Filter:</span>
                  <div className="flex flex-wrap gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 text-[10px] line-through">shopper_card_number</span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 text-[10px] line-through">shopper_auth_token</span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 text-[10px] line-through">shopper_cvv</span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 text-[10px] line-through">shopper_private_profile</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Contacted Origins & Consent */}
            <div className="space-y-2">
              <span className="text-xs font-mono font-semibold text-slate-300 block">Contacted Peer Origins & Consent</span>
              {consentAudit.length === 0 ? (
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-slate-500">
                  No external third-party origins contacted yet.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {consentAudit.map((rec, i) => (
                    <div key={i} className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-teal-400 font-bold truncate">{rec.origin}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded ${rec.decision === 'deny' ? 'bg-rose-950 text-rose-400 border border-rose-800' : 'bg-emerald-950 text-emerald-400 border border-emerald-800'}`}>
                          {rec.decision}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">{rec.purpose}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Local Site Actions Receipt */}
            <div className="space-y-2">
              <span className="text-xs font-mono font-semibold text-slate-300 block">Storefront Actions Guards</span>
              <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono space-y-1.5 text-slate-300">
                <div className="flex items-center gap-1.5 text-teal-300">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>add_to_cart (Human Confirmation Modal Guard)</span>
                </div>
                <div className="flex items-center gap-1.5 text-teal-300">
                  <Truck className="w-3.5 h-3.5" />
                  <span>check_inventory_and_sizing (Safe Read Action)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: TRACES */}
        {activeTab === 'traces' && (
          <div className="space-y-2">
            <span className="text-xs font-mono font-semibold text-slate-300 block">Event Stream Traces</span>
            {traces.length === 0 ? (
              <p className="text-xs text-slate-500 font-mono italic">No traces recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {traces.map((trace) => (
                  <div key={trace.id} className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono space-y-1">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-teal-400 font-bold">{trace.type}</span>
                      <span className="text-slate-500">{new Date(trace.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <div className="text-[11px] text-slate-300">{trace.details}</div>
                    <div className="text-[10px] text-slate-500">Agent: {trace.agentId}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
