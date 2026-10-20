# Vendly POS — Cashier Terminal

A modern Point of Sale interface built with **Next.js (App Router)**, **React**, **Tailwind CSS**, **Zustand**, **Framer Motion** and **Lucide Icons**, backed by a **Laravel 13 + MySQL (Sanctum)** API.

## Architecture

```
Next.js frontend (:3000)  --Bearer token-->  Laravel API (:8000)  -->  MySQL `pos` (Laragon)
```

- All data (users, products, orders, settings) lives in **MySQL via the Laravel API** — nothing important is stored in the browser except the Sanctum token (`vendly-token` in `localStorage`).
- API client: `lib/api.ts` — attaches `Authorization: Bearer <token>`, throws `ApiError` with the server message, redirects to `/login` on `401`.
- CORS: `config/cors.php` allows the exact `FRONTEND_URL` plus **any `localhost`/`127.0.0.1` port** (the Next.js dev server can land on 3000, 3001, ... — foreign origins are always blocked), including the `Authorization` header.

## Quick start

```bash
# 1. MySQL (Laragon) must be running, database `pos` created
cd backend
php artisan migrate:fresh --seed        # seed demo users/products/settings

# 2. Backend API — served by Apache (Laragon) on http://localhost:8000
#    Laragon ships Apache + mod_php; a vhost at
#    C:\laragonV6\laragon\etc\apache2\sites-enabled\vendly-pos.conf
#    points backend/public to port 8000. Just start Apache from Laragon.
#    (Opcache is enabled in php.ini for ~100ms API responses.)
#    Fallback if you prefer the built-in server:
#      php artisan serve --port=8000   # slower: single-threaded, no opcache

# 3. Frontend (new terminal)
npm install
npm run dev                            # http://localhost:3000
```

**Demo accounts** (seeded, bcrypt-hashed server-side):

| Username | Password | Role |
|---|---|---|
| `admin` | `admin123` | Administrator |
| `kasir` | `kasir123` | Cashier |

## API (23 endpoints)

| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| POST | `/api/login` | — | returns `{ user, token }`; rate-limited (`throttle:10,1` — max 10 attempts/minute/IP) |
| POST | `/api/register` | admin | create account — server-enforced admin-only (`auth:sanctum` + `EnsureUserIsAdmin`); password min 8 chars |
| POST | `/api/logout` | token | revoke token |
| GET | `/api/me` | token | current user (session restore) |
| GET/POST | `/api/users` | admin | list / create users (password min 8 chars) |
| PUT/DELETE | `/api/users/{id}` | admin | edit / delete (last-admin & self guards) |
| GET/POST | `/api/products` | token | catalog |
| PUT/DELETE | `/api/products/{id}` | admin | edit / delete |
| POST | `/api/products/{id}/stock` | admin | `{ delta: ±n }` |
| GET/POST | `/api/orders` | token | history / create (DB transaction + stock lock) |
| POST | `/api/orders` body | — | `{ customerName, cashier, lines[], discountPct, paymentMethod, taxRate }` — server menghitung subtotal/discount/tax/total dari harga produk |
| GET | `/api/orders/{id}` | token | receipt |
| POST | `/api/orders/{id}/void` | token | cancel a transaction (cashier & admin) — status flip + stock restore, audit trail |
| GET | `/api/shifts` | token | shift history + the currently open shift (Z-report fields null until close) |
| POST | `/api/shifts` | token | open a shift `{ openingFloat }` — one open shift at a time (422 on a second) |
| POST | `/api/shifts/{id}/close` | token | close `{ countedCash, note? }` — server recomputes the Z-report (opening float + cash-in − refunds) & snapshots it |
| GET/PUT | `/api/settings` | admin | store profile, tax rate, receipt footer |

**Role enforcement is server-side** via `EnsureUserIsAdmin` middleware (cashier → `403` on `/users`, product writes, `/settings`). Shift open/close is intentionally **not** admin-gated — counting the drawer is daily cashier work.

Run the API smoke test: `node scripts/api-test.js` (48 assertions, incl. payment rounding & order voiding — every due floored to the nearest 100, cash, card & QRIS — tender & change calculation, underpayment 422, **QRIS as a real recorded order** (paid = total, change 0), stock decrement & restore, the shift/Z-report lifecycle incl. the **QRIS total & combined total-sales** snapshot, admin-managed discount enforcement, & the 403 guard + IDR-only settings contract) and the CSV/Rupiah test: `node scripts/csv-test.js` (17 assertions).

## Authentication

**Account creation is admin-only** (Option A):

