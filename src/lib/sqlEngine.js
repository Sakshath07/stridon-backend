// src/lib/sqlEngine.js — real, in-browser SQL execution via sql.js (a WASM
// build of SQLite). No server round-trip, no API cost: the student's query
// runs against an actual database and the result is compared to a reference
// query's result, so validation is genuine rather than a text/keyword match.
import initSqlJs from 'sql.js'
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url'

let SQLPromise = null
function ensureSQL() {
  if (!SQLPromise) SQLPromise = initSqlJs({ locateFile: () => sqlWasmUrl })
  return SQLPromise
}

/** Fresh in-memory database, seeded from schemaSQL — call once per run so no
 * exercise's writes (a future INSERT/UPDATE lesson) can leak into another. */
export async function createDatabase(schemaSQL) {
  const SQL = await ensureSQL()
  const db = new SQL.Database()
  db.run(schemaSQL)
  return db
}

/** Runs one query, returning { columns, rows } (rows = array of value arrays)
 * or throwing the real SQLite error message on invalid SQL. */
export function runQuery(db, query) {
  const trimmed = query.trim()
  if (!trimmed) throw new Error('Write a query first.')
  const result = db.exec(trimmed)
  if (result.length === 0) return { columns: [], rows: [] }
  const { columns, values } = result[0]
  return { columns, rows: values }
}

/** Value-based comparison (stringified, order-independent across rows) —
 * a differently-written-but-equivalent query still passes; genuinely wrong
 * data doesn't, regardless of how plausible the query text looks. */
export function resultsMatch(a, b) {
  if (a.rows.length !== b.rows.length) return false
  const normalize = (rows) => rows.map(r => r.map(v => String(v)).join('')).sort()
  const na = normalize(a.rows), nb = normalize(b.rows)
  return na.length === nb.length && na.every((v, i) => v === nb[i])
}

/** Runs the student's query and the lesson's reference query against two
 * fresh, identically-seeded databases, and reports whether they match. */
export async function checkExercise(schemaSQL, studentQuery, referenceQuery) {
  const [studentDb, refDb] = await Promise.all([createDatabase(schemaSQL), createDatabase(schemaSQL)])
  try {
    const studentResult = runQuery(studentDb, studentQuery)
    const refResult = runQuery(refDb, referenceQuery)
    return { ok: true, correct: resultsMatch(studentResult, refResult), studentResult }
  } catch (err) {
    return { ok: false, error: err.message, studentResult: null }
  } finally {
    studentDb.close(); refDb.close()
  }
}
