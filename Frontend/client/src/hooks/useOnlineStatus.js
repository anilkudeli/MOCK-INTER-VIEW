import { useEffect, useState } from 'react'

function readOnlineStatus() {
  return typeof navigator === 'undefined' || navigator.onLine
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(readOnlineStatus)

  useEffect(() => {
    const updateStatus = () => setOnline(readOnlineStatus())
    window.addEventListener('online', updateStatus)
    window.addEventListener('offline', updateStatus)
    return () => {
      window.removeEventListener('online', updateStatus)
      window.removeEventListener('offline', updateStatus)
    }
  }, [])

  return online
}
