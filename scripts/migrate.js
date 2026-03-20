#!/usr/bin/env node
/**
 * scripts/migrate.js
 * Run: npm run db:migrate
 */

const fs   = require("fs");
const path = require("path");

// Load .env.local manually — works regardless of how the script is called
const envPath = path.resolve(__dirname, "../.env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) process.env[key] = val;
  }
  console.log("✓ Loaded .env.local");
} else {
  console.warn("⚠ .env.local not found — using environment variables");
}

const mysql  = require("mysql2/promise");
const DB_NAME = process.env.DB_NAME || "crypto_exchange";

const config = {
  host:     process.env.DB_HOST     || "localhost",
  port:     parseInt(process.env.DB_PORT || "3306"),
  user:     process.env.DB_USER     || "root",
  password: process.env.DB_PASSWORD || "",
  multipleStatements: true,
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS orders (
  order_id        VARCHAR(20)     NOT NULL PRIMARY KEY,
  type            ENUM('buy','sell') NOT NULL,
  crypto          ENUM('BTC','USDT','ETH') NOT NULL,
  crypto_amount   DECIMAL(18,8)   NOT NULL,
  inr_amount      DECIMAL(18,2)   NOT NULL,
  rate            DECIMAL(18,2)   NOT NULL,
  network         ENUM('BTC','TRC20','ERC20','BEP20') NOT NULL,
  status          ENUM('pending','processing','completed','rejected') NOT NULL DEFAULT 'pending',
  name            VARCHAR(200)    NOT NULL,
  email           VARCHAR(200)    NOT NULL,
  mobile          VARCHAR(15)     NOT NULL,
  tx_id           VARCHAR(200)    NOT NULL,
  wallet_address  TEXT            DEFAULT NULL,
  screenshot_url  LONGTEXT        DEFAULT NULL,
  bank_name       VARCHAR(200)    DEFAULT NULL,
  account_number  VARCHAR(50)     DEFAULT NULL,
  ifsc            VARCHAR(20)     DEFAULT NULL,
  upi_id          VARCHAR(100)    DEFAULT NULL,
  admin_message   TEXT            DEFAULT NULL,
  admin_tx_id     VARCHAR(200)    DEFAULT NULL,
  admin_screenshot LONGTEXT       DEFAULT NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_status     (status),
  INDEX idx_type       (type),
  INDEX idx_email      (email),
  INDEX idx_created_at (created_at),
  UNIQUE INDEX idx_tx_id (tx_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  key_name   VARCHAR(50)   NOT NULL PRIMARY KEY,
  value      VARCHAR(500)  NOT NULL,
  updated_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wallets (
  id          VARCHAR(30)   NOT NULL PRIMARY KEY,
  crypto      ENUM('BTC','USDT','ETH') NOT NULL,
  network     ENUM('BTC','TRC20','ERC20','BEP20') NOT NULL,
  address     TEXT          NOT NULL,
  label       VARCHAR(100)  NOT NULL DEFAULT '',
  is_active   TINYINT(1)    NOT NULL DEFAULT 1,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_crypto_network (crypto, network),
  INDEX idx_is_active      (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bank_details (
  id              VARCHAR(30)   NOT NULL PRIMARY KEY,
  bank_name       VARCHAR(200)  NOT NULL,
  account_holder  VARCHAR(200)  NOT NULL DEFAULT '',
  account_number  VARCHAR(50)   NOT NULL,
  ifsc            VARCHAR(20)   NOT NULL,
  upi_id          VARCHAR(100)  NOT NULL DEFAULT '',
  upi_name        VARCHAR(200)  NOT NULL DEFAULT '',
  is_active       TINYINT(1)    NOT NULL DEFAULT 1,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tickets (
  id          VARCHAR(30)   NOT NULL PRIMARY KEY,
  order_id    VARCHAR(20)   NOT NULL,
  sender      ENUM('user','admin') NOT NULL,
  message     TEXT          NOT NULL,
  is_read     TINYINT(1)    NOT NULL DEFAULT 0,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_order_id (order_id),
  INDEX idx_is_read  (is_read),
  CONSTRAINT fk_ticket_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

async function migrate() {
  let conn;
  try {
    console.log(`\n🔌 Connecting to MySQL at ${config.host}:${config.port} as '${config.user}'...`);
    conn = await mysql.createConnection(config);

    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log(`✅ Database '${DB_NAME}' ready`);

    await conn.query(`USE \`${DB_NAME}\``);

    console.log("📋 Creating tables...");
    await conn.query(SCHEMA);

    const [tables] = await conn.query("SHOW TABLES");
    console.log("✅ Tables created:");
    tables.forEach(t => console.log(`   • ${Object.values(t)[0]}`));

    console.log("\n🎉 Migration complete! Run  npm run db:seed  to add default data.\n");
  } catch (err) {
    console.error("\n❌ Migration failed:", err.message);
    if (err.code === "ECONNREFUSED") {
      console.error("   MySQL is not running. Start it: brew services start mysql");
    }
    if (err.code === "ER_ACCESS_DENIED_ERROR") {
      console.error("   Wrong username or password. Check DB_USER and DB_PASSWORD in .env.local");
    }
    process.exit(1);
  } finally {
    if (conn) await conn.end();
  }
}

migrate();
