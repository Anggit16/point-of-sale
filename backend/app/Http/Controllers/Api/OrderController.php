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
            'paymentMethod' => ['required', Rule::in(['cash', 'card'])],
            'taxRate' => ['required', 'numeric', 'min:0', 'max:1'],
            // Cash must state the tendered amount; card pays exactly the total.
            'amountPaid' => [Rule::requiredIf(fn () => $request->input('paymentMethod') === 'cash'), 'nullable', 'numeric', 'min:0'],
        ]);

        try {
            $order = DB::transaction(function () use ($request, $data) {
                $settings = $this->loadSettings();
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

                $discountPct = $data['discountPct'] ?? 0;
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

    private function loadSettings(): array
    {
        return Setting::pluck('value', 'key')->toArray();
    }
}
