export type CryptoSymbol = "BTC" | "USDT" | "ETH";
export type NetworkType = "BTC" | "TRC20" | "ERC20" | "BEP20";
export type OrderType = "buy" | "sell";
export type OrderStatus = "pending" | "processing" | "completed" | "rejected";
export type PaymentDisplay = "both" | "bank_only" | "upi_only";

export interface Order {
  orderId: string; type: OrderType; crypto: CryptoSymbol;
  cryptoAmount: number; inrAmount: number; network: NetworkType; rate: number;
  status: OrderStatus; createdAt: string; updatedAt: string;
  name: string; email: string; mobile: string; txId: string;
  walletAddress?: string; screenshotUrl?: string;
  bankName?: string; accountNumber?: string; ifsc?: string; upiId?: string;
  adminMessage?: string; adminTxId?: string; adminScreenshot?: string;
}

export interface ExchangeRate {
  crypto: CryptoSymbol;
  buyRate: number;
  sellRate: number;
  buyActive: boolean;
  sellActive: boolean;
}

export interface Settings {
  rates: ExchangeRate[];
  buyEnabled: boolean;
  sellEnabled: boolean;
  maintenanceMode: boolean;
  minAmount: number;
  maxAmount: number;
  paymentDisplay: PaymentDisplay;
}

export interface Wallet {
  id: string; crypto: CryptoSymbol; network: NetworkType;
  address: string; label: string; isActive: boolean;
}

export interface BankDetails {
  id: string; bankName: string; accountHolder: string;
  accountNumber: string; ifsc: string; upiId: string; upiName: string; isActive: boolean;
}

export interface ChatMessage {
  id: string; orderId: string; sender: "user" | "admin";
  message: string; timestamp: string; read: boolean;
}

export interface Ticket {
  orderId: string; userName: string; lastMessage: string;
  lastMessageAt: string; unreadCount: number; messages: ChatMessage[];
}

export interface ApiResponse<T = unknown> {
  success: boolean; data?: T; error?: string; message?: string;
}

export interface DashboardStats {
  total: number; pending: number; completed: number; rejected: number;
  buyOrders: number; sellOrders: number;
  totalBTC: number; totalUSDT: number; totalETH: number; totalInrVolume: number;
}

export interface CreateBuyOrderPayload {
  crypto: CryptoSymbol; cryptoAmount: number; network: NetworkType;
  name: string; email: string; mobile: string; txId: string;
  walletAddress: string; screenshot: string;
}

export interface CreateSellOrderPayload {
  crypto: CryptoSymbol; cryptoAmount: number; network: NetworkType;
  name: string; email: string; mobile: string; txId: string;
  bankName?: string; accountNumber?: string; ifsc?: string; upiId?: string;
}

export interface AdminUpdatePayload {
  orderId: string; status: OrderStatus;
  adminMessage?: string; adminTxId?: string; adminScreenshot?: string;
}
