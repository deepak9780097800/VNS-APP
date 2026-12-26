import { useEffect, useState } from 'react';

/**
 * Delay propagating rapidly changing string inputs by `delayMs` (default 300ms),
 * while resetting immediately to '' when the value becomes empty/blank.
 */
export function useDebouncedValue(value: string, delayMs = 300): string {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    if (value.trim() === '') {
      setDebounced('');
      return;
    }

    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return value.trim() === '' ? '' : debounced;
}
