import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { persistImageAttachment } from '@/services/imageUpload'
import { MAX_ATTACHMENTS, isSafeMediaSrc } from '@/lib/imageAttachment'

interface ImageAttachmentFieldProps {
  label?: string
  hint?: string
  values: string[]
  onChange: (urls: string[]) => void
  pathPrefix: string
  max?: number
  disabled?: boolean
}

export function ImageAttachmentField({
  label = 'Imagens',
  hint = 'Foto da avaria, painel ou registro visual. Máx. 800px no fallback local.',
  values,
  onChange,
  pathPrefix,
  max = MAX_ATTACHMENTS,
  disabled = false,
}: ImageAttachmentFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<string | null>(null)
  const remaining = Math.max(0, max - values.length)

  async function handleFiles(fileList: FileList | null) {
    if (!fileList?.length || remaining === 0) return
    setError('')
    setBusy(true)
    const next = [...values]
    try {
      const files = Array.from(fileList).slice(0, remaining)
      for (const file of files) {
        const url = await persistImageAttachment(file, pathPrefix)
        if (isSafeMediaSrc(url) && !next.includes(url)) next.push(url)
      }
      onChange(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível anexar a imagem.')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-fg">{label}</p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || busy || remaining === 0}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus className="mr-1.5 h-4 w-4" />
          {busy ? 'Processando...' : 'Anexar'}
        </Button>
      </div>
      <p className="text-xs text-fg-muted">{hint}</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple={max > 1}
        className="hidden"
        onChange={e => handleFiles(e.target.files)}
      />

      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((src, index) => (
            <div key={`${src.slice(0, 24)}-${index}`} className="relative h-20 w-20">
              <button
                type="button"
                className="h-20 w-20 overflow-hidden rounded-lg border border-border bg-surface-muted"
                onClick={() => setPreview(src)}
                aria-label={`Ampliar imagem ${index + 1}`}
              >
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
              {!disabled && (
                <button
                  type="button"
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-navy-900 p-0.5 text-white shadow"
                  onClick={() => onChange(values.filter((_, i) => i !== index))}
                  aria-label={`Remover imagem ${index + 1}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}

      {preview && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center px-4" role="dialog" aria-modal="true">
          <button type="button" className="absolute inset-0 bg-slate-950/70" onClick={() => setPreview(null)} aria-label="Fechar prévia" />
          <div className="relative z-10 max-h-[90vh] w-full max-w-3xl">
            <img src={preview} alt="Anexo ampliado" className="max-h-[85vh] w-full rounded-xl object-contain" />
            <Button type="button" variant="secondary" className="mt-3 w-full" onClick={() => setPreview(null)}>
              Fechar
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export function ImageThumbnailGallery({
  urls,
  emptyLabel = 'Nenhuma imagem anexada.',
}: {
  urls?: string[] | null
  emptyLabel?: string
}) {
  const [preview, setPreview] = useState<string | null>(null)
  const safe = (urls ?? []).map(isSafeMediaSrc).filter((url): url is string => Boolean(url))

  if (safe.length === 0) {
    return <p className="text-sm text-fg-muted">{emptyLabel}</p>
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {safe.map((src, index) => (
          <button
            key={`${src.slice(0, 24)}-${index}`}
            type="button"
            className="h-20 w-20 overflow-hidden rounded-lg border border-border bg-surface-muted"
            onClick={() => setPreview(src)}
            aria-label={`Ampliar imagem ${index + 1}`}
          >
            <img src={src} alt="" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
      {preview && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center px-4" role="dialog" aria-modal="true">
          <button type="button" className="absolute inset-0 bg-slate-950/70" onClick={() => setPreview(null)} aria-label="Fechar prévia" />
          <div className="relative z-10 max-h-[90vh] w-full max-w-3xl">
            <img src={preview} alt="Anexo ampliado" className="max-h-[85vh] w-full rounded-xl object-contain" />
            <Button type="button" variant="secondary" className="mt-3 w-full" onClick={() => setPreview(null)}>
              Fechar
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
