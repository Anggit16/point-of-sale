<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ShiftResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'cashier' => $this->cashier_name,
            'openingFloat' => (float) $this->opening_float,
            'openedAt' => $this->opened_at?->toIso8601String(),
            'closedAt' => $this->closed_at?->toIso8601String(),
            // Z-report snapshot — null until the shift is closed.
            'cashIn' => $this->cash_in !== null ? (float) $this->cash_in : null,
            'refunds' => $this->refunds !== null ? (float) $this->refunds : null,
            'cardTotal' => $this->card_total !== null ? (float) $this->card_total : null,
            'qrTotal' => $this->qr_total !== null ? (float) $this->qr_total : null,
            'totalSales' => $this->total_sales !== null ? (float) $this->total_sales : null,
            'expectedCash' => $this->expected_cash !== null ? (float) $this->expected_cash : null,
            'countedCash' => $this->counted_cash !== null ? (float) $this->counted_cash : null,
            'difference' => $this->difference !== null ? (float) $this->difference : null,
            'note' => $this->note,
            'status' => $this->closed_at !== null ? 'closed' : 'open',
        ];
    }
}
