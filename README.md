# ◈ CryptoEx — Production Crypto Exchange

A full-stack manual crypto exchange platform built with Next.js 14, Google Sheets as database, and a polished dark-theme UI.

---

## 🚀 Quick Start

### 1. Clone & Install

```bash
git clone <your-repo>
cd crypto-exchange
npm install
```

### 2. Google Cloud Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or use existing)
3. Enable **Google Sheets API** (`APIs & Services → Library`)
4. Create a **Service Account** (`IAM & Admin → Service Accounts → Create`)
5. Download JSON key (`Keys → Add Key → Create new key → JSON`)
6. Create a new [Google Spreadsheet](https://sheets.google.com)
7. **Share the spreadsheet** with your service account email (`...@...iam.gserviceaccount.com`) with **Editor** access

### 3. Environment Setup

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```env
GOOGLE_SPREADSHEET_ID=your_spreadsheet_id_from_url
GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}  # paste full JSON
ADMIN_PASSWORD=your_secure_admin_password
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Initialize Google Sheets

```bash
node scripts/setup-sheets.js
```

This creates all 5 required sheets with correct headers and seeds default rates.

### 5. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## 📁 Project Structure

```
crypto-exchange/
├── app/
│   ├── layout.tsx              # Root layout + fonts + ToastProvider
│   ├── page.tsx                # Landing page with live rates
│   ├── globals.css             # Global styles + Tailwind
│   ├── error.tsx               # Error boundary
│   ├── not-found.tsx           # 404 page
│   ├── buy/page.tsx            # 4-step buy wizard
│   ├── sell/page.tsx           # 4-step sell wizard
│   ├── track-order/page.tsx    # Order tracker
│   ├── contact/page.tsx        # Support chat
│   ├── admin/
│   │   ├── layout.tsx          # Admin sidebar layout
│   │   ├── page.tsx            # Redirect to dashboard
│   │   ├── login/page.tsx      # Admin login
│   │   ├── dashboard/page.tsx  # Stats + recent orders
│   │   ├── orders/page.tsx     # Order management table
│   │   ├── settings/page.tsx   # Rates + toggles
│   │   ├── wallets/page.tsx    # Wallet CRUD
│   │   ├── bank/page.tsx       # Bank/UPI CRUD
│   │   └── tickets/page.tsx    # Support chat panel
│   └── api/
│       ├── orders/route.ts           # POST create order
│       ├── orders/[orderId]/route.ts # GET single order
│       ├── rates/route.ts            # GET exchange rates
│       ├── wallets/route.ts          # GET/POST wallets
│       ├── bank/route.ts             # GET/POST bank details
│       ├── chat/route.ts             # GET/POST chat messages
│       ├── settings/route.ts         # GET/POST settings
│       └── admin/
│           ├── auth/route.ts         # Admin login/logout
│           └── orders/route.ts       # Admin order management
├── components/
│   └── ui/
│       ├── index.tsx     # StatusBadge, CopyButton, Skeleton, CryptoIcon, StepIndicator
│       ├── Toast.tsx     # Toast notification system
│       └── Navbar.tsx    # Top navigation
├── lib/
│   ├── googleSheets.ts   # All Google Sheets CRUD operations
│   ├── generatePDF.ts    # PDF receipt generation
│   ├── orderUtils.ts     # Validation, formatting, utilities
│   ├── rateLimit.ts      # API rate limiting
│   └── auth.ts           # Admin session management
├── hooks/
│   └── index.ts          # useRates, useOrder, useClipboard, useDebounce, etc.
├── types/
│   └── index.ts          # All TypeScript types
├── middleware.ts          # Admin route protection
└── scripts/
    └── setup-sheets.js   # One-time Google Sheets initialization
```

---

## 📊 Google Sheets Schema

### Orders Sheet
| Column | Description |
|--------|-------------|
| orderId | ORD-XXXXXXXX |
| type | buy / sell |
| crypto | BTC / USDT / ETH |
| cryptoAmount | Numeric |
| inrAmount | Numeric |
| rate | Rate at time of order |
| network | BTC / TRC20 / ERC20 / BEP20 |
| status | pending / processing / completed / rejected |
| name | Customer name |
| email | Customer email |
| mobile | 10-digit mobile |
| txId | Customer's payment TX ID |
| walletAddress | (buy only) |
| screenshotUrl | Base64 screenshot |
| bankName | (sell only) |
| accountNumber | (sell only) |
| ifsc | (sell only) |
| upiId | (sell only) |
| adminMessage | Admin response message |
| adminTxId | Admin's transaction ID |
| adminScreenshot | Admin screenshot |
| createdAt | ISO timestamp |
| updatedAt | ISO timestamp |

### Settings Sheet
| Key | Value |
|-----|-------|
| BTC | buyRate,sellRate |
| USDT | buyRate,sellRate |
| ETH | buyRate,sellRate |
| buyEnabled | true/false |
| sellEnabled | true/false |
| minAmount | number |
| maxAmount | number |

### Wallets Sheet
`id | crypto | network | address | label | isActive`

### Bank Sheet
`id | bankName | accountHolder | accountNumber | ifsc | upiId | upiName | isActive`

### Tickets Sheet
`id | orderId | sender | message | timestamp | read`

---

## 🔐 Security Features

- ✅ Admin routes protected by middleware + cookie session
- ✅ All inputs sanitized (XSS prevention)
- ✅ Rate limiting on all API routes
- ✅ Duplicate order detection (by txId)
- ✅ File upload size validation (5MB limit)
- ✅ Input validation on frontend + backend
- ✅ Environment variables for all secrets
- ✅ HTTP-only cookies for admin session

---

## 🌐 User Flow

### Buy Crypto
1. Select crypto + network + amount
2. View bank/UPI payment details
3. Fill in name, email, mobile, tx ID, wallet address, screenshot
4. Submit → Pending → Admin reviews → Crypto sent

### Sell Crypto
1. Select crypto + network + amount
2. View deposit wallet address → Send crypto
3. Fill in name, email, mobile, tx hash, bank/UPI details
4. Submit → Pending → Admin verifies → INR sent

### Track Order
- Enter Order ID → See status, admin response, tx ID

### Contact Support
- Enter Order ID → Live chat with admin

---

## 🛠 Admin Panel

| Route | Description |
|-------|-------------|
| `/admin/login` | Password-protected login |
| `/admin/dashboard` | Stats cards + recent orders |
| `/admin/orders` | Full order table + update modal |
| `/admin/settings` | Edit rates, toggle services |
| `/admin/wallets` | Add/view deposit wallets |
| `/admin/bank` | Add/view bank details |
| `/admin/tickets` | Two-way chat with users |

---

## 📦 Deployment (Vercel)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set env vars
vercel env add GOOGLE_SPREADSHEET_ID
vercel env add GOOGLE_SERVICE_ACCOUNT_JSON
vercel env add ADMIN_PASSWORD
vercel env add NEXT_PUBLIC_APP_URL
```

Update `NEXT_PUBLIC_APP_URL` to your production URL after deployment.

---

## 🔧 Customization

### Add new crypto
1. Add to `CryptoSymbol` type in `types/index.ts`
2. Add network mapping in `lib/orderUtils.ts` (`CRYPTO_NETWORKS`)
3. Add row to Settings sheet
4. Update Settings page UI

### Change branding
- Colors: `tailwind.config.ts` → `brand` color
- Fonts: `app/layout.tsx` → font imports
- Logo: `components/ui/Navbar.tsx`

---

## 📄 License

MIT — Use freely for commercial projects.
