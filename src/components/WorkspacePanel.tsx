import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Bot,
  User,
  ShoppingBag,
  Sparkles,
  Loader2,
  Truck,
  RotateCcw,
  CheckCircle2,
  PackageSearch,
  LayoutGrid,
  MessageSquare
} from 'lucide-react';
import type { ChatMessage, InferenceMode } from '../types/agentWeb';
import { CatalogGrid } from './CatalogGrid';
import { CATALOG, type Product } from '../data/catalog';

interface Props {
  messages: ChatMessage[];
  isExecuting: boolean;
  onSendMessage: (text: string) => void;
  mode: InferenceMode;
  activeNodeId: string | null;
  onSelectProductToCart: (product: Product, size: 'S' | 'M' | 'L' | 'XL' | 'One Size') => void;
}

const PRESET_SCENARIOS = [
  {
    title: 'Shop & Add to Cart',
    icon: ShoppingBag,
    prompt: 'Find a breathable linen overshirt in size M under $50 and add it to my cart.',
    desc: 'Uses order_concierge & triggers add_to_cart write confirmation',
  },
  {
    title: 'Returns & Garment Care',
    icon: RotateCcw,
    prompt: 'What is the store return window and how should I wash the Merino Knit sweater?',
    desc: 'Delegates inquiry to customer_support specialist',
  },
  {
    title: 'External Shipping Peer',
    icon: Truck,
    prompt: 'Estimate express delivery time and carrier rates for my cart via shipping peer network.',
    desc: 'Triggers origin consent modal & sly_data private context isolation',
  },
  {
    title: 'Check Sizing & Inventory',
    icon: PackageSearch,
    prompt: 'Check available stock and fit guidance for Structured Wool Blend Blazer in size L.',
    desc: 'Executes check_inventory_and_sizing read action',
  },
];

