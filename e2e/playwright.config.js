import { defineConfig, devices } from '@playwright/test'

// Banco usado pelos testes E2E. Os padrões batem com o serviço MySQL do CI e com
// o banco de teste local; qualquer um pode ser sobrescrito por variável de ambiente.
export const dbEnv = {
  DB_HOST: process.env.DB_HOST || '127.0.0.1',
  DB_PORT: process.env.DB_PORT || '3306',
  DB_USER: process.env.DB_USER || 'encurtador_test',
  DB_PASSWORD: process.env.DB_PASSWORD || 'encurtador_test_pw',
  DB_NAME: process.env.DB_NAME || 'encurtador_url_test',
}

const BACKEND_PORT = 3000
const FRONTEND_PORT = 4173

export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.js',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Caminhos fixos em e2e/ (relativos a este arquivo), usados no upload de artefato do CI.
  outputDir: './test-results',
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: './playwright-report' }]]
    : 'list',

  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  // Sobe a stack real: backend Express (ligado ao MySQL) + frontend buildado
  // servido pelo `vite preview`, que faz proxy de /api e dos short codes.
  webServer: [
    {
      command: 'npm start',
      cwd: '../server',
      // Espera só a porta abrir: o webServer sobe antes do globalSetup, então a
      // tabela `urls` ainda pode não existir e /api/urls responderia 500.
      port: BACKEND_PORT,
      env: { ...dbEnv, PORT: String(BACKEND_PORT) },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: `npm run build && npm run preview -- --port ${FRONTEND_PORT} --strictPort`,
      cwd: '..',
      url: `http://localhost:${FRONTEND_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})
