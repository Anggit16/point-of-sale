<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->order_code,
            'customerName' => $this->customer_name,
            'lines' => $this->items->map(fn ($item) => [
                'productId' => $item->product_id,
                'name' => $item->product_name,
                'price' => (float) $item->price,
                'qty' => $item->qty,
            ]),
            'subtotal' => (float) $this->subtotal,
            'discount' => (float) $this->discount,
            'tax' => (float) $this->tax,
            'taxRate' => (float) $this->tax_rate,
            'total' => (float) $this->total,
            // Orders from before the cash-tender feature have NULL columns:
            // treat them as an exact payment (paid = total, no change).
            'amountPaid' => (float) ($this->amount_paid ?? $this->total),
            'change' => (float) ($this->change ?? 0),
            'paymentMethod' => $this->payment_method,
            'cashier' => $this->cashier_name,
            'status' => $this->status ?? 'active',
            'voidedAt' => $this->voided_at?->toIso8601String(),
            'voidedByName' => $this->voided_by_name,
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
