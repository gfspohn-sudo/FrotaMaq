import { useState } from 'react'
import { Smartphone, Share, PlusSquare } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { usePwaInstall } from '@/hooks/usePwaInstall'

interface PwaInstallButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  className?: string
  compact?: boolean
}

export function PwaInstallButton({
  variant = 'secondary',
  size = 'md',
  className = '',
  compact = false,
}: PwaInstallButtonProps) {
  const { visible, ios, canPrompt, promptInstall } = usePwaInstall()
  const [iosOpen, setIosOpen] = useState(false)
  const [fallbackOpen, setFallbackOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!visible) return null

  async function handleClick() {
    if (ios) {
      setIosOpen(true)
      return
    }
    if (canPrompt) {
      setBusy(true)
      try {
        const outcome = await promptInstall()
        if (outcome === 'unavailable') setFallbackOpen(true)
      } finally {
        setBusy(false)
      }
      return
    }
    setFallbackOpen(true)
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        loading={busy}
        onClick={handleClick}
        aria-label="Instalar App no Celular"
      >
        <Smartphone className="h-4 w-4" />
        {compact ? 'Instalar App' : 'Instalar App no Celular'}
      </Button>

      <Modal
        isOpen={iosOpen}
        onClose={() => setIosOpen(false)}
        title="Instalar no iPhone / iPad"
        description="O Safari não permite instalar automaticamente. Siga os 2 passos:"
      >
        <ol className="space-y-4 text-sm text-fg">
          <li className="flex gap-3 rounded-xl border border-border bg-surface-muted/60 p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-action/15 text-action">
              <Share className="h-4 w-4" />
            </span>
            <p>
              <strong className="font-semibold">1.</strong> Toque no ícone{' '}
              <strong>Compartilhar</strong> na barra inferior do Safari.
            </p>
          </li>
          <li className="flex gap-3 rounded-xl border border-border bg-surface-muted/60 p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-action/15 text-action">
              <PlusSquare className="h-4 w-4" />
            </span>
            <p>
              <strong className="font-semibold">2.</strong> Escolha{' '}
              <strong>Adicionar à Tela de Início</strong> e confirme.
            </p>
          </li>
        </ol>
        <Button type="button" className="mt-5 w-full" onClick={() => setIosOpen(false)}>
          Entendi
        </Button>
      </Modal>

      <Modal
        isOpen={fallbackOpen}
        onClose={() => setFallbackOpen(false)}
        title="Instalar o FrotaMaq"
        description="Use o menu do navegador para adicionar o app à tela inicial."
      >
        <ul className="space-y-2 text-sm text-fg">
          <li>Chrome / Edge no Android ou no computador: menu ⋮ → <strong>Instalar aplicativo</strong>.</li>
          <li>Depois o atalho abre o FrotaMaq em tela cheia, como um app nativo.</li>
        </ul>
        <Button type="button" className="mt-5 w-full" onClick={() => setFallbackOpen(false)}>
          Fechar
        </Button>
      </Modal>
    </>
  )
}