export const WorkspacePanel: React.FC<Props> = ({
  messages,
  isExecuting,
  onSendMessage,
  activeNodeId,
  onSelectProductToCart,
}) => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'chat'>('catalog');
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isExecuting]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isExecuting) return;
    onSendMessage(inputText.trim());
    setInputText('');
    setActiveTab('chat');
  };

  const handleScenarioClick = (prompt: string) => {
    if (isExecuting) return;
    onSendMessage(prompt);
    setActiveTab('chat');
  };

  const getAgentBadge = (agentId?: string) => {
    switch (agentId) {
      case 'order_concierge':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-teal-950 text-teal-300 border border-teal-700/60 font-semibold">
            <ShoppingBag className="w-3 h-3 text-teal-400" />
            order_concierge (front_man)
          </span>
        );
      case 'customer_support':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-700/60 font-semibold">
            <RotateCcw className="w-3 h-3 text-blue-400" />
            customer_support
          </span>
        );
      case 'dispatcher_lead':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-700/60 font-semibold">
            <Truck className="w-3 h-3 text-purple-400" />
            peer:dispatcher_lead (Logistics Peer)
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
            <Bot className="w-3 h-3 text-teal-400" />
            {agentId || 'Store Agent'}
          </span>
        );
    }
  };

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-4rem)] bg-slate-900 border-r border-slate-800 overflow-hidden">
      {/* Top Banner / Store Presets Bar */}
      <div className="bg-slate-950/80 p-3 border-b border-slate-800">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-mono font-semibold text-slate-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            Storefront & Interoperability Scenarios:
          </span>
          {activeNodeId && (
            <span className="text-[11px] font-mono text-teal-400 animate-pulse flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-teal-400"></span>
              Active Agent: {activeNodeId}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {PRESET_SCENARIOS.map((sc) => {
            const Icon = sc.icon;
            return (
              <button
                key={sc.title}
                onClick={() => handleScenarioClick(sc.prompt)}
                disabled={isExecuting}
                className="text-left p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-teal-500/50 transition-all text-xs cursor-pointer group disabled:opacity-50"
              >
                <div className="flex items-center gap-2 mb-1">
                  <div className="p-1 rounded bg-slate-800 group-hover:bg-teal-500/20 text-teal-400 transition-colors">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-semibold text-slate-200 group-hover:text-teal-300 transition-colors truncate">
                    {sc.title}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 line-clamp-1">{sc.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* View Switcher: Catalog vs Chat */}
      <div className="bg-slate-950 px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs font-mono">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('catalog')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-teal-600 text-white font-bold shadow-sm'
                : 'text-slate-400 hover:text-white bg-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Store Catalog</span>
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-teal-600 text-white font-bold shadow-sm'
                : 'text-slate-400 hover:text-white bg-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Order Concierge ({messages.length})</span>
          </button>
        </div>

        <span className="text-[11px] text-slate-500 hidden sm:inline">
          Worldwide Agentic Web Profile 0.3 · Neuro SAN Graph
        </span>
      </div>

      {/* Main Panel Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {activeTab === 'catalog' ? (
          <CatalogGrid
            products={CATALOG}
            totalAvailable={CATALOG.length}
            selectedCategory="All"
            searchQuery=""
            onClearSearch={() => {}}
            maxPrice={undefined}
            onMaxPriceChange={() => {}}
            sortBy="featured"
            onSortByChange={() => {}}
            onSelectProductToCart={onSelectProductToCart}
            onAskConciergeAboutProduct={(product) => {
              setActiveTab('chat');
              onSendMessage(`Tell me about the fabric quality, sizing fit, and stock availability of the ${product.name}.`);
            }}
            isExecuting={isExecuting}
          />
        ) : (
          <>
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 max-w-md mx-auto">
                <div className="w-16 h-16 rounded-2xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mb-4 shadow-inner">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h3 className="text-base font-bold text-white mb-2">Anas Fashion Store Concierge</h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-4">
                  Welcome to our agentic storefront! Ask for styling advice, check inventory, add items to your cart, or query store return policies.
                </p>
                <div className="text-left w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] font-mono text-slate-400 space-y-1">
                  <div>• Front Man: <span className="text-teal-300">order_concierge</span></div>
                  <div>• Internal Support: <span className="text-blue-300">customer_support</span></div>
                  <div>• Logistics Peer: <span className="text-purple-300">shipping_estimator (Peer Site)</span></div>
                  <div>• Write Action Guard: <span className="text-emerald-400">add_to_cart (Confirmed)</span></div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 text-sm animate-in fade-in duration-200 ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.role !== 'user' && (
                    <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 shrink-0 mt-1">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-2xl rounded-xl p-4 space-y-2 border ${
                      msg.role === 'user'
                        ? 'bg-teal-950/40 border-teal-700/50 text-slate-100 rounded-tr-none'
                        : 'bg-slate-950 border-slate-800 text-slate-200 rounded-tl-none shadow-md'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 pb-2 border-b border-slate-800/80">
                      <div className="flex items-center gap-2">
                        {msg.role === 'user' ? (
                          <span className="text-xs font-mono font-semibold text-teal-300 flex items-center gap-1">
                            <User className="w-3.5 h-3.5" /> Shopper
                          </span>
                        ) : (
                          getAgentBadge(msg.agentId)
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="prose prose-invert prose-xs max-w-none text-slate-300 leading-relaxed whitespace-pre-wrap font-sans">
                      {msg.content}
                    </div>
                  </div>

                  {msg.role === 'user' && (
                    <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white shrink-0 mt-1 shadow-sm">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              ))
            )}

            {isExecuting && (
              <div className="flex items-center gap-3 p-3 bg-slate-950/80 border border-teal-500/30 rounded-lg text-xs font-mono text-teal-300 animate-pulse">
                <Loader2 className="w-4 h-4 animate-spin text-teal-400" />
                <span>Concierge coordinating with store agents and peers...</span>
              </div>
            )}
          </>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <form onSubmit={handleSubmit} className="p-4 bg-slate-950 border-t border-slate-800">
        <div className="relative flex items-center">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Ask order_concierge for clothes, add to cart, check sizing, or estimate delivery... (Enter to send)"
            disabled={isExecuting}
            rows={2}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-3.5 pr-20 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 transition-colors resize-none font-sans"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isExecuting}
            className="absolute right-2.5 bottom-2.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:bg-slate-800 text-white disabled:text-slate-500 text-xs font-semibold shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Ask</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex justify-between items-center mt-2 text-[10px] font-mono text-slate-500">
          <span>Standards: Worldwide Agentic Web 0.3 · Neuro SAN HOCON</span>
          <span className="flex items-center gap-1 text-emerald-400">
            <CheckCircle2 className="w-3 h-3" />
            Shopper Sly_Data Protected
          </span>
        </div>
      </form>
    </div>
  );
};
