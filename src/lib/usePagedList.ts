import { useEffect, useState } from 'react'

const DEFAULT_PAGE_SIZE = 20

/**
 * Progressive disclosure for long movement lists.
 * Resets to the first page whenever `resetKey` changes (month, filters, entity id, …).
 */
export function usePagedList(resetKey: unknown, pageSize = DEFAULT_PAGE_SIZE) {
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    setShowAll(false)
  }, [resetKey])

  function visibleSlice<T>(items: T[]): T[] {
    return showAll ? items : items.slice(0, pageSize)
  }

  return {
    pageSize,
    showAll,
    setShowAll,
    visibleSlice,
    hasMore: (total: number) => !showAll && total > pageSize,
  }
}
