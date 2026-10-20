<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Shift extends Model
{
    protected $fillable = [
        'cashier_id',
        'cashier_name',
        'opened_at',
        'closed_at',
        'opening_float',
        'cash_in',
        'refunds',
        'card_total',
        'qr_total',
        'total_sales',
        'expected_cash',
        'counted_cash',
        'difference',
        'note',
    ];

    protected function casts(): array
    {
        return [
            'opened_at' => 'datetime',
            'closed_at' => 'datetime',
            'opening_float' => 'decimal:2',
            'cash_in' => 'decimal:2',
            'refunds' => 'decimal:2',
            'card_total' => 'decimal:2',
            'qr_total' => 'decimal:2',
            'total_sales' => 'decimal:2',
            'expected_cash' => 'decimal:2',
            'counted_cash' => 'decimal:2',
            'difference' => 'decimal:2',
        ];
    }

    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cashier_id');
    }

    public function isOpen(): bool
    {
        return $this->closed_at === null;
    }
}
