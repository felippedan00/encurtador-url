import { expect, test } from '@playwright/test'

test('encurta uma URL e mostra o resultado na lista', async ({ page, baseURL }) => {
  const originalUrl = `https://example.com/e2e-encurtar-${Date.now()}`

  await page.goto('/')

  await page.getByPlaceholder('Cole sua URL aqui').fill(originalUrl)
  await page.getByRole('button', { name: 'Encurtar' }).click()

  const shortUrlPattern = new RegExp(`^${baseURL}/[A-Za-z0-9_-]{7}$`)
  const output = page.getByPlaceholder('URL encurtada')
  await expect(output).toHaveValue(shortUrlPattern)
  const shortUrl = await output.inputValue()

  await expect(page.getByRole('button', { name: 'Copiar' })).toBeVisible()

  const item = page.getByRole('listitem').filter({ hasText: originalUrl })
  await expect(item).toHaveCount(1)
  await expect(item).toContainText(shortUrl)
  await expect(item).toContainText('0 acessos')
})
