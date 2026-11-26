import React from 'react';
import type { ConsentRequest, ConsentDecision } from '../types/agentWeb';

interface Props {
  request: ConsentRequest | null;
  onDecision: (decision: ConsentDecision) => void;
}

export const OriginConsentModal: React.FC<Props> = ({ request, onDecision }) => {
  if (!request) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-white border border-[#E2E8F0] rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="bg-[#0071DC] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-white/20 rounded-xl">
              <i className="fa-solid fa-shield-halved text-[#FFC220] text-xl" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">External Partner Consent Request</h3>
              <p className="text-xs text-white/80">Worldwide Agentic Web MVP 0.3 Security Protocol</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <p className="text-sm text-[#64748B] leading-relaxed">
            Aislexa is requesting to load and execute an external partner network in your browser (e.g. carrier rate calculation). Please review the destination origin:
          </p>

          <div className="bg-[#F2F4F7] border border-[#E2E8F0] rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="flex justify-between items-center text-[#64748B]">
              <span className="font-semibold">Target Partner Origin:</span>
              <span className="text-[#0071DC] font-bold flex items-center gap-1">
                <i className="fa-solid fa-globe text-[10px]" />
                {request.origin}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#64748B]">
              <span className="font-semibold">Network Service:</span>
              <span className="text-[#1E293B] font-bold">{request.networkName}</span>
            </div>
            <div className="pt-2 border-t border-[#E2E8F0] text-[#1E293B]">
              <span className="text-[#64748B] font-semibold block mb-0.5">Declared Task:</span>
              {request.purpose}
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs text-emerald-800">
            <strong className="text-emerald-900 font-bold block mb-1">
              <i className="fa-solid fa-shield-halved mr-1 text-emerald-600" />
              Zero-Trust Sly_Data Boundary Active:
            </strong>
            All private payment cards, passwords, and user account tokens are denied by default and stripped before connecting.
          </div>
        </div>

        {/* Actions */}
        <div className="bg-[#F2F4F7] px-6 py-4 border-t border-[#E2E8F0] flex flex-wrap gap-2 justify-end">
          <button
            onClick={() => onDecision('deny')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#64748B] transition-colors cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-xs" />
            Deny
          </button>
          <button
            onClick={() => onDecision('allow_once')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#64748B] transition-colors cursor-pointer"
          >
            <i className="fa-solid fa-check text-xs text-emerald-600" />
            Allow Once
          </button>
          <button
            onClick={() => onDecision('allow_session')}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold bg-[#0071DC] hover:bg-[#004F9A] text-white shadow-sm transition-colors cursor-pointer"
          >
            <i className="fa-solid fa-check-double text-xs text-[#FFC220]" />
            Allow for Session
          </button>
        </div>
      </div>
    </div>
  );
};
