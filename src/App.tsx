import { RouterProvider } from 'react-router'
import { PwaUpdateBanner } from '@/components/pwa-update-banner'
import { router } from '@/routes'

export default function App() {
  return (
    <>
      <RouterProvider router={router} />
      <PwaUpdateBanner />
    </>
  )
}