| Screen | Route | Access |
|---|---|---|
| Sign in | `/login` | Anyone (demo accounts: `admin / admin123` Administrator, `kasir / kasir123` Cashier) |
| Users | `/users` | **Admin only** — create accounts, edit, activate/deactivate, delete |
| Transactions | `/transactions` | Admin & cashier — order history with receipts |
| Shift | `/shift` | Admin & cashier — open/close the drawer, Z-report history & print |
| Settings | `/settings` | **Admin only** — store configuration (placeholder) |

**Roles & access:**

- **Administrator** → Dashboard, POS, Inventory, Reports, Transactions, Shift, Users, Settings (+ user management)
- **Cashier** → POS, Reports, Transactions, Shift
Protected pages use `components/AuthGuard.tsx` (redirects to `/login` when signed out, or to the role home when the role doesn't match). The sidebar filters its menu by role and shows a sign-out button.

**Safety rules** (enforced server-side in `UserController`, plus friendly UI checks):
- An admin cannot delete or deactivate their own account
- The last remaining active administrator account cannot be deleted or deactivated
- Deactivated accounts cannot sign in (`422` from `/api/login`)

> ✅ Passwords are bcrypt-hashed server-side (never returned by the API) and role checks are enforced by Laravel middleware (`EnsureUserIsAdmin`), not just in the UI.

**Locked out?** If all admin accounts get deactivated, reset the database: `cd backend && php artisan migrate:fresh --seed` — this restores the original demo accounts/products/settings. The **"Reset demo data"** button on the login page only clears the browser token (`vendly-*` keys) and reloads.

## Layout

```
┌────────┬──────────────────────────────────────┬───────────────────┐
│        │  [Search bar              ]  ( / )   │  Current Order    │
│  Nav   │  [All] [Food] [Drinks] [Snacks]      │  Customer  ▾      │
│  icon  ├──────────────────────────────────────┤  ORD-K4J2X  ⧉     │
│  rail  │  ┌────┐ ┌────┐ ┌────┐ ┌────┐        │  ┌──────────────┐ │
│        │  │ 🍕 │ │ 🍔 │ │ 🥗 │ │ 🥪 │  ...   │  │ item  [-]1[+]│ │
│        │  └────┘ └────┘ └────┘ └────┘        │  └──────────────┘ │
│        │                                      │  Subtotal   $..   │
│        │                                      │  Tax (10%)  $..   │
│        │                                      │  Discount  [0 %]  │
│        │                                      │  Total      $..   │
│        │                                      │  [ 💳 CHARGE $.. ]│
└────────┴──────────────────────────────────────┴───────────────────┘
```

On small screens the right panel becomes a slide-in drawer opened by the floating **Cart** button.

## Features

- **Left sidebar** — minimalist icon navigation (Dashboard, POS, Inventory, Reports, Transactions, Users, Settings — filtered by role); collapses to an icon rail under `lg`.
- **Sticky header** — large barcode/product search (press `/` to focus, `Esc`-friendly clear button) and a horizontally scrollable category chip row.
- **Product grid** — responsive (`2 → 3 → 4 → 5` columns), live filtering, stock badges (in stock / low / out of stock), "in cart" badge, tap-to-add with Framer Motion transitions.
- **Order panel** — customer select, order ID with copy-to-clipboard, item lines with `[-] qty [+]` steppers and hover-to-remove trash icon, stock enforcement (can't order more than on hand).
- **Sticky summary** — subtotal, 10% tax, admin-managed discount (preset percentage picker, or **None** = 0%), animated total, a **Cash / Card / QRIS** toggle and a large emerald **Charge** button. The discount row hides entirely when discounts are switched off in Settings.
- **Checkout flow** — charging `POST`s the order to the API (stock is decremented atomically in a DB transaction), resets the cart, mints a fresh order ID and shows an animated receipt overlay. With the **Cash** method the Charge button first opens the **cash tender dialog** (quick-cash chips — exact amount & IDR denominations — plus a *money received* input with live *change*); the server re-validates the tender against its own total (underpayment → 422) and derives the change itself. **Payment rounding**: every amount *due* — cash and card — is floored to the nearest 100 (18.257 → 18.200) on both client & server, so change and charged amounts stay round; the few-Rupiah gap is shown as a *Round down* line on the summary, tender dialog, receipt, order detail and the transactions CSV. The success overlay, order detail and printed receipt all show **Paid / Change**; card charges pass straight through with `paid = due, change = 0`.
- **QRIS payment (recorded transaction)** — choosing **QRIS** opens a full-screen `QrisDialog`: a big QR code (rendered client-side with `qrcode.react` from a *mock* payload — no gateway is called yet), the payment-rounded total, merchant name and a live **5-minute expiry countdown** (with *New code* to regenerate once it lapses). The manual **Payment confirmed** button — the cashier taps it after checking the customer's payment in their e-wallet / mobile-banking app — **creates a real order** through the normal checkout path: stock is decremented server-side and the sale is counted into the open shift, exactly like Cash/Card. The dialog shows a loading state while saving and an inline error (never silent) on failure; QRIS is a non-cash method, so the server sets `paid = total` and `change = 0`. The Charge button — **every method, including QRIS** — is shift-gated: with no open shift a popup asks for the drawer float first, then the charge continues. When a real payment gateway lands, the same confirm becomes a server-verified webhook instead of a tap.
- **Receipt printing** — print any receipt (right after checkout, or re-print from **Transactions → order detail**) as an 80mm thermal-style ticket: store name/address/phone, order meta, line items, subtotal, discount, tax and total. Rendered into a hidden iframe (`lib/receipt.ts`) so popup blockers never interfere; `@page size: 80mm auto` fits thermal rolls and still works on A4.
- **Inventory (admin)** — add/edit/delete products, adjust stock, low-stock & out-of-stock filters; changes are persisted to MySQL and appear instantly on the POS screen.
- **Transaction history** — every completed checkout is saved server-side with a full receipt; today's order count, items sold and revenue at a glance. **Export CSV** downloads the visible list (respects the active search), with a `Status` column (`Active`/`Void`); the Total row counts active sales only.
- **Void / cancel a transaction (cashier & admin)** — from the order detail, a two-step red confirm cancels an order: the row is **kept forever as an audit trail** (status `void` + who/when) while its stock is restored in the same DB transaction; a second void is rejected (422). Voided orders are tagged red with a struck-through total in the history and dashboard lists, excluded from every money figure (dashboard, reports, CSV totals), and printed receipts carry a big `*** VOIDED ***` banner. Order binding uses the public `ORD-XXXXXX` code (`getRouteKeyName`).
- **Cash-register shifts & Z-report (admin & cashier)** — every selling session runs inside a shift: open the drawer with an **opening float**, sell all day, then **close with a counted total**. Only one shift can be open at a time (a second open is rejected). On close the server recomputes the **Z-report** — `expected = opening float + cash-in (all cash orders created in the window) − refunds (cash orders voided in the window)` — compares it to the counted drawer, and stores the snapshot forever. Cash-in, **card total** and **QRIS total** are reported separately (card & QRIS are cashless — they never touch the drawer), and a combined **TOTAL SALES** line sums every active order in the window (cash + card + QRIS) as the grand revenue figure. The **POS Charge button is gated**: charge with no open shift and a popup asks for the float first, then the charge continues automatically. The `/shift` page shows the live open shift (running cash-in / refunds / card / QRIS / combined total-sales / expected-so-far), a **close popup** with a live over/short difference, an exportable **history** of every closed shift (CSV, incl. QRIS & total-sales columns), and a printable **80mm Z-report** (`lib/zreport.ts`).
- **Security hardening** — login is rate-limited (`throttle:10,1`, max 10 attempts/minute/IP), account creation requires a real **admin bearer token** server-side (not just the UI guard), and passwords must be **at least 8 characters** on register/create/edit.
- **Dashboard (admin)** — revenue today, 7-day revenue chart, recent transactions, top products, stock alerts.
- **Reports (admin & cashier)** — period filter (today/7d/30d/all), revenue, orders, items, avg sale, cash-vs-card breakdown, product performance table. **Export CSV** downloads the selected period: summary block + one row per transaction + product performance (`lib/csv.ts` — `;` separator, UTF-8 BOM, locale decimal separator so Indonesian Excel parses numbers correctly).
- **Settings (admin)** — store profile (name/tagline/address/phone), configurable tax rate applied live at checkout (stored in the `settings` table), receipt footer message, demo-data reset. The whole system is **IDR-only** — there is no currency picker or conversion; money renders as whole Rupiah without decimals (`Rp 15.000`).
- **Loading & error states** — every data view shows a spinner while fetching; failed saves/checkouts surface the server message inline.
- **Auto sync (no reload needed)** — data stays fresh automatically: after a checkout the product stock/badges refresh instantly, every mutation notifies other open tabs (BroadcastChannel), and each visible tab refetches on window focus plus a 30s polling safety net (see `lib/sync.ts` + `components/DataSync.tsx`). Background refreshes are `silent` — no spinner flicker.

## Project structure

```
app/
  layout.tsx            # root layout (Inter font, metadata, auth hydrator)
  page.tsx              # POS screen (guarded)
  login/page.tsx        # sign-in (POST /api/login)
  register/page.tsx     # create user (admin only)
  users/page.tsx        # user management (admin only)
  inventory/page.tsx    # product catalog & stock (admin only)
  transactions/page.tsx # order history (admin & cashier)
  dashboard/page.tsx    # sales at a glance (admin only)
  reports/page.tsx      # sales reports per period (admin & cashier)
  settings/page.tsx     # store settings (admin only)
  shift/page.tsx        # open/close the drawer, Z-report history & print (admin & cashier)
  globals.css           # Tailwind + custom scrollbars
components/
  Sidebar.tsx           # role-based nav rail + user chip + logout
  TopBar.tsx            # sticky search header
  CategoryChips.tsx     # horizontal category filter
  ProductCard.tsx       # single product tile
  ProductGrid.tsx       # responsive, filtered grid (fetches /api/products)
  order/
    OrderPanel.tsx      # right panel shell + receipt overlay + checkout (shift-gated charge)
    CashDialog.tsx      # cash tender POPUP (money received & change, portal to body)
    QrisDialog.tsx      # QRIS POPUP (mock QR + 5-min countdown + manual confirm → creates the order)
    CartItem.tsx        # cart line with qty stepper
    CartSummary.tsx     # sticky totals + Charge button (loading/error)
  shift/
    OpenShiftDialog.tsx  # open-shift POPUP (opening float, used by Shift page & POS gate)
    CloseShiftDialog.tsx # close-shift POPUP (counted drawer, live over/short, prints Z-report)
  inventory/
    ProductModal.tsx    # add/edit product modal (API save)
  orders/
    OrderDetailModal.tsx # full receipt of a completed order
  AppShell.tsx          # sidebar + content column chrome
  AuthCard.tsx          # shared auth card
  AuthGuard.tsx         # route guard (waits for token bootstrap + roles)
  AuthHydrator.tsx      # restores session via GET /api/me on mount
  DataSync.tsx          # auto-refresh: cross-tab events + refocus + polling
  users/
    RolePicker.tsx      # shared admin/cashier role picker
    UserForm.tsx        # "create account" form (admin only)
    UserTable.tsx       # account list: edit / activate / delete
    EditUserModal.tsx   # edit account modal
  PlaceholderPage.tsx   # "coming soon" module shells
store/
  usePosStore.ts        # client-side cart state + derived totals
  useAuthStore.ts       # API auth: login/register/logout/me/users
  useInventoryStore.ts  # products from API (add/edit/delete/stock)
  useOrderStore.ts      # orders from API (placeOrder → POST /orders)
  useSettingsStore.ts   # settings from API (PUT /settings)
  useShiftStore.ts      # shifts from API (open/close, active-shift selector)
data/
  store-data.ts         # dummy categories, customers (products come from DB)
lib/
  api.ts                # fetch wrapper: Bearer token, ApiError, 401 redirect
  sync.ts               # cross-tab change bus (BroadcastChannel + storage fallback)
  types.ts, format.ts, utils.ts, stats.ts
  csv.ts                 # CSV export (Excel-friendly: ; sep, BOM, locale decimals)
  receipt.ts             # 80mm thermal receipt rendering + print (hidden iframe)
  zreport.ts             # 80mm Z-report (end-of-shift) rendering + print
scripts/
  api-test.js           # 41-assertion API smoke test (incl. cash rounding, tender/change, void & shift lifecycle)
  cors-test.js          # CORS preflight check
  csv-test.js           # 17-assertion CSV + Rupiah formatting test
backend/                # Laravel 13 API (routes/api.php — 23 endpoints)
```

## Customizing

- **Tax rate** — stored in the `settings` table, editable on `/settings` (falls back to 10%)
- **Currency / locale** — `lib/format.ts` (pure function, no store dependency): Indonesian Rupiah only, `id-ID`, whole numbers without decimals — `Rp 15.000`
- **Primary accent** — swap `blue-600` / `blue-500` classes (charge button uses `emerald-500`)
- **Product images** — each product currently renders an emoji on a gradient tile; replace with a real `image` URL and an `<img>` in `ProductCard.tsx` / `CartItem.tsx`
- **API base URL** — `NEXT_PUBLIC_API_URL` env var (default `http://localhost:8000/api`)
