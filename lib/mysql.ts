import { query, execute, toMySQLDatetime } from "./db";
import type {
  Order, Settings, Wallet, BankDetails, ChatMessage,
  ExchangeRate, CryptoSymbol, NetworkType, OrderStatus, PaymentDisplay,
} from "@/types";

function rowToOrder(row: Record<string, unknown>): Order {
  return {
    orderId:        String(row.order_id        ?? ""),
    type:           (row.type as "buy"|"sell")   ?? "buy",
    crypto:         (row.crypto as CryptoSymbol) ?? "USDT",
    cryptoAmount:   Number(row.crypto_amount   ?? 0),
    inrAmount:      Number(row.inr_amount      ?? 0),
    rate:           Number(row.rate            ?? 0),
    network:        (row.network as NetworkType) ?? "TRC20",
    status:         (row.status as OrderStatus)  ?? "pending",
    name:           String(row.name            ?? ""),
    email:          String(row.email           ?? ""),
    mobile:         String(row.mobile          ?? ""),
    txId:           String(row.tx_id           ?? ""),
    walletAddress:  row.wallet_address   ? String(row.wallet_address)   : undefined,
    screenshotUrl:  row.screenshot_url   ? String(row.screenshot_url)   : undefined,
    bankName:       row.bank_name        ? String(row.bank_name)        : undefined,
    accountNumber:  row.account_number   ? String(row.account_number)   : undefined,
    ifsc:           row.ifsc             ? String(row.ifsc)             : undefined,
    upiId:          row.upi_id           ? String(row.upi_id)           : undefined,
    adminMessage:   row.admin_message    ? String(row.admin_message)    : undefined,
    adminTxId:      row.admin_tx_id      ? String(row.admin_tx_id)      : undefined,
    adminScreenshot:row.admin_screenshot ? String(row.admin_screenshot) : undefined,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? new Date().toISOString()),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at ?? new Date().toISOString()),
  };
}

// ─── Orders ───────────────────────────────────────────────────────────────────

