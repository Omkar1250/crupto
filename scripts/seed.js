#!/usr/bin/env node
/**
 * scripts/seed.js
 * Run: npm run db:seed
 */

const fs   = require("fs");
const path = require("path");

// Load .env.local manually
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
  console.warn("⚠ .env.local not found");
}

const mysql   = require("mysql2/promise");
const DB_NAME = process.env.DB_NAME || "crypto_exchange";

const config = {
  host:     process.env.DB_HOST     || "localhost",
  port:     parseInt(process.env.DB_PORT || "3306"),
  user:     process.env.DB_USER     || "root",
  password: process.env.DB_PASSWORD || "",
  database: DB_NAME,
};

const DEFAULT_SETTINGS = [
  ["BTC_buy",          "5800000"],
  ["BTC_sell",         "5700000"],
  ["USDT_buy",         "87"],
  ["USDT_sell",        "85"],
  ["ETH_buy",          "290000"],
  ["ETH_sell",         "285000"],
  ["buy_enabled",      "true"],
  ["sell_enabled",     "true"],
  ["maintenance_mode", "false"],
  ["min_amount",       "0.001"],
  ["max_amount",       "10"],
];

async function seed() {
  let conn;
  try {
    console.log(`\n🌱 Seeding '${DB_NAME}'...\n`);
    conn = await mysql.createConnection(config);

    for (const [key, value] of DEFAULT_SETTINGS) {
      await conn.execute(
        "INSERT INTO settings (key_name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = IF(value = '', VALUES(value), value)",
        [key, value]
      );
    }
    console.log(`✅ Settings seeded (${DEFAULT_SETTINGS.length} keys)`);

    const walletId = `WAL-SEED-${Date.now()}`;
    await conn.execute(
      `INSERT IGNORE INTO wallets (id, crypto, network, address, label, is_active)
       VALUES (?, 'USDT', 'TRC20', 'REPLACE_WITH_YOUR_USDT_TRC20_ADDRESS', 'Primary USDT', 1)`,
      [walletId]
    );
    console.log("✅ Example wallet added");

    const bankId = `BNK-SEED-${Date.now()}`;
    await conn.execute(
      `INSERT IGNORE INTO bank_details (id, bank_name, account_holder, account_number, ifsc, upi_id, upi_name, is_active)
       VALUES (?, 'HDFC Bank', 'Your Name', '1234567890', 'HDFC0001234', 'yourname@upi', 'Your Name', 1)`,
      [bankId]
    );
    console.log("✅ Example bank added");

    console.log("\n🎉 Seeding complete!\n");
    console.log("Next steps:");
    console.log("  1. Update rates in Admin → Settings");
    console.log("  2. Add real wallet addresses in Admin → Wallets");
    console.log("  3. Update bank details in Admin → Bank\n");
  } catch (err) {
    console.error("\n❌ Seeding failed:", err.message);
    if (err.code === "ER_NO_SUCH_TABLE") {
      console.error("   Run  npm run db:migrate  first");
    }
    if (err.code === "ER_ACCESS_DENIED_ERROR") {
      console.error("   Wrong credentials. Check DB_USER and DB_PASSWORD in .env.local");
    }
    process.exit(1);
  } finally {
    if (conn) await conn.end();
  }
}

seed();
