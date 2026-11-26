'use client';

import { useEffect, useRef, useState } from 'react';

const NON_KEYBOARD_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

function isEditableControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
    return !target.disabled;
  }
  if (target instanceof HTMLInputElement) {
    return !target.disabled && !target.readOnly && !NON_KEYBOARD_INPUT_TYPES.has(target.type);
  }
  return false;
}

/**
 * Tracks mobile/TMA input focus and visualViewport shrinkage so fixed bottom
 * navigation and floating triggers yield cleanly while a virtual keyboard is active,
 * and keeps `--vvh` synced with the active visual viewport height.
 */
export function useMobileKeyboardOpen(isTma = false): boolean {
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const blurTimerRef = useRef<number | null>(null);
  const baselineHeightRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isCompactViewport = () => isTma || window.innerWidth < 768;
    const getVisualHeight = () => {
      const tgHeight = (window as Window & { Telegram?: { WebApp?: { viewportHeight?: number } } }).Telegram?.WebApp
        ?.viewportHeight;
      return window.visualViewport?.height ?? tgHeight ?? window.innerHeight;
    };

    const syncViewportVar = () => {
      const currentHeight = getVisualHeight();
      if (currentHeight > 0) {
        document.documentElement.style.setProperty('--vvh', `${Math.round(currentHeight)}px`);
      }
      if (!isEditableControl(document.activeElement) && window.innerHeight >= baselineHeightRef.current) {
        baselineHeightRef.current = Math.max(window.innerHeight, currentHeight);
      }
      return currentHeight;
    };

    const updateState = () => {
      const currentHeight = syncViewportVar();
      if (!isCompactViewport()) {
        setKeyboardOpen(false);
        return;
      }

      const shrunkByKeyboard =
        baselineHeightRef.current > 0 && baselineHeightRef.current - currentHeight > 120;
      const focusedEditable = isEditableControl(document.activeElement);
      setKeyboardOpen(focusedEditable || shrunkByKeyboard);
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
      if (isCompactViewport() && isEditableControl(event.target)) {
        syncViewportVar();
        setKeyboardOpen(true);
      }
    };

    const handleFocusOut = () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      // Small grace period avoids UI flicker when moving directly between two inputs.
      blurTimerRef.current = window.setTimeout(() => {
        blurTimerRef.current = null;
        updateState();
      }, 120);
    };

    baselineHeightRef.current = Math.max(window.innerHeight, getVisualHeight());
    updateState();

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.addEventListener('resize', updateState);
    window.visualViewport?.addEventListener('resize', updateState);

    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('resize', updateState);
      window.visualViewport?.removeEventListener('resize', updateState);
      document.documentElement.style.removeProperty('--vvh');
    };
  }, [isTma]);

  return keyboardOpen;
}
