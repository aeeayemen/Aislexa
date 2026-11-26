import React, { useState, useRef, useEffect } from 'react';
import type { ChatMessage, InferenceMode, CustomerUser } from '../types/agentWeb';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  isExecuting: boolean;
  onSendMessage: (text: string) => void;
  onClearMessages: () => void;
  activeNodeId: string | null;
  mode: InferenceMode;
  currentUser?: CustomerUser | null;
  onOpenAuth?: () => void;
}

const QUICK_PROMPTS = [
  {
    title: 'Find jacket under $60',
    prompt: 'Find me a stylish jacket or coat under $60 and show it on the storefront.',
    icon: 'fa-solid fa-bag-shopping',
  },
  {
    title: 'Add Chinos in Size M',
    prompt: 'Add the Stretch Cotton Athletic-Fit Chinos in size M to my cart.',
    icon: 'fa-solid fa-cart-plus',
  },
  {
    title: 'Check ShipVex Rates',
    prompt: 'Estimate express shipping rates to Austin, TX for my order via ShipVex partner network.',
    icon: 'fa-solid fa-truck-fast',
  },
  {
    title: 'Return Policy & Warranty',
    prompt: 'What is your 30-day return window and 1-year product quality guarantee?',
    icon: 'fa-solid fa-headset',
  },
];

