<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(): JsonResponse
    {
        $orders = Order::with('items')
            ->orderBy('created_at', 'desc')
            ->limit(200)
            ->get();

        return response()->json([
            'orders' => OrderResource::collection($orders),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customerName' => ['required', 'string', 'max:255'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.productId' => ['required', 'integer', 'exists:products,id'],
            'lines.*.qty' => ['required', 'integer', 'min:1'],
            'discountPct' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'paymentMethod' => ['required', Rule::in(['cash', 'card', 'qris'])],
            'taxRate' => ['required', 'numeric', 'min:0', 'max:1'],
            // Cash must state the tendered amount; card pays exactly the total.
            'amountPaid' => [Rule::requiredIf(fn () => $request->input('paymentMethod') === 'cash'), 'nullable', 'numeric', 'min:0'],
        ]);

        try {
            $order = DB::transaction(function () use ($request, $data) {
                $settings = $this->loadSettings();

                // Discount is ADMIN-CONTROLLED: the requested percentage is
                // never trusted — it must be 0, or one of the admin's enabled
                // presets. Validated before any money is computed so a bad
                // value 422s without locking or writing anything.
                $discountPct = $this->resolveDiscountPct($settings, $data['discountPct'] ?? 0);

                $subtotal = 0;

                // Lock products and validate stock before mutating anything.
                $productIds = array_column($data['lines'], 'productId');
                $products = Product::whereIn('id', $productIds)->lockForUpdate()->get()->keyBy('id');

                $lines = [];
                foreach ($data['lines'] as $line) {
                    $product = $products->get($line['productId']);

                    if (! $product) {
                        throw ValidationException::withMessages([
                            'lines' => ['Product not found.'],
                        ]);
                    }

                    if ($product->stock < $line['qty']) {
                        throw ValidationException::withMessages([
                            'lines' => ["Not enough stock for {$product->name} ({$product->stock} left)."],
                        ]);
                    }

                    $subtotal += $product->price * $line['qty'];
                    $lines[] = [
                        'product_id' => $product->id,
                        'product_name' => $product->name,
                        'price' => $product->price,
                        'qty' => $line['qty'],
                    ];
                }

                $discount = $subtotal * ($discountPct / 100);
                $taxable = max(0, $subtotal - $discount);
                $taxRate = $data['taxRate'];
                $tax = $taxable * $taxRate;
                $total = $taxable + $tax;

                // Payment rounding: the amount DUE is floored to the nearest
                // 100 IDR for EVERY payment method (18.257 -> 18.200), so
                // change and card charges stay in round figures. Mirrors
                // dueRounded() in the frontend. Discount/tax rows stay exact —
                // the few-Rupiah difference is surfaced as a "Round down" line
                // on receipts, order detail and the transactions CSV.
                $total = floor(round($total, 2) / 100) * 100;

                // Cash tender: the SERVER derives the change from ITS OWN
                // rounded total (client figures are never trusted). Paying
                // less than due is rejected before anything is written.
                $isCash = $data['paymentMethod'] === 'cash';
                $amountPaid = $isCash ? round((float) $data['amountPaid'], 2) : round($total, 2);

                if ($isCash && $amountPaid + 0.001 < $total) {
                    throw ValidationException::withMessages([
                        'amountPaid' => ['Amount paid is less than the total due.'],
                    ]);
                }

                $change = max(0, round($amountPaid - $total, 2));

                $order = Order::create([
                    'order_code' => 'ORD-'.strtoupper(bin2hex(random_bytes(3))),
                    'customer_name' => $data['customerName'],
                    'subtotal' => $subtotal,
                    'discount' => $discount,
                    'tax' => $tax,
                    'tax_rate' => $taxRate,
                    'total' => $total,
                    'amount_paid' => $amountPaid,
                    'change' => $change,
                    'payment_method' => $data['paymentMethod'],
                    'cashier_id' => $request->user()->id,
                    'cashier_name' => $request->user()->name,
                ]);

                // Decrement stock after the order row exists.
                foreach ($data['lines'] as $line) {
                    $product = $products->get($line['productId']);
                    $product->decrement('stock', $line['qty']);
                }

                $order->items()->createMany($lines);

                return $order->load('items');
            });
        } catch (ValidationException $e) {
            throw $e;
        }

        return response()->json(['order' => new OrderResource($order)], 201);
    }

    /**
     * POST /api/orders/{order}/void — any signed-in user (cashier or admin).
     *
     * Cancels a transaction: the order row is kept forever as an audit trail
     * (status "void", with who/when) while every line item's stock goes back
     * on the shelves. The restore and the status flip share one locked
     * transaction, so stock can never drift from the order state. Voiding an
     * already-void order is rejected (422) — each order cancels only once.
     */
    public function void(Request $request, Order $order): JsonResponse
    {
        if ($order->status === 'void') {
            return response()->json(['message' => 'Order is already void.'], 422);
        }

        DB::transaction(function () use ($order, $request) {
            foreach ($order->items as $item) {
                Product::whereKey($item->product_id)->lockForUpdate()->increment('stock', $item->qty);
            }

            $order->update([
                'status' => 'void',
                'voided_at' => now(),
                'voided_by' => $request->user()->id,
                'voided_by_name' => $request->user()->name,
            ]);
        });

        return response()->json([
            'message' => 'Order voided — stock restored.',
            'order' => new OrderResource($order->fresh('items')),
        ]);
    }

    /**
     * Discount is ADMIN-CONTROLLED. The client's discountPct is never trusted:
     * it must be 0 (no discount), or exactly one of the admin's enabled
     * presets while the master discount switch is ON. Anything else is a 422,
     * so a cashier cannot bypass the presets by posting an arbitrary rate.
     *
     * @param  array<string, mixed>  $settings
     */
    private function resolveDiscountPct(array $settings, float $requested): float
    {
        $requested = round($requested, 2);

        // 0 (or a negative/empty value) always means "no discount".
        if ($requested <= 0) {
            return 0.0;
        }

        if (! Setting::parseEnabled($settings['discountEnabled'] ?? null)) {
            throw ValidationException::withMessages([
                'discountPct' => ['Discount is currently disabled.'],
            ]);
        }

        $presets = array_map(
            fn ($p) => (float) $p,
            Setting::parsePresets($settings['discountPresets'] ?? null),
        );

        if (! in_array($requested, $presets, true)) {
            throw ValidationException::withMessages([
                'discountPct' => ['Discount not allowed. Choose an allowed discount.'],
            ]);
        }

        return $requested;
    }

    private function loadSettings(): array
    {
        return Setting::pluck('value', 'key')->toArray();
    }
}
