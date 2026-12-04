import { sanitizeAttachmentList } from '@/lib/imageAttachment'

const STORAGE_PREFIX = 'frotamaq_attachments:'

export type AttachmentKind = 'veiculo' | 'manutencao'

function storage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

function key(kind: AttachmentKind, id: string): string {
  return `${STORAGE_PREFIX}${kind}:${id}`
}

export function readStoredAttachments(kind: AttachmentKind, id: string): string[] {
  if (!id) return []
  try {
    const raw = storage()?.getItem(key(kind, id))
    if (!raw) return []
    return sanitizeAttachmentList(JSON.parse(raw))
  } catch {
    return []
  }
}

export function writeStoredAttachments(kind: AttachmentKind, id: string, urls: string[]): void {
  if (!id) return
  const safe = sanitizeAttachmentList(urls)
  const bucket = storage()
  if (!bucket) return
  if (safe.length === 0) {
    bucket.removeItem(key(kind, id))
    return
  }
  bucket.setItem(key(kind, id), JSON.stringify(safe))
}

export function mergeAttachments(kind: AttachmentKind, id: string, fromDb: unknown): string[] {
  return sanitizeAttachmentList([
    ...(Array.isArray(fromDb) ? fromDb : fromDb ? [fromDb] : []),
    ...readStoredAttachments(kind, id),
  ])
}
