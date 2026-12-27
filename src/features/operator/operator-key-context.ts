import { createContext } from 'react'

export type OperatorKeyContextValue = {
  operatorKey: string
  rejectOperatorKey: () => void
}

export const OperatorKeyContext = createContext<OperatorKeyContextValue | null>(
  null,
)
