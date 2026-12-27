import { Outlet } from 'react-router'
import { OperatorGate } from '@/features/operator/operator-key'

export function OperatorLayout() {
  return (
    <OperatorGate>
      <Outlet />
    </OperatorGate>
  )
}
