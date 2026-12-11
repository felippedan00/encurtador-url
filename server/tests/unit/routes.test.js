import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../db.js', () => ({
  pool: { query: vi.fn() },
}))

const { pool } = await import('../../db.js')
const { createApp } = await import('../../app.js')

const app = createApp()

beforeEach(() => {
  pool.query.mockReset()
})

describe('POST /api/urls', () => {
  it('retorna 400 quando a URL não é enviada', async () => {
    const response = await request(app).post('/api/urls').send({})
    expect(response.status).toBe(400)
    expect(pool.query).not.toHaveBeenCalled()
  })

  it('retorna 400 quando a URL é inválida', async () => {
    const response = await request(app)
      .post('/api/urls')
      .send({ url: 'não-é-url' })
    expect(response.status).toBe(400)
  })

  it('retorna o shortCode existente quando a URL já foi encurtada', async () => {
    pool.query.mockResolvedValueOnce([[{ short_code: 'abc1234' }]])

    const response = await request(app)
      .post('/api/urls')
      .send({ url: 'https://example.com' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ shortCode: 'abc1234' })
  })

  it('cria um novo shortCode quando a URL ainda não existe', async () => {
    pool.query
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([{ affectedRows: 1 }])

    const response = await request(app)
      .post('/api/urls')
      .send({ url: 'https://example.com/new' })

    expect(response.status).toBe(201)
    expect(response.body.shortCode).toHaveLength(7)
  })
})

describe('GET /api/urls/:id', () => {
  it('retorna 404 quando o id não existe', async () => {
    pool.query.mockResolvedValueOnce([[]])

    const response = await request(app).get('/api/urls/999')
    expect(response.status).toBe(404)
  })

  it('retorna a URL quando o id existe', async () => {
    const row = {
      id: 1,
      short_code: 'abc1234',
      original_url: 'https://example.com',
      access_count: 0,
    }
    pool.query.mockResolvedValueOnce([[row]])

    const response = await request(app).get('/api/urls/1')
    expect(response.status).toBe(200)
    expect(response.body).toEqual(row)
  })
})

describe('DELETE /api/urls/:id', () => {
  it('retorna 404 quando não encontra o registro para remover', async () => {
    pool.query.mockResolvedValueOnce([{ affectedRows: 0 }])

    const response = await request(app).delete('/api/urls/999')
    expect(response.status).toBe(404)
  })

  it('retorna 204 quando remove com sucesso', async () => {
    pool.query.mockResolvedValueOnce([{ affectedRows: 1 }])

    const response = await request(app).delete('/api/urls/1')
    expect(response.status).toBe(204)
  })
})

describe('GET /:code', () => {
  it('retorna 404 quando o código não existe', async () => {
    pool.query.mockResolvedValueOnce([[]])

    const response = await request(app).get('/naoexiste')
    expect(response.status).toBe(404)
  })

  it('redireciona para a URL original quando o código existe', async () => {
    pool.query
      .mockResolvedValueOnce([[{ original_url: 'https://example.com' }]])
      .mockResolvedValueOnce([{}])

    const response = await request(app).get('/abc1234')
    expect(response.status).toBe(302)
    expect(response.headers.location).toBe('https://example.com')
  })
})
