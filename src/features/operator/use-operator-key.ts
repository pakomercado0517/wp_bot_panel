import { useContext } from 'react'
import {
  OperatorKeyContext,
  type OperatorKeyContextValue,
} from '@/features/operator/operator-key-context'

export function useOperatorKey(): OperatorKeyContextValue {
  const value = useContext(OperatorKeyContext)
  if (!value) {
    throw new Error('useOperatorKey debe usarse dentro de OperatorGate')
  }
  return value
}
