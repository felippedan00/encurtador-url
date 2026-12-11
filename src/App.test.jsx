import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.jsx'

function mockFetch({ onPost } = {}) {
  global.fetch = vi.fn((url, options) => {
    if (options?.method === 'POST') {
      return onPost
        ? onPost()
        : Promise.resolve({
            ok: true,
            json: async () => ({ shortCode: 'abc1234' }),
          })
    }

    return Promise.resolve({ ok: true, json: async () => [] })
  })
}

beforeEach(() => {
  mockFetch()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('App', () => {
  it('renderiza os campos principais e o botão de encurtar', () => {
    render(<App />)

    expect(
      screen.getByPlaceholderText('Cole sua URL aqui'),
    ).toBeInTheDocument()
    expect(screen.getByPlaceholderText('URL encurtada')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Encurtar' }),
    ).toBeInTheDocument()
  })

  it('mostra mensagem de erro quando não consegue falar com o backend', async () => {
    mockFetch({ onPost: () => Promise.reject(new Error('network error')) })

    render(<App />)

    fireEvent.change(screen.getByPlaceholderText('Cole sua URL aqui'), {
      target: { value: 'https://example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Encurtar' }))

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText('URL encurtada'),
      ).toHaveValue('Não foi possível conectar ao servidor')
    })
  })

  it('desabilita o botão e mostra "Encurtando..." enquanto a requisição está pendente', async () => {
    let resolvePost
    mockFetch({
      onPost: () =>
        new Promise((resolve) => {
          resolvePost = resolve
        }),
    })

    render(<App />)

    fireEvent.change(screen.getByPlaceholderText('Cole sua URL aqui'), {
      target: { value: 'https://example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Encurtar' }))

    const button = await screen.findByRole('button', { name: 'Encurtando...' })
    expect(button).toBeDisabled()

    resolvePost({ ok: true, json: async () => ({ shortCode: 'abc1234' }) })
  })

  it('mostra a URL encurtada quando o backend responde com sucesso', async () => {
    render(<App />)

    fireEvent.change(screen.getByPlaceholderText('Cole sua URL aqui'), {
      target: { value: 'https://example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Encurtar' }))

    await waitFor(() => {
      expect(screen.getByPlaceholderText('URL encurtada')).toHaveValue(
        `${window.location.origin}/abc1234`,
      )
    })
  })
})
