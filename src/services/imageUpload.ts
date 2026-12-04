import { supabase } from '@/lib/supabase'
import { compressImageFile, isSafeMediaSrc } from '@/lib/imageAttachment'

const BUCKET = 'anexos'

function extensionFromType(type: string): string {
  if (type.includes('png')) return 'png'
  if (type.includes('webp')) return 'webp'
  if (type.includes('gif')) return 'gif'
  return 'jpg'
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, data] = dataUrl.split(',')
  const mime = /data:(.*?);base64/.exec(header ?? '')?.[1] ?? 'image/jpeg'
  const binary = atob(data ?? '')
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/**
 * Tenta o bucket do Supabase Storage. Se não existir, falhar permissão
 * ou a rede cair, devolve data URL comprimida (máx. 800px) para persistir localmente.
 */
export async function persistImageAttachment(file: File, pathPrefix: string): Promise<string> {
  const compressed = await compressImageFile(file)

  try {
    const blob = dataUrlToBlob(compressed)
    const ext = extensionFromType(blob.type)
    const path = `${pathPrefix.replace(/^\/|\/$/g, '')}/${crypto.randomUUID?.() ?? Date.now()}.${ext}`
    const { data, error } = await supabase.storage.from(BUCKET).upload(path, blob, {
      contentType: blob.type,
      upsert: true,
    })
    if (error || !data?.path) return compressed
    const { data: published } = supabase.storage.from(BUCKET).getPublicUrl(data.path)
    return isSafeMediaSrc(published?.publicUrl) ?? compressed
  } catch {
    return compressed
  }
}
