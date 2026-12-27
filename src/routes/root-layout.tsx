import { Outlet } from 'react-router'
import { AuthProvider } from '@/features/auth/auth-provider'

export function RootLayout() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}
