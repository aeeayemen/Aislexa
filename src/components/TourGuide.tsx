import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { TourStep } from '../data/tourSteps';

export const TOUR_STORAGE_KEY = 'has_seen_tour';

interface Props {
  isOpen: boolean;
  steps: TourStep[];
  onClose: () => void;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

function isElementVisible(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
}

export const TourGuide: React.FC<Props> = ({ isOpen, steps, onClose }) => {
  const { lang, dir } = useLanguage();
  const isAr = lang === 'ar';

  const [visibleSteps, setVisibleSteps] = useState<TourStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);

  const finishTour = useCallback(() => {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, 'true');
    } catch {
      // ignore
    }
    onClose();
  }, [onClose]);

  // Filter to mounted & visible steps whenever tour opens
  useEffect(() => {
    if (!isOpen) return;
    const available = steps.filter((s) => isElementVisible(document.querySelector(s.selector)));
    if (available.length === 0) {
      finishTour();
      return;
    }
    setVisibleSteps(available);
    setStepIndex(0);
  }, [isOpen, steps, finishTour]);

  const currentStep = visibleSteps[stepIndex] || null;

  // Measure target element and scroll into view smoothly
  const updateTargetPosition = useCallback(() => {
    if (!isOpen || !currentStep) return;
    const el = document.querySelector(currentStep.selector);
    if (!isElementVisible(el)) {
      // Gracefully skip if element disappeared
      if (stepIndex < visibleSteps.length - 1) {
        setStepIndex((i) => i + 1);
      } else {
        finishTour();
      }
      return;
    }
    const r = el.getBoundingClientRect();
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [isOpen, currentStep, stepIndex, visibleSteps.length, finishTour]);

  useEffect(() => {
    if (!isOpen || !currentStep) return;
    const el = document.querySelector(currentStep.selector);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    const timer = setTimeout(updateTargetPosition, 160);
    window.addEventListener('resize', updateTargetPosition);
    window.addEventListener('scroll', updateTargetPosition, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateTargetPosition);
      window.removeEventListener('scroll', updateTargetPosition, true);
    };
  }, [isOpen, currentStep, updateTargetPosition]);

  const handleNext = useCallback(() => {
    if (stepIndex < visibleSteps.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      finishTour();
    }
  }, [stepIndex, visibleSteps.length, finishTour]);

  const handlePrev = useCallback(() => {
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1);
    }
  }, [stepIndex]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishTour();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (dir === 'rtl') handlePrev();
        else handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (dir === 'rtl') handleNext();
        else handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, dir, handleNext, handlePrev, finishTour]);

  if (!isOpen || !currentStep || !targetRect) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const pad = 6;
  const popoverWidth = Math.min(340, vw - 24);
  const estimatedPopoverHeight = 205;

  // Determine vertical placement (prefer below target, flip above if near bottom)
  const spaceBelow = vh - (targetRect.top + targetRect.height + pad);
  const placeAbove = spaceBelow < estimatedPopoverHeight && targetRect.top > estimatedPopoverHeight;

  const topPos = placeAbove
    ? Math.max(12, targetRect.top - estimatedPopoverHeight - pad - 8)
    : Math.min(vh - estimatedPopoverHeight - 12, targetRect.top + targetRect.height + pad + 10);

  // Horizontal placement clamped inside viewport
  const targetCenter = targetRect.left + targetRect.width / 2;
  const rawLeft = targetCenter - popoverWidth / 2;
  const leftPos = Math.max(12, Math.min(vw - popoverWidth - 12, rawLeft));

  // Arrow horizontal offset relative to popover
  const arrowLeft = Math.max(18, Math.min(popoverWidth - 26, targetCenter - leftPos - 6));

  const isLast = stepIndex === visibleSteps.length - 1;

  return (
    <div
      className="fixed inset-0 z-[70] pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label={currentStep.title[lang]}
    >
      {/* Backdrop click to skip */}
      <div
        className="fixed inset-0 bg-slate-950/55 transition-opacity duration-200"
        onClick={finishTour}
      />

      {/* Spotlight Cutout Ring */}
      <div
        className="fixed rounded-2xl pointer-events-none transition-all duration-200 ease-out ring-2 ring-[#FFC220] shadow-[0_0_0_9999px_rgba(2,6,23,0.55)]"
        style={{
          top: Math.max(2, targetRect.top - pad),
          left: Math.max(2, targetRect.left - pad),
          width: targetRect.width + pad * 2,
          height: targetRect.height + pad * 2,
        }}
      />

      {/* Popover Card */}
      <div
        dir={dir}
        className="fixed bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 sm:p-5 transition-all duration-200 ease-out"
        style={{
          top: topPos,
          left: leftPos,
          width: popoverWidth,
        }}
      >
        {/* Pointer Arrow */}
        <div
          className={`absolute w-3 h-3 bg-white border-slate-200 rotate-45 ${
            placeAbove ? '-bottom-1.5 border-r border-b' : '-top-1.5 border-l border-t'
          }`}
          style={{ left: arrowLeft }}
        />

        {/* Header Row */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0071DC] border border-blue-200">
            <i className="fa-solid fa-route text-[10px]" />
            <span>
              {stepIndex + 1} / {visibleSteps.length}
            </span>
          </span>

          <button
            type="button"
            onClick={finishTour}
            className="text-xs text-slate-400 hover:text-slate-700 font-semibold transition-colors cursor-pointer"
          >
            {isAr ? 'تخطي' : 'Skip'}
          </button>
        </div>

        {/* Title & Description */}
        <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
          {currentStep.title[lang]}
        </h4>
        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
          {currentStep.description[lang]}
        </p>

        {/* Controls */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handlePrev}
            disabled={stepIndex === 0}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer flex items-center gap-1"
          >
            <i className={`fa-solid ${isAr ? 'fa-chevron-right' : 'fa-chevron-left'} text-[10px]`} />
            <span>{isAr ? 'السابق' : 'Previous'}</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="px-4 py-1.5 rounded-full bg-[#0071DC] hover:bg-[#004F9A] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <span>{isLast ? (isAr ? 'إنهاء' : 'Finish') : isAr ? 'التالي' : 'Next'}</span>
            {!isLast && (
              <i className={`fa-solid ${isAr ? 'fa-chevron-left' : 'fa-chevron-right'} text-[10px]`} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
