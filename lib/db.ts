import mysql from "mysql2/promise";

// ─── Connection Pool ──────────────────────────────────────────────────────────
declare global {
  // eslint-disable-next-line no-var
  var __mysqlPool: mysql.Pool | undefined;
}

function createPool(): mysql.Pool {
  const host     = process.env.DB_HOST     || "localhost";
  const port     = parseInt(process.env.DB_PORT || "3306", 10);
  const user     = process.env.DB_USER     || "root";
  const password = process.env.DB_PASSWORD || "";
  const database = process.env.DB_NAME     || "crypto_exchange";
  const ssl      = process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined;

  if (!process.env.DB_HOST) {
    console.warn("[DB] DB_HOST not set — using localhost");
  }

  return mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    ssl,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: "+00:00",
    dateStrings: false,
    multipleStatements: false,
  });
}

export function getPool(): mysql.Pool {
  if (!global.__mysqlPool) global.__mysqlPool = createPool();
  return global.__mysqlPool;
}

// ─── Query helpers ────────────────────────────────────────────────────────────

/** Run a SELECT and return rows typed as T[] */
export async function query<T = Record<string, unknown>>(
  sql: string,
  params?: (string | number | boolean | null)[]
): Promise<T[]> {
  const pool = getPool();
  const [rows] = await pool.execute(sql, params);
  return rows as T[];
}

/** Run an INSERT / UPDATE / DELETE and return the result metadata */
export async function execute(
  sql: string,
  params?: (string | number | boolean | null)[]
): Promise<mysql.ResultSetHeader> {
  const pool = getPool();
  const [result] = await pool.execute(sql, params);
  return result as mysql.ResultSetHeader;
}

/**
 * Convert an ISO 8601 string or Date to MySQL DATETIME format.
 * '2026-03-17T16:46:32.661Z' -> '2026-03-17 16:46:32'
 */
export function toMySQLDatetime(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return d.toISOString().slice(0, 19).replace("T", " ");
}