export const CopilotDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  messages,
  isExecuting,
  onSendMessage,
  onClearMessages,
  activeNodeId,
  mode,
  currentUser,
  onOpenAuth,
}) => {
  const [inputText, setInputText] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { t } = useLanguage();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isExecuting]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth?.();
      return;
    }
    if (!inputText.trim() || isExecuting) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  const getAgentBadge = (agentId?: string) => {
    switch (agentId) {
      case 'shopping_concierge':
      case 'order_concierge':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EBF5FF] text-[#0071DC] border border-[#0071DC]/20">
            <i className="fa-solid fa-bag-shopping text-[9px]" />
            shopping_concierge (front_man)
          </span>
        );
      case 'customer_support_agent':
      case 'customer_support':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <i className="fa-solid fa-headset text-[9px]" />
            customer_support_agent
          </span>
        );
      case 'rate_calculator':
      case 'delivery_advisor':
      case 'dispatcher_lead':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
            <i className="fa-solid fa-truck-fast text-[9px]" />
            ShipVex Peer ({agentId})
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
            <i className="fa-solid fa-robot text-[9px]" />
            {agentId || 'assistant'}
          </span>
        );
    }
  };

  return (
    <div
      className={`fixed top-16 right-0 bottom-0 z-40 bg-white border-l border-[#E2E8F0] shadow-2xl flex flex-col transition-all duration-300 ${isExpanded ? 'w-full md:w-[680px]' : 'w-full sm:w-[460px]'
        }`}
    >
      {/* Copilot Header — Walmart Blue */}
      <div className="bg-[#0071DC] px-5 py-3.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
            <i className="fa-solid fa-wand-magic-sparkles text-[#FFC220] text-sm" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-white">{t.conciergeTitle}</h3>
              <span className="text-[10px] font-semibold bg-[#FFC220]/20 text-[#FFC220] border border-[#FFC220]/40 px-1.5 py-0.5 rounded">
                MVP 0.3
              </span>
            </div>
            <p className="text-[10px] text-white/70 font-medium">
              {t.conciergeSubtitle} · [{mode.toUpperCase()}]
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors hidden sm:block"
            title={isExpanded ? 'Collapse width' : 'Expand width'}
          >
            <i className={`fa-solid ${isExpanded ? 'fa-compress' : 'fa-expand'} text-sm`} />
          </button>
          <button
            onClick={onClearMessages}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            title="Clear Chat History"
          >
            <i className="fa-solid fa-rotate text-sm" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            title="Close Assistant"
          >
            <i className="fa-solid fa-xmark text-sm" />
          </button>
        </div>
      </div>

      {/* Active Node Execution Strip */}
      {isExecuting && (
        <div className="bg-[#EBF5FF] border-b border-[#0071DC]/20 px-4 py-2 flex items-center justify-between text-xs font-medium text-[#0071DC] animate-pulse shrink-0">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-spinner fa-spin text-[#0071DC] text-xs" />
            <span>Active Agent: {activeNodeId || 'shopping_concierge'} reasoning...</span>
          </div>
          <span className="text-[10px] bg-[#0071DC]/10 px-2 py-0.5 rounded text-[#004F9A] font-semibold">
            Hops Budget Active
          </span>
        </div>
      )}

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F2F4F7]">
        {/* Signed-Out Warning Banner */}
        {!currentUser && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center space-y-2.5 shadow-sm">
            <div className="w-10 h-10 mx-auto rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
              <i className="fa-solid fa-lock text-sm" />
            </div>
            <div>
              <h4 className="font-bold text-xs sm:text-sm text-slate-800">Sign In Required for AI Actions</h4>
              <p className="text-[11px] text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                You are currently in Browse-Only Mode. Please sign in or create an account to chat with Aislexa Copilot, search products, add items to cart, or consult ShipVex rates.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0071DC] hover:bg-[#004F9A] text-white text-xs font-bold transition-all cursor-pointer shadow-sm"
            >
              <i className="fa-solid fa-arrow-right-to-bracket text-xs" />
              <span>Sign In / Register</span>
            </button>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center items-center text-center p-6 space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-[#EBF5FF] border border-[#0071DC]/20 flex items-center justify-center shadow-inner">
              <i className="fa-solid fa-wand-magic-sparkles text-[#0071DC] text-xl" />
            </div>
            <div className="space-y-1.5">
              <h4 className="font-bold text-base text-[#1E293B]">How can I assist your shopping today?</h4>
              <p className="text-xs text-[#64748B] max-w-xs mx-auto leading-relaxed">
                I can filter products live, add verified items to your cart, look up return policies, or calculate ShipVex peer shipping rates.
              </p>
            </div>

            {/* Quick Prompt Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full pt-2">
              {QUICK_PROMPTS.map((qp, i) => (
                <button
                  key={i}
                  onClick={() => {
                    if (!currentUser) {
                      onOpenAuth?.();
                      return;
                    }
                    onSendMessage(qp.prompt);
                  }}
                  disabled={isExecuting}
                  className="p-3 text-left rounded-xl bg-white border border-[#E2E8F0] hover:border-[#0071DC]/40 hover:bg-[#EBF5FF] transition-all cursor-pointer group shadow-xs"
                >
                  <div className="flex items-center gap-2 text-[#0071DC] mb-1">
                    <i className={`${qp.icon} text-xs`} />
                    <span className="text-xs font-bold text-[#1E293B] group-hover:text-[#0071DC] flex items-center justify-between w-full">
                      <span>{qp.title}</span>
                      {!currentUser && <i className="fa-solid fa-lock text-[10px] text-amber-500" title="Sign in required" />}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#64748B] line-clamp-2">
                    {qp.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col space-y-1 ${msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
            >
              <div className="flex items-center gap-2 px-1">
                {msg.role === 'user' ? (
                  <span className="text-[10px] font-medium text-[#64748B] flex items-center gap-1">
                    <i className="fa-solid fa-user text-[9px] text-[#64748B]" />
                    Shopper
                  </span>
                ) : (
                  getAgentBadge(msg.agentId)
                )}
                <span className="text-[9px] font-medium text-[#64748B]">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div
                className={`max-w-[90%] rounded-2xl p-3.5 text-xs leading-relaxed shadow-sm ${msg.role === 'user'
                  ? 'bg-[#0071DC] text-white rounded-br-none'
                  : 'bg-white border border-[#E2E8F0] text-[#1E293B] rounded-bl-none space-y-2'
                  }`}
              >
                <div className="whitespace-pre-wrap font-sans">{msg.content}</div>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Box Strip */}
      <div className="bg-white p-4 border-t border-[#E2E8F0] shrink-0">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isExecuting || !currentUser}
            placeholder={
              currentUser
                ? "Ask Copilot (e.g. 'Find shoes under $70 and add size 10 to cart')..."
                : "Sign in required to chat with Aislexa Copilot..."
            }
            className="flex-1 bg-[#F2F4F7] border border-[#E2E8F0] focus:border-[#0071DC] rounded-xl px-3.5 py-2.5 text-xs text-[#1E293B] placeholder-[#64748B] focus:outline-none transition-colors disabled:bg-slate-100 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={isExecuting || (!inputText.trim() && Boolean(currentUser))}
            className="bg-[#0071DC] hover:bg-[#004F9A] text-white px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
          >
            {isExecuting ? (
              <i className="fa-solid fa-spinner fa-spin text-sm" />
            ) : !currentUser ? (
              <i className="fa-solid fa-lock text-sm text-[#FFC220]" />
            ) : (
              <i className="fa-solid fa-paper-plane text-sm" />
            )}
            <span className="hidden sm:inline">{!currentUser ? 'Sign In' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
