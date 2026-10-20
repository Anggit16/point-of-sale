/* E2E smoke test for the Laravel API (run: node scripts/api-test.js) */
const API = "http://localhost:8000/api";
let token = "";

async function req(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function assert(cond, label) {
  if (cond) console.log(`PASS  ${label}`);
  else {
    console.log(`FAIL  ${label}`);
    process.exitCode = 1;
  }
}

// Real wall-clock pause. Shift timestamps are second-precision, so the
// open / sale / close events below must straddle a second boundary for the
// window math (created_at >= opened_at, created_at < closed_at) to be
// observable. ~1.1s guarantees each event lands in its own second.
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

(async () => {
  // 1. Wrong password
  let r = await req("/login", {
    method: "POST",
    body: { username: "admin", password: "wrong" },
  });
  assert(r.status === 422 || r.status === 401, "login rejects wrong password");

  // 2. Correct login
  r = await req("/login", {
    method: "POST",
    body: { username: "admin", password: "admin123" },
  });
  assert(r.status === 200 && !!r.data.token, "login returns token");
  token = r.data.token;
  assert(r.data.user?.role === "admin", "login returns admin user");

  // 3. /me
  r = await req("/me");
  assert(r.status === 200 && r.data.user?.username === "admin", "GET /me returns user");

  // 4. Products
  r = await req("/products");
  assert(r.status === 200 && Array.isArray(r.data.products) && r.data.products.length > 0,
    `GET /products returns ${r.data.products?.length ?? 0} products`);
  const p1 = r.data.products.find((p) => p.stock >= 2) ?? r.data.products[0];
  const stockBefore = p1.stock;
  // Second product for the card-flow check (keeps p1's cash assertions clean).
  const p2 = r.data.products.find((p) => p.id !== p1.id && p.stock >= 1) ?? r.data.products[1];
  const p2StockBefore = p2.stock;

  // 5. Settings
  r = await req("/settings");
  assert(r.status === 200 && typeof r.data.settings?.taxPct === "number",
    `GET /settings taxPct=${r.data.settings?.taxPct}`);

  // 5b. Update settings with the FULL form payload — exactly what the browser
  // sends (empty address/phone become null via ConvertEmptyStringsToNull).
  // Regression: without 'nullable' these 422'd and every save silently failed,
  // so the tax rate could never be changed from the UI.
  const newTax = 11;
  const fullForm = {
    storeName: "Vendly Store",
    tagline: "Point of Sale",
    address: "",
    phone: "",
    taxPct: newTax,
    receiptFooter: "Thank you for your purchase!",
  };
  r = await req("/settings", { method: "PUT", body: fullForm });
  assert(r.status === 200 && r.data.settings?.taxPct === newTax,
    `FULL-FORM PUT /settings taxPct -> ${r.data.settings?.taxPct} (status ${r.status})`);
  r = await req("/settings");
  assert(r.data.settings?.taxPct === newTax,
    `taxPct persisted after reload (${r.data.settings?.taxPct})`);
  assert(r.data.settings?.address === "",
    `empty address accepted and returned as "" (got ${JSON.stringify(r.data.settings?.address)})`);

  // 5c. The system is IDR-only: the currency setting & conversion were
  //     removed entirely, so the API must never expose the field again.
  assert(!("currency" in (r.data.settings ?? {})),
    "GET /settings no longer exposes a currency field");
  assert(!("lastConversion" in (r.data.settings ?? {})),
    "GET /settings no longer exposes a lastConversion field");

  // 5d. Discount is ADMIN-managed: turn it on with a preset list. The POS only
  //     offers these rates, and the server rejects anything else (the money
  //     sections below keep using 13% / 10%, both on this list).
  const discountPresets = [10, 13, 20];
  r = await req("/settings", {
    method: "PUT",
    body: { discountEnabled: true, discountPresets },
  });
  assert(
    r.status === 200 &&
      r.data.settings?.discountEnabled === true &&
      JSON.stringify(r.data.settings?.discountPresets) === JSON.stringify(discountPresets),
    `PUT /settings enables discount with presets [${r.data.settings?.discountPresets}] (status ${r.status})`,
  );

  // 6. Create a CASH order with a 13% discount — chosen so the exact total
  //    (...80) is NOT a multiple of 100 and CASH ROUNDING must kick in.
  const qty = Math.min(2, stockBefore);
  const discountPct = 13;
  const taxRate = 0.1;
  // Cash REQUIRES a tendered amount — pick a round note covering the total.
  const tender = Math.ceil((p1.price * qty * (1 - discountPct / 100) * (1 + taxRate) + 0.01) / 10000) * 10000;
  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p1.id, name: p1.name, price: p1.price, qty }],
      discountPct,
      taxRate,
      paymentMethod: "cash",
      amountPaid: tender,
    },
  });
  assert(r.status === 201 && !!r.data.order?.id,
    `POST /orders created ${r.data.order?.id ?? "(none)"}`);

  // 6b. The server must compute & persist the discount (regression: the old
  // frontend sent "discount" (amount) but the API only understands
  // "discountPct", so every order was saved with discount = 0).
  const o = r.data.order ?? {};
  const expectedSubtotal = p1.price * qty;
  const expectedDiscount = expectedSubtotal * (discountPct / 100);
  const expectedExact = (expectedSubtotal - expectedDiscount) * (1 + taxRate);
  // Mirror of cashRounded() in lib/format.ts / OrderController::store.
  const expectedDue = Math.floor(Math.round(expectedExact) / 100) * 100;
  assert(Math.abs(o.subtotal - expectedSubtotal) < 0.01,
    `subtotal ${o.subtotal} == expected ${expectedSubtotal.toFixed(2)}`);
  assert(Math.abs(o.discount - expectedDiscount) < 0.01,
    `discount ${o.discount} == expected ${expectedDiscount.toFixed(2)} (${discountPct}% off)`);
  // Cash rounding: due floored to the nearest 100 (exact 38.280 -> 38.200).
  assert(Math.abs(o.total - expectedDue) < 0.01,
    `cash total ${o.total} == floor(exact ${expectedExact.toFixed(2)}) -> ${expectedDue}`);
  assert(o.total % 100 === 0,
    `cash total ${o.total} is a multiple of 100`);

  // 6c. Cash tender: the change comes from the SERVER's own rounded due.
  assert(r.data.order?.amountPaid === tender &&
    Math.abs(r.data.order.change - (tender - o.total)) < 0.011,
    `cash change = tender - rounded due (paid ${tender}, change ${r.data.order?.change}, due ${o.total})`);

  // Due for a qty-1 line of p1 at the same discount & tax (used by 6d & 7b —
  // the orders above used `qty` items, these probes use just one).
  const dueQty1 = Math.floor(
    Math.round(p1.price * (1 - discountPct / 100) * (1 + taxRate)) / 100,
  ) * 100;

  // 6d. Paying less than the ROUNDED due must 422 with a clear message (order
  //     NOT saved, stock NOT touched — rejected before any mutation sticks).
  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p1.id, name: p1.name, price: p1.price, qty: 1 }],
      discountPct,
      taxRate,
      paymentMethod: "cash",
      amountPaid: dueQty1 - 100,
    },
  });
  assert(r.status === 422,
    `amountPaid ${dueQty1 - 100} below rounded due ${dueQty1} rejected (status ${r.status})`);

  // 6e. Card is rounded down too — rounding applies to EVERY payment method
  //     (exact 44.550 -> due 44.500); paid = due, change = 0.
  const expectedCard = p2.price * 0.9 * 1.1;
  const expectedCardDue = Math.floor(Math.round(expectedCard) / 100) * 100;
  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p2.id, name: p2.name, price: p2.price, qty: 1 }],
      discountPct: 10,
      taxRate: 0.1,
      paymentMethod: "card",
    },
  });
  assert(r.status === 201 && r.data.order?.amountPaid === r.data.order?.total && r.data.order?.change === 0,
    `card order paid=total & change=0 (status ${r.status}, paid ${r.data.order?.amountPaid}, change ${r.data.order?.change})`);
  assert(Math.abs(r.data.order?.total - expectedCardDue) < 0.011 && r.data.order?.total % 100 === 0,
    `card total ${r.data.order?.total} == floor(exact ${expectedCard}) -> ${expectedCardDue} (rounding applies to all methods)`);

  // 6b. QRIS order — a REAL recorded order using the same non-cash money path
  //     as card (server sets paid = total, change 0). Uses p2 like the card
  //     probe, so section 8b must give back 2 units of p2.
  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p2.id, name: p2.name, price: p2.price, qty: 1 }],
      discountPct: 10,
      taxRate: 0.1,
      paymentMethod: "qris",
    },
  });
  assert(
    r.status === 201 &&
      r.data.order?.paymentMethod === "qris" &&
      r.data.order?.amountPaid === r.data.order?.total &&
      r.data.order?.change === 0,
    `qris order created & paid=total & change=0 (status ${r.status}, method ${r.data.order?.paymentMethod}, change ${r.data.order?.change})`,
  );
  assert(Math.abs(r.data.order?.total - expectedCardDue) < 0.011,
    `qris total ${r.data.order?.total} == card due ${expectedCardDue} (same rounding)`);

  // 7. Stock decremented?
  r = await req("/products");
  const p1After = r.data.products.find((p) => p.id === p1.id);
  assert(p1After.stock === stockBefore - qty,
    `stock decremented ${stockBefore} -> ${p1After.stock} (expected ${stockBefore - qty})`);

  // 7b. A cash tender BETWEEN the rounded due and the exact total is VALID —
  //     cash rounding lowered the bar; the gap comes back as change.
  const inBetween = dueQty1 + 50;
  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p1.id, name: p1.name, price: p1.price, qty: 1 }],
      discountPct,
      taxRate,
      paymentMethod: "cash",
      amountPaid: inBetween,
    },
  });
  assert(r.status === 201 && r.data.order?.change === 50,
    `tender ${inBetween} (rounded due ${dueQty1} + 50) accepted, change ${r.data.order?.change} (status ${r.status})`);
  // Keep its id — section 8c voids THIS order.
  const probeOrderId = r.data.order?.id;

  // 8. Orders list includes the new order
  r = await req("/orders");
  assert(r.status === 200 && r.data.orders.length > 0,
    `GET /orders returns ${r.data.orders?.length ?? 0} orders`);

  // 8b. Give back the stock ALL checkouts consumed (cash on p1: qty + the
  //     rounding probe in 7b; card & QRIS on p2: 2 units), so repeated runs
  //     never drain the demo catalog dry.
  await req(`/products/${p1.id}/stock`, { method: "POST", body: { delta: qty + 1 } });
  const restoreRes = await req(`/products/${p2.id}/stock`, { method: "POST", body: { delta: 2 } });
  const productsAfter = (await req("/products")).data.products;
  const p1Restored = productsAfter.find((x) => x.id === p1.id).stock;
  const p2Restored = productsAfter.find((x) => x.id === p2.id).stock;
  assert(restoreRes.status === 200 && p1Restored === stockBefore && p2Restored === p2StockBefore,
    `stock restored (p1 ${stockBefore - qty - 1} -> ${p1Restored}, p2 ${p2StockBefore - 2} -> ${p2Restored})`);

  // 8c. VOID — admin cancels the 7b probe order: kept as an audit trail
  //     (status "void" + who/when) and its stock is restored. After 8b p1
  //     sits at stockBefore, so the probe's 1 unit comes back as
  //     stockBefore + 1; the last line puts the catalog back EXACTLY as found.
  r = await req(`/orders/${probeOrderId}/void`, { method: "POST" });
  assert(r.status === 200 && r.data.order?.status === "void" && !!r.data.order?.voidedAt && !!r.data.order?.voidedByName,
    `void marks ${probeOrderId} as void (status ${r.status}, by ${r.data.order?.voidedByName})`);
  const p1AfterVoid = (await req("/products")).data.products.find((p) => p.id === p1.id);
  assert(p1AfterVoid.stock === stockBefore + 1,
    `void restored the probe's stock (p1 ${stockBefore} -> ${p1AfterVoid.stock})`);
  // Cancelling twice is rejected — an order voids exactly once.
  r = await req(`/orders/${probeOrderId}/void`, { method: "POST" });
  assert(r.status === 422, `second void rejected with 422 (status ${r.status})`);
  // Remove the unit voiding put back (8b had already restored the probe's stock).
  await req(`/products/${p1.id}/stock`, { method: "POST", body: { delta: -1 } });
  const p1Final = (await req("/products")).data.products.find((p) => p.id === p1.id).stock;
  assert(p1Final === stockBefore,
    `catalog left exactly as found (p1 ${p1Final} == ${stockBefore})`);

  // 9. Cashier cannot list users
  let r2 = await req("/login", {
    method: "POST",
    body: { username: "kasir", password: "kasir123" },
  });
  const kasirToken = r2.data.token;
  const resUsers = await fetch(`${API}/users`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${kasirToken}` },
  });
  assert(resUsers.status === 403, "cashier gets 403 on GET /users");

  // 9b. Cashiers can void too — a fresh probe order (admin checkout), then
  //     cancelled with the CASHIER token: allowed (not 403) and the stock
  //     comes back. Net stock effect is zero, the catalog stays untouched.
  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p1.id, name: p1.name, price: p1.price, qty: 1 }],
      discountPct,
      taxRate,
      paymentMethod: "cash",
      amountPaid: dueQty1,
    },
  });
  const cashierVoidId = r.data.order?.id;
  const p1BeforeCashierVoid = (await req("/products")).data.products.find((p) => p.id === p1.id).stock;
  const resVoidKasir = await fetch(`${API}/orders/${cashierVoidId}/void`, {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${kasirToken}` },
  });
  const cashierVoidBody = await resVoidKasir.json().catch(() => ({}));
  const p1AfterCashierVoid = (await req("/products")).data.products.find((p) => p.id === p1.id).stock;
  assert(resVoidKasir.status === 200 && cashierVoidBody.order?.status === "void",
    `cashier void allowed (status ${resVoidKasir.status}, order ${cashierVoidId} -> ${cashierVoidBody.order?.status})`);
  assert(p1AfterCashierVoid === p1BeforeCashierVoid + 1,
    `cashier void restored stock (p1 ${p1BeforeCashierVoid} -> ${p1AfterCashierVoid})`);

  // 9c. SHIFT LIFECYCLE — open, double-open rejected, close computes the
  //     Z-report from the orders created inside the window, double-close
  //     rejected, and cashiers may open/close too (daily drawer work).
  //     Sleep first so opened_at lands AFTER every setup order above
  //     (second-precision timestamps would otherwise sweep them in).
  await sleep(1100);
  r = await req("/shifts", { method: "POST", body: { openingFloat: 100000 } });
  assert(r.status === 201 && r.data.shift?.status === "open" && r.data.shift?.openingFloat === 100000,
    `POST /shifts opens shift #${r.data.shift?.id} with float 100000 (status ${r.status})`);
  const openShiftId = r.data.shift?.id;
  r = await req("/shifts", { method: "POST", body: { openingFloat: 50000 } });
  assert(r.status === 422, `second open rejected while a shift is active (status ${r.status})`);

  // A cash sale inside the window — its total enters the drawer. Sleep so
  // it lands in a later second than opened_at (clearing the >= boundary).
  await sleep(1100);
  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p1.id, name: p1.name, price: p1.price, qty: 1 }],
      discountPct,
      taxRate,
      paymentMethod: "cash",
      amountPaid: dueQty1,
    },
  });
  const shiftSaleId = r.data.order?.id;
  const shiftSaleTotal = r.data.order?.total;
  assert(r.status === 201 && !!shiftSaleId,
    `cash sale ${shiftSaleId} created inside the shift window (total ${shiftSaleTotal})`);

  // A QRIS sale inside the same window — cashless, so it does NOT touch the
  // drawer but DOES count into the combined total_sales. Sleep for a fresh
  // second so it clears the >= opened_at boundary too.
  await sleep(1100);
  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p1.id, name: p1.name, price: p1.price, qty: 1 }],
      discountPct,
      taxRate,
      paymentMethod: "qris",
    },
  });
  const shiftQrSaleTotal = r.data.order?.total;
  assert(r.status === 201 && r.data.order?.paymentMethod === "qris",
    `qris sale created inside the shift window (total ${shiftQrSaleTotal}, status ${r.status})`);

  // Close with the exact expected count: opening float + the CASH sale only
  // (the QRIS sale is cashless and never enters the drawer).
  // Sleep so closed_at lands after the sale (clearing the < boundary).
  await sleep(1100);
  r = await req(`/shifts/${openShiftId}/close`, {
    method: "POST",
    body: { countedCash: 100000 + shiftSaleTotal, note: "test close" },
  });
  const z = r.data.shift ?? {};
  assert(
    r.status === 200 &&
      z.cashIn === shiftSaleTotal &&
      z.refunds === 0 &&
      z.cardTotal === 0 &&
      z.qrTotal === shiftQrSaleTotal &&
      z.totalSales === shiftSaleTotal + shiftQrSaleTotal &&
      z.expectedCash === 100000 + shiftSaleTotal &&
      z.countedCash === 100000 + shiftSaleTotal &&
      z.difference === 0 &&
      z.note === "test close" &&
      z.status === "closed",
    `Z-report snapshot exact (cashIn ${z.cashIn}, qr ${z.qrTotal}, totalSales ${z.totalSales}, expected ${z.expectedCash} == counted, diff ${z.difference}, status ${r.status})`);
  r = await req(`/shifts/${openShiftId}/close`, { method: "POST", body: { countedCash: 0 } });
  assert(r.status === 422, `second close rejected (status ${r.status})`);

  // Cashiers open & close too — it's daily cashier work, not an admin right.
  // Sleep so shift #2 opens after the probe order (no cross-shift double count).
  await sleep(1100);
  const adminToken = token;
  token = kasirToken;
  r = await req("/shifts", { method: "POST", body: { openingFloat: 20000 } });
  assert(r.status === 201 && r.data.shift?.status === "open",
    `cashier opens a shift (status ${r.status})`);
  const kasirShiftId = r.data.shift?.id;
  r = await req(`/shifts/${kasirShiftId}/close`, { method: "POST", body: { countedCash: 20000 } });
  assert(r.status === 200 && r.data.shift?.difference === 0,
    `cashier closes balanced (status ${r.status}, diff ${r.data.shift?.difference})`);
  token = adminToken;

  // History lists every shift, newest first.
  r = await req("/shifts");
  assert(r.status === 200 && (r.data.shifts?.length ?? 0) >= 2 && r.data.shifts[0].status === "closed",
    `GET /shifts returns ${r.data.shifts?.length ?? 0} shifts (latest closed)`);

  // Give back the stock the shift-window probes consumed (1 cash + 1 QRIS).
  await req(`/products/${p1.id}/stock`, { method: "POST", body: { delta: 2 } });
  const p1End = (await req("/products")).data.products.find((x) => x.id === p1.id).stock;
  assert(p1End === stockBefore, `catalog left as found after shift tests (p1 ${p1End} == ${stockBefore})`);

  // 9d. DISCOUNT IS ADMIN-MANAGED — the server never trusts an arbitrary rate.
  //     A preset not on the admin list is rejected; a disabled discount rejects
  //     even a listed rate. Both probes use `card` so the 422 is clearly about
  //     the discount (no cash tender to trip on) and nothing is written.
  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p1.id, name: p1.name, price: p1.price, qty: 1 }],
      discountPct: 15, // NOT one of the admin presets [10, 13, 20]
      taxRate: 0.1,
      paymentMethod: "card",
    },
  });
  assert(r.status === 422,
    `discount 15% (not an admin preset) rejected (status ${r.status})`);

  // Switch discounts OFF entirely.
  r = await req("/settings", { method: "PUT", body: { discountEnabled: false } });
  assert(r.status === 200 && r.data.settings?.discountEnabled === false,
    `discount switched off (status ${r.status})`);

  r = await req("/orders", {
    method: "POST",
    body: {
      customerName: "Walk-in Customer",
      cashier: "admin",
      lines: [{ productId: p1.id, name: p1.name, price: p1.price, qty: 1 }],
      discountPct: 20, // a valid preset, but discounts are now disabled
      taxRate: 0.1,
      paymentMethod: "card",
    },
  });
  assert(r.status === 422,
    `discount rejected while disabled (status ${r.status})`);

  // 10. Logout
  r = await req("/logout", { method: "POST" });
  assert(r.status === 200 || r.status === 204, "logout succeeds");

  // Restore the demo tax rate & discount defaults (re-login: admin was logged out).
  token = (await req("/login", { method: "POST", body: { username: "admin", password: "admin123" } })).data.token;
  await req("/settings", {
    method: "PUT",
    body: { ...fullForm, taxPct: 10, discountEnabled: false, discountPresets: [5, 10, 15, 20] },
  });

  console.log(process.exitCode ? "\n=== SOME TESTS FAILED ===" : "\n=== ALL TESTS PASSED ===");
})();
