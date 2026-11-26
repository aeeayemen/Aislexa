import React from 'react';
import type { ActionConfirmationRequest } from '../types/agentWeb';

interface Props {
  request: ActionConfirmationRequest | null;
  onDecision: (confirmed: boolean) => void;
}

export const WriteActionConfirmationModal: React.FC<Props> = ({ request, onDecision }) => {
  if (!request) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-white border border-[#E2E8F0] rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header — Walmart Yellow accent for write confirmation */}
        <div className="bg-[#0071DC] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-[#FFC220]/20 rounded-xl">
              <i className="fa-solid fa-triangle-exclamation text-[#FFC220] text-xl" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-white">Write Action Confirmation</h3>
              <p className="text-xs text-[#FFC220]">Mandatory Human-in-the-Loop Verification</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <p className="text-sm text-[#64748B]">
            An agent is requesting to execute a <strong className="text-[#0071DC] uppercase font-semibold">mutating write action</strong> on this site. Please inspect the target action and argument payload before confirming.
          </p>

          <div className="bg-[#F2F4F7] border border-[#E2E8F0] rounded-2xl p-3 space-y-2 text-xs">
            <div className="flex justify-between items-center text-[#64748B]">
              <span>Action Name:</span>
              <span className="text-[#0071DC] font-bold flex items-center gap-1">
                <i className="fa-solid fa-hard-drive text-[10px]" />
                {request.actionName}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#64748B]">
              <span>Target Scope:</span>
              <span className="text-[#1E293B] font-semibold">{request.targetDestination}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#64748B]">Payload Parameters:</label>
            <pre className="bg-[#F2F4F7] border border-[#E2E8F0] rounded-2xl p-3 text-xs font-mono text-[#0071DC] max-h-40 overflow-y-auto whitespace-pre-wrap">
              {JSON.stringify(request.payload, null, 2)}
            </pre>
          </div>
        </div>

        {/* Actions */}
        <div className="bg-[#F2F4F7] px-6 py-4 border-t border-[#E2E8F0] flex justify-end gap-3">
          <button
            onClick={() => onDecision(false)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#64748B] transition-colors cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-xs" />
            Cancel & Abort
          </button>
          <button
            onClick={() => onDecision(true)}
            className="flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold bg-[#0071DC] hover:bg-[#004F9A] text-white shadow-sm transition-all cursor-pointer"
          >
            <i className="fa-solid fa-circle-check text-xs" />
            Confirm & Execute Action
          </button>
        </div>
      </div>
    </div>
  );
};
