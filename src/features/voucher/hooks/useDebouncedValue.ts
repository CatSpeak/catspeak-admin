import { useEffect, useState } from "react"

/**
 * Returns `value` only after it has stayed unchanged for `delay` ms.
 * Used to debounce server-side search inputs instead of filtering on every keystroke.
 */
export function useDebouncedValue<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
