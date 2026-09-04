import { useState } from 'react'

export type CardsView = 'plastic' | 'list'

const KEY = 'bolsillo.cardsView'

function read(): CardsView {
  try {
    return localStorage.getItem(KEY) === 'list' ? 'list' : 'plastic'
  } catch {
    return 'plastic'
  }
}

/** Persists cards layout preference (plastic faces vs compact rows). */
export function useCardsView() {
  const [view, setViewState] = useState<CardsView>(read)

  function setView(next: CardsView) {
    setViewState(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* ignore quota / private mode */
    }
  }

  return [view, setView] as const
}
