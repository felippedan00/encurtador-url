import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app.js'
import { pool } from '../../db.js'
import { clearUrls, setupSchema } from './setup.js'

const app = createApp()

beforeAll(async () => {
  await setupSchema()
})

beforeEach(async () => {
  await clearUrls()
})

afterAll(async () => {
  await pool.end()
})

describe('POST /api/urls (integração com MySQL real)', () => {
  it('cria e persiste uma nova URL no banco', async () => {
    const response = await request(app)
      .post('/api/urls')
      .send({ url: 'https://example.com/integration' })

    expect(response.status).toBe(201)
    expect(response.body.shortCode).toHaveLength(7)

    const [rows] = await pool.query(
      'SELECT original_url FROM urls WHERE short_code = ?',
      [response.body.shortCode],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].original_url).toBe('https://example.com/integration')
  })

  it('retorna o mesmo shortCode ao encurtar a mesma URL duas vezes', async () => {
    const first = await request(app)
      .post('/api/urls')
      .send({ url: 'https://example.com/repeat' })

    const second = await request(app)
      .post('/api/urls')
      .send({ url: 'https://example.com/repeat' })

    expect(second.body.shortCode).toBe(first.body.shortCode)

    const [rows] = await pool.query(
      'SELECT COUNT(*) AS total FROM urls WHERE original_url = ?',
      ['https://example.com/repeat'],
    )
    expect(rows[0].total).toBe(1)
  })
})

describe('GET /:code (integração com MySQL real)', () => {
  it('redireciona para a URL original e incrementa access_count no banco', async () => {
    const created = await request(app)
      .post('/api/urls')
      .send({ url: 'https://example.com/redirect' })

    const response = await request(app).get(`/${created.body.shortCode}`)

    expect(response.status).toBe(302)
    expect(response.headers.location).toBe('https://example.com/redirect')

    const [rows] = await pool.query(
      'SELECT access_count FROM urls WHERE short_code = ?',
      [created.body.shortCode],
    )
    expect(rows[0].access_count).toBe(1)
  })
})

describe('DELETE /api/urls/:id (integração com MySQL real)', () => {
  it('remove a URL do banco de dados', async () => {
    const created = await request(app)
      .post('/api/urls')
      .send({ url: 'https://example.com/delete' })

    const [rows] = await pool.query(
      'SELECT id FROM urls WHERE short_code = ?',
      [created.body.shortCode],
    )
    const id = rows[0].id

    const response = await request(app).delete(`/api/urls/${id}`)
    expect(response.status).toBe(204)

    const [remaining] = await pool.query('SELECT id FROM urls WHERE id = ?', [
      id,
    ])
    expect(remaining).toHaveLength(0)
  })
})