export async function appendOrder(order: Order): Promise<void> {
  await execute(
    `INSERT INTO orders (
      order_id,type,crypto,crypto_amount,inr_amount,rate,network,status,
      name,email,mobile,tx_id,wallet_address,screenshot_url,
      bank_name,account_number,ifsc,upi_id,
      admin_message,admin_tx_id,admin_screenshot,created_at,updated_at
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      order.orderId, order.type, order.crypto, order.cryptoAmount, order.inrAmount,
      order.rate, order.network, order.status,
      order.name, order.email, order.mobile, order.txId,
      order.walletAddress ?? null, order.screenshotUrl ?? null,
      order.bankName ?? null, order.accountNumber ?? null, order.ifsc ?? null, order.upiId ?? null,
      order.adminMessage ?? null, order.adminTxId ?? null, order.adminScreenshot ?? null,
      toMySQLDatetime(order.createdAt), toMySQLDatetime(order.updatedAt),
    ]
  );
}

export async function getOrderById(orderId: string): Promise<Order | null> {
  const rows = await query<Record<string, unknown>>("SELECT * FROM orders WHERE order_id = ? LIMIT 1", [orderId]);
  return rows.length ? rowToOrder(rows[0]) : null;
}

export async function getAllOrders(): Promise<Order[]> {
  const rows = await query<Record<string, unknown>>("SELECT * FROM orders ORDER BY created_at DESC");
  return rows.map(rowToOrder);
}

export async function updateOrderRow(orderId: string, updates: Partial<Order>): Promise<boolean> {
  const fields: string[] = [];
  const values: unknown[] = [];
  const map: Record<string, unknown> = {
    status: updates.status, admin_message: updates.adminMessage,
    admin_tx_id: updates.adminTxId, admin_screenshot: updates.adminScreenshot,
    wallet_address: updates.walletAddress, screenshot_url: updates.screenshotUrl,
    updated_at: toMySQLDatetime(new Date()),
  };
  for (const [col, val] of Object.entries(map)) {
    if (val !== undefined) { fields.push(`${col} = ?`); values.push(val ?? null); }
  }
  if (!fields.length) return false;
  values.push(orderId);
  const result = await execute(`UPDATE orders SET ${fields.join(", ")} WHERE order_id = ?`, values);
  return result.affectedRows > 0;
}

export async function orderTxIdExists(txId: string): Promise<boolean> {
  const rows = await query<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM orders WHERE tx_id = ?", [txId]);
  return (rows[0]?.cnt ?? 0) > 0;
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export async function getSettings(): Promise<Settings> {
  const rows = await query<{ key_name: string; value: string }>("SELECT key_name, value FROM settings");
  const map = new Map(rows.map(r => [r.key_name, r.value]));

  const rates: ExchangeRate[] = (["BTC", "USDT", "ETH"] as CryptoSymbol[]).map(crypto => ({
    crypto,
    buyRate:    parseFloat(map.get(`${crypto}_buy`)       ?? "0"),
    sellRate:   parseFloat(map.get(`${crypto}_sell`)      ?? "0"),
    buyActive:  map.get(`${crypto}_buy_active`)           !== "false",
    sellActive: map.get(`${crypto}_sell_active`)          !== "false",
  }));

  return {
    rates,
    buyEnabled:      map.get("buy_enabled")       !== "false",
    sellEnabled:     map.get("sell_enabled")       !== "false",
    maintenanceMode: map.get("maintenance_mode")  === "true",
    minAmount:       parseFloat(map.get("min_amount") ?? "0.001"),
    maxAmount:       parseFloat(map.get("max_amount") ?? "10"),
    paymentDisplay:  (map.get("payment_display") ?? "both") as PaymentDisplay,
  };
}

export async function updateSetting(key: string, value: string): Promise<void> {
  await execute(
    "INSERT INTO settings (key_name, value) VALUES (?,?) ON DUPLICATE KEY UPDATE value = VALUES(value)",
    [key, value]
  );
}

// ─── Wallets ─────────────────────────────────────────────────────────────────

export async function getWallets(): Promise<Wallet[]> {
  const rows = await query<Record<string, unknown>>("SELECT * FROM wallets ORDER BY created_at DESC");
  return rows.map(r => ({
    id: String(r.id ?? ""), crypto: (r.crypto as CryptoSymbol) ?? "USDT",
    network: (r.network as NetworkType) ?? "TRC20", address: String(r.address ?? ""),
    label: String(r.label ?? ""), isActive: Boolean(r.is_active),
  }));
}

export async function getWalletForCryptoNetwork(crypto: CryptoSymbol, network: NetworkType): Promise<Wallet | null> {
  const rows = await query<Record<string, unknown>>(
    "SELECT * FROM wallets WHERE crypto = ? AND network = ? AND is_active = 1 LIMIT 1", [crypto, network]
  );
  if (!rows.length) return null;
  const r = rows[0];
  return { id: String(r.id ?? ""), crypto: r.crypto as CryptoSymbol, network: r.network as NetworkType,
    address: String(r.address ?? ""), label: String(r.label ?? ""), isActive: true };
}

export async function appendWallet(wallet: Omit<Wallet, "id">): Promise<void> {
  const id = `WAL-${Date.now()}`;
  await execute("INSERT INTO wallets (id,crypto,network,address,label,is_active) VALUES (?,?,?,?,?,?)",
    [id, wallet.crypto, wallet.network, wallet.address, wallet.label, wallet.isActive ? 1 : 0]);
}

export async function deleteWallet(id: string): Promise<void> {
  await execute("DELETE FROM wallets WHERE id = ?", [id]);
}

export async function toggleWallet(id: string, isActive: boolean): Promise<void> {
  await execute("UPDATE wallets SET is_active = ? WHERE id = ?", [isActive ? 1 : 0, id]);
}

// ─── Bank ─────────────────────────────────────────────────────────────────────

export async function getBankDetails(): Promise<BankDetails[]> {
  const rows = await query<Record<string, unknown>>("SELECT * FROM bank_details ORDER BY created_at DESC");
  return rows.map(r => ({
    id: String(r.id ?? ""), bankName: String(r.bank_name ?? ""),
    accountHolder: String(r.account_holder ?? ""), accountNumber: String(r.account_number ?? ""),
    ifsc: String(r.ifsc ?? ""), upiId: String(r.upi_id ?? ""),
    upiName: String(r.upi_name ?? ""), isActive: Boolean(r.is_active),
  }));
}

export async function appendBankDetails(bank: Omit<BankDetails, "id">): Promise<void> {
  const id = `BNK-${Date.now()}`;
  await execute(
    "INSERT INTO bank_details (id,bank_name,account_holder,account_number,ifsc,upi_id,upi_name,is_active) VALUES (?,?,?,?,?,?,?,?)",
    [id, bank.bankName, bank.accountHolder, bank.accountNumber, bank.ifsc, bank.upiId, bank.upiName, bank.isActive ? 1 : 0]
  );
}

export async function deleteBankDetails(id: string): Promise<void> {
  await execute("DELETE FROM bank_details WHERE id = ?", [id]);
}

// ─── Tickets / Chat ───────────────────────────────────────────────────────────

function rowToMessage(r: Record<string, unknown>): ChatMessage {
  return {
    id: String(r.id ?? ""), orderId: String(r.order_id ?? ""),
    sender: (r.sender as "user"|"admin") ?? "user", message: String(r.message ?? ""),
    timestamp: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at ?? ""),
    read: Boolean(r.is_read),
  };
}

export async function getMessagesForOrder(orderId: string): Promise<ChatMessage[]> {
  const rows = await query<Record<string, unknown>>(
    "SELECT * FROM tickets WHERE order_id = ? ORDER BY created_at ASC", [orderId]);
  return rows.map(rowToMessage);
}

export async function appendMessage(msg: Omit<ChatMessage, "id">): Promise<ChatMessage> {
  const id = `MSG-${Date.now()}`;
  await execute("INSERT INTO tickets (id,order_id,sender,message,is_read,created_at) VALUES (?,?,?,?,?,?)",
    [id, msg.orderId, msg.sender, msg.message, msg.read ? 1 : 0, toMySQLDatetime(msg.timestamp)]);
  return { id, ...msg };
}

export async function getAllTickets(): Promise<{ orderId: string; messages: ChatMessage[] }[]> {
  const rows = await query<Record<string, unknown>>("SELECT * FROM tickets ORDER BY order_id, created_at ASC");
  const messages = rows.map(rowToMessage);
  const grouped = new Map<string, ChatMessage[]>();
  for (const msg of messages) {
    if (!grouped.has(msg.orderId)) grouped.set(msg.orderId, []);
    grouped.get(msg.orderId)!.push(msg);
  }
  return Array.from(grouped.entries()).map(([orderId, msgs]) => ({ orderId, messages: msgs }));
}

export async function markMessagesRead(orderId: string, sender: "user"|"admin"): Promise<void> {
  await execute("UPDATE tickets SET is_read = 1 WHERE order_id = ? AND sender = ?", [orderId, sender]);
}
