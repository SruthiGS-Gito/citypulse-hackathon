/**
 * "A bottom sheet is open": set by MFE screens (e.g. the Explore place sheet on phones), read by
 * the shell so floating buttons never cover the sheet. MFEs stay decoupled from the shell.
 */
import { useEffect, useState } from 'react';

let open = 0;
const listeners = new Set<(n: number) => void>();
const emit = () => listeners.forEach((l) => l(open));

/** Call while a sheet is visible: `useSheet(isVisible)`. */
export function useSheet(visible: boolean) {
  useEffect(() => {
    if (!visible) return;
    open += 1;
    emit();
    return () => {
      open -= 1;
      emit();
    };
  }, [visible]);
}

/** True while any sheet is open. */
export function useSheetOpen(): boolean {
  const [n, setN] = useState(open);
  useEffect(() => {
    listeners.add(setN);
    setN(open);
    return () => {
      listeners.delete(setN);
    };
  }, []);
  return n > 0;
}
