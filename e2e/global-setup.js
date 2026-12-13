import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { dbEnv } from './playwright.config.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const serverDir = path.join(__dirname, '../server')

// mysql2 é dependência do backend; reaproveitamos a instalação de server/.
const require = createRequire(path.join(serverDir, 'package.json'))
const mysql = require('mysql2/promise')

// Garante que a tabela `urls` existe (mesmo schema do backend) e começa vazia.
export default async function globalSetup() {
  const connection = await mysql.createConnection({
    host: dbEnv.DB_HOST,
    port: Number(dbEnv.DB_PORT),
    user: dbEnv.DB_USER,
    password: dbEnv.DB_PASSWORD,
    database: dbEnv.DB_NAME,
  })

  try {
    const schema = readFileSync(path.join(serverDir, 'schema.sql'), 'utf-8')
    const statements = schema
      .split(';')
      .map((statement) => statement.trim())
      .filter(
        (statement) =>
          statement.length > 0 &&
          !/^CREATE DATABASE/i.test(statement) &&
          !/^USE /i.test(statement),
      )

    for (const statement of statements) {
      await connection.query(statement)
    }

    await connection.query('DELETE FROM urls')
  } finally {
    await connection.end()
  }
}
