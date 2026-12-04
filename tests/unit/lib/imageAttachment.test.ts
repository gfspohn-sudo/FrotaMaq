import { describe, expect, it, vi, afterEach } from 'vitest'
import {
  computeTargetSize,
  embedAnexosInObservacao,
  extractAnexosFromObservacao,
  isAllowedDataImage,
  isImageFile,
  isSafeMediaSrc,
  sanitizeAttachmentList,
} from '@/lib/imageAttachment'
import { mergeAttachments, readStoredAttachments, writeStoredAttachments } from '@/lib/attachmentStore'

describe('imageAttachment', () => {
  it('redimensiona mantendo o maior lado em 800px', () => {
    expect(computeTargetSize(1600, 900, 800)).toEqual({ width: 800, height: 450 })
    expect(computeTargetSize(600, 1200, 800)).toEqual({ width: 400, height: 800 })
    expect(computeTargetSize(400, 300, 800)).toEqual({ width: 400, height: 300 })
  })

  it('aceita https e data URL de imagem, rejeita javascript', () => {
    expect(isSafeMediaSrc('https://cdn.example.com/foto.jpg')).toBe('https://cdn.example.com/foto.jpg')
    expect(isSafeMediaSrc('data:image/jpeg;base64,abc123+/==')).toBe('data:image/jpeg;base64,abc123+/==')
    expect(isSafeMediaSrc('javascript:alert(1)')).toBeNull()
    expect(isSafeMediaSrc('http://inseguro.example.com/x.png')).toBeNull()
  })

  it('reconhece arquivos de imagem pelo tipo ou extensão', () => {
    expect(isImageFile({ type: 'image/jpeg', name: 'a.bin' })).toBe(true)
    expect(isImageFile({ type: 'text/plain', name: 'painel.png' })).toBe(true)
    expect(isImageFile({ type: 'application/pdf', name: 'doc.pdf' })).toBe(false)
  })

  it('embute e extrai anexos da observação sem perder o texto do usuário', () => {
    const urls = ['https://cdn.example.com/os.jpg']
    const packed = embedAnexosInObservacao('Troca do sensor', urls)
    expect(packed).toContain('Troca do sensor')
    const extracted = extractAnexosFromObservacao(packed)
    expect(extracted.observacao).toBe('Troca do sensor')
    expect(extracted.anexos).toEqual(urls)
  })

  it('filtra anexos inseguros', () => {
    expect(sanitizeAttachmentList(['javascript:alert(1)', 'https://ok.example.com/a.png'])).toEqual([
      'https://ok.example.com/a.png',
    ])
    expect(isAllowedDataImage('data:text/html;base64,aaaa')).toBe(false)
  })
})

describe('attachmentStore', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('grava e mescla anexos locais com os do banco', () => {
    const memory = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value) },
      removeItem: (key: string) => { memory.delete(key) },
    })

    writeStoredAttachments('veiculo', 'veh-1', ['https://cdn.example.com/local.png'])
    expect(readStoredAttachments('veiculo', 'veh-1')).toEqual(['https://cdn.example.com/local.png'])
    expect(mergeAttachments('veiculo', 'veh-1', ['https://cdn.example.com/db.png'])).toEqual([
      'https://cdn.example.com/db.png',
      'https://cdn.example.com/local.png',
    ])
  })
})
