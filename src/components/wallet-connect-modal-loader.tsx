'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'

const WalletConnectModal = dynamic(
  () => import('./wallet-connect-modal').then((module) => module.WalletConnectModal),
  { ssr: false },
)

export function WalletConnectModalLoader() {
  const [requested, setRequested] = useState(false)

  useEffect(() => {
    const open = () => setRequested(true)
    window.addEventListener('openWalletModal', open)
    return () => window.removeEventListener('openWalletModal', open)
  }, [])

  return requested ? <WalletConnectModal initiallyOpen /> : null
}