/** Test the connection — used in health checks */
export async function testConnection(): Promise<boolean> {
  try {
    await query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}









// import mysql from "mysql2/promise";

// // ─── Connection Pool ──────────────────────────────────────────────────────────
// // Single pool instance reused across all API route invocations.
// // In Next.js dev mode, hot-reload creates new modules, so we attach
// // the pool to the global object to prevent exhausting connections.

// declare global {
//   // eslint-disable-next-line no-var
//   var __mysqlPool: mysql.Pool | undefined;
// }

// function createPool(): mysql.Pool {
//   const host     = process.env.DB_HOST     || "localhost";
//   const port     = parseInt(process.env.DB_PORT || "3306", 10);
//   const user     = process.env.DB_USER     || "root";
//   const password = process.env.DB_PASSWORD || "";
//   const database = process.env.DB_NAME     || "crypto_exchange";
//   const ssl      = process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined;

//   if (!process.env.DB_HOST) {
//     console.warn("[DB] DB_HOST not set — using localhost");
//   }

//   return mysql.createPool({
//     host,
//     port,
//     user,
//     password,
//     database,
//     ssl,
//     waitForConnections: true,
//     connectionLimit: 10,
//     queueLimit: 0,
//     timezone: "+00:00",          // store/read all timestamps as UTC
//     dateStrings: false,           // return Date objects
//     multipleStatements: false,    // security: prevent stacked queries
//   });
// }

// export function getPool(): mysql.Pool {
//   if (process.env.NODE_ENV === "development") {
//     if (!global.__mysqlPool) global.__mysqlPool = createPool();
//     return global.__mysqlPool;
//   }
//   // Production: create once per module (serverless cold start)
//   if (!global.__mysqlPool) global.__mysqlPool = createPool();
//   return global.__mysqlPool;
// }

// // ─── Query helpers ────────────────────────────────────────────────────────────

// /** Run a SELECT and return rows typed as T[] */
// export async function query<T = Record<string, unknown>>(
//   sql: string,
//   params?: mysql.QueryOptions["values"]
// ): Promise<T[]> {
//   const pool = getPool();
//   const [rows] = await pool.execute(sql, params);
//   return rows as T[];
// }

// /** Run an INSERT / UPDATE / DELETE and return the result metadata */
// export async function execute(
//   sql: string,
//   params?: mysql.QueryOptions["values"]
// ): Promise<mysql.ResultSetHeader> {
//   const pool = getPool();
//   const [result] = await pool.execute(sql, params);
//   return result as mysql.ResultSetHeader;
// }

// /**
//  * Convert an ISO 8601 string or Date to MySQL DATETIME format.
//  * MySQL DATETIME columns reject the 'Z' suffix and 'T' separator.
//  * '2026-03-17T16:46:32.661Z' → '2026-03-17 16:46:32'
//  */
// export function toMySQLDatetime(isoOrDate: string | Date): string {
//   const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
//   // toISOString gives 'YYYY-MM-DDTHH:mm:ss.mssZ' — strip to 'YYYY-MM-DD HH:mm:ss'
//   return d.toISOString().slice(0, 19).replace("T", " ");
// }

// /** Test the connection — used in health checks */
// export async function testConnection(): Promise<boolean> {
//   try {
//     await query("SELECT 1");
//     return true;
//   } catch {
//     return false;
//   }
// }



// import mysql from "mysql2/promise";

// // ─── Connection Pool ──────────────────────────────────────────────────────────
// // Single pool instance reused across all API route invocations.
// // In Next.js dev mode, hot-reload creates new modules, so we attach
// // the pool to the global object to prevent exhausting connections.

// declare global {
//   // eslint-disable-next-line no-var
//   var __mysqlPool: mysql.Pool | undefined;
// }

// function createPool(): mysql.Pool {
//   const host     = process.env.DB_HOST     || "localhost";
//   const port     = parseInt(process.env.DB_PORT || "3306", 10);
//   const user     = process.env.DB_USER     || "root";
//   const password = process.env.DB_PASSWORD || "";
//   const database = process.env.DB_NAME     || "crypto_exchange";
//   const ssl      = process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined;

//   if (!process.env.DB_HOST) {
//     console.warn("[DB] DB_HOST not set — using localhost");
//   }

//   return mysql.createPool({
//     host,
//     port,
//     user,
//     password,
//     database,
//     ssl,
//     waitForConnections: true,
//     connectionLimit: 10,
//     queueLimit: 0,
//     timezone: "+00:00",          // store/read all timestamps as UTC
//     dateStrings: false,           // return Date objects
//     multipleStatements: false,    // security: prevent stacked queries
//   });
// }

// export function getPool(): mysql.Pool {
//   if (process.env.NODE_ENV === "development") {
//     if (!global.__mysqlPool) global.__mysqlPool = createPool();
//     return global.__mysqlPool;
//   }
//   // Production: create once per module (serverless cold start)
//   if (!global.__mysqlPool) global.__mysqlPool = createPool();
//   return global.__mysqlPool;
// }

// // ─── Query helpers ────────────────────────────────────────────────────────────

// /** Run a SELECT and return rows typed as T[] */
// export async function query<T = Record<string, unknown>>(
//   sql: string,
//   params?: unknown[]
// ): Promise<T[]> {
//   const pool = getPool();
//   const [rows] = await pool.execute(sql, params);
//   return rows as T[];
// }

// /** Run an INSERT / UPDATE / DELETE and return the result metadata */
// export async function execute(
//   sql: string,
//   params?: unknown[]
// ): Promise<mysql.ResultSetHeader> {
//   const pool = getPool();
//   const [result] = await pool.execute(sql, params);
//   return result as mysql.ResultSetHeader;
// }

// /**
//  * Convert an ISO 8601 string or Date to MySQL DATETIME format.
//  * MySQL DATETIME columns reject the 'Z' suffix and 'T' separator.
//  * '2026-03-17T16:46:32.661Z' → '2026-03-17 16:46:32'
//  */
// export function toMySQLDatetime(isoOrDate: string | Date): string {
//   const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
//   // toISOString gives 'YYYY-MM-DDTHH:mm:ss.mssZ' — strip to 'YYYY-MM-DD HH:mm:ss'
//   return d.toISOString().slice(0, 19).replace("T", " ");
// }

// /** Test the connection — used in health checks */
// export async function testConnection(): Promise<boolean> {
//   try {
//     await query("SELECT 1");
//     return true;
//   } catch {
//     return false;
//   }
// }
