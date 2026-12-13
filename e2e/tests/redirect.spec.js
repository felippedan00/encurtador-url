import { expect, test } from '@playwright/test'

test('acessar a URL encurtada redireciona para a URL original', async ({ page, baseURL }) => {
  // Destino dentro da própria aplicação, pra não depender de internet no teste.
  const originalUrl = `${baseURL}/?destino=e2e-redirect-${Date.now()}`

  await page.goto('/')
  await page.getByPlaceholder('Cole sua URL aqui').fill(originalUrl)
  await page.getByRole('button', { name: 'Encurtar' }).click()

  const output = page.getByPlaceholder('URL encurtada')
  await expect(output).toHaveValue(new RegExp(`^${baseURL}/[A-Za-z0-9_-]{7}$`))
  const shortUrl = await output.inputValue()

  const response = await page.goto(shortUrl)

  expect(response.request().redirectedFrom()?.url()).toBe(shortUrl)
  await expect(page).toHaveURL(originalUrl)

  // O acesso foi contabilizado pelo backend.
  await page.goto('/')
  const item = page.getByRole('listitem').filter({ hasText: originalUrl })
  await expect(item).toContainText('1 acessos')
})
