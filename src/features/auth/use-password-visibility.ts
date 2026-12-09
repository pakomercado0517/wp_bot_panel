import { useState } from 'react'

export function usePasswordVisibility(initialVisible = false) {
  const [visible, setVisible] = useState(initialVisible)

  return {
    visible,
    inputType: (visible ? 'text' : 'password') as 'text' | 'password',
    toggle: () => setVisible((current) => !current),
  }
}
