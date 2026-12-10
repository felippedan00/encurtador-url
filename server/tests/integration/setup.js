import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from '../../db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const schemaPath = path.join(__dirname, '../../schema.sql')

export async function setupSchema() {
  const schema = readFileSync(schemaPath, 'utf-8')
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
    await pool.query(statement)
  }
}

export async function clearUrls() {
  await pool.query('DELETE FROM urls')
}
