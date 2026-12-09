import { Outlet } from 'react-router'
import { AuthProvider } from '@/features/auth/auth-context'

export function RootLayout() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}
