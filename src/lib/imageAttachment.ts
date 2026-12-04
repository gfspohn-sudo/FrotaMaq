export const MAX_IMAGE_EDGE = 800
export const MAX_ATTACHMENTS = 4
export const ANEXOS_MARKER = '[[FROTAMAQ_ANEXOS]]'
const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-z0-9+/]+=*$/i

export function isImageFile(file: { type?: string; name?: string }): boolean {
  if (file.type?.startsWith('image/')) return true
  return /\.(jpe?g|png|webp|gif)$/i.test(file.name ?? '')
}

export function computeTargetSize(width: number, height: number, maxEdge = MAX_IMAGE_EDGE) {
  const w = Math.max(1, width)
  const h = Math.max(1, height)
  if (w <= maxEdge && h <= maxEdge) return { width: w, height: h }
  if (w >= h) {
    return { width: maxEdge, height: Math.max(1, Math.round((h * maxEdge) / w)) }
  }
  return { width: Math.max(1, Math.round((w * maxEdge) / h)), height: maxEdge }
}

export function isAllowedDataImage(value: string): boolean {
  const trimmed = value.trim()
  if (!DATA_IMAGE_RE.test(trimmed)) return false
  return trimmed.length < 900_000
}

/** Aceita https absoluto ou data URL de imagem comprimida (fallback sem Storage). */
export function isSafeMediaSrc(value: string | null | undefined): string | null {
  if (!value?.trim()) return null
  const trimmed = value.trim()
  if (trimmed.startsWith('data:image/')) {
    return isAllowedDataImage(trimmed) ? trimmed : null
  }
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:') return null
    return url.href
  } catch {
    return null
  }
}

export function sanitizeAttachmentList(values: unknown): string[] {
  if (!Array.isArray(values)) return []
  const unique: string[] = []
  for (const item of values) {
    if (typeof item !== 'string') continue
    const safe = isSafeMediaSrc(item)
    if (safe && !unique.includes(safe)) unique.push(safe)
    if (unique.length >= MAX_ATTACHMENTS) break
  }
  return unique
}

export function embedAnexosInObservacao(observacao: string | null | undefined, anexos: string[]): string | null {
  const clean = (observacao ?? '').replace(new RegExp(`\\n?${escapeRegExp(ANEXOS_MARKER)}.*$`, 's'), '').trim()
  const safe = sanitizeAttachmentList(anexos)
  if (safe.length === 0) return clean || null
  return `${clean ? `${clean}\n\n` : ''}${ANEXOS_MARKER}${JSON.stringify(safe)}`
}

export function extractAnexosFromObservacao(observacao: string | null | undefined): {
  observacao: string | null
  anexos: string[]
} {
  if (!observacao) return { observacao: null, anexos: [] }
  const index = observacao.indexOf(ANEXOS_MARKER)
  if (index < 0) return { observacao, anexos: [] }
  const note = observacao.slice(0, index).trim() || null
  const raw = observacao.slice(index + ANEXOS_MARKER.length).trim()
  try {
    return { observacao: note, anexos: sanitizeAttachmentList(JSON.parse(raw)) }
  } catch {
    return { observacao: note, anexos: [] }
  }
}

export async function compressImageFile(file: File, maxEdge = MAX_IMAGE_EDGE): Promise<string> {
  if (!isImageFile(file)) {
    throw new Error('Selecione um arquivo de imagem (JPG, PNG, WEBP ou GIF).')
  }

  const dataUrl = await readFileAsDataUrl(file)
  return resizeDataUrl(dataUrl, maxEdge)
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Não foi possível ler a imagem.'))
    }
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<{ width: number; height: number; image: CanvasImageSource }> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height, image })
    image.onerror = () => reject(new Error('Imagem inválida ou corrompida.'))
    image.src = src
  })
}

async function resizeDataUrl(dataUrl: string, maxEdge: number): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return dataUrl
  }

  const { width, height, image } = await loadImage(dataUrl)
  const target = computeTargetSize(width, height, maxEdge)
  const canvas = document.createElement('canvas')
  canvas.width = target.width
  canvas.height = target.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return dataUrl
  ctx.drawImage(image, 0, 0, target.width, target.height)
  const compressed = canvas.toDataURL('image/jpeg', 0.72)
  return compressed.length > 900_000 ? canvas.toDataURL('image/jpeg', 0.55) : compressed
}
