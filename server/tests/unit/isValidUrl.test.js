import { describe, expect, it } from 'vitest'
import { isValidUrl } from '../../app.js'

describe('isValidUrl', () => {
  it('aceita URLs http válidas', () => {
    expect(isValidUrl('http://example.com')).toBe(true)
  })

  it('aceita URLs https válidas', () => {
    expect(isValidUrl('https://example.com/path?query=1')).toBe(true)
  })

  it('rejeita strings que não são URLs', () => {
    expect(isValidUrl('não é uma url')).toBe(false)
  })

  it('rejeita string vazia', () => {
    expect(isValidUrl('')).toBe(false)
  })

  it('rejeita protocolos diferentes de http/https', () => {
    expect(isValidUrl('ftp://example.com')).toBe(false)
  })

  it('rejeita protocolo javascript (evita XSS via redirect)', () => {
    expect(isValidUrl('javascript:alert(1)')).toBe(false)
  })
})
