<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    protected $fillable = [
        'order_code',
        'customer_name',
        'subtotal',
        'discount',
        'tax',
        'tax_rate',
        'total',
        'amount_paid',
        'change',
        'payment_method',
        'cashier_id',
        'cashier_name',
        'status',
        'voided_at',
        'voided_by',
        'voided_by_name',
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'discount' => 'decimal:2',
            'tax' => 'decimal:2',
            'tax_rate' => 'decimal:4',
            'total' => 'decimal:2',
            'amount_paid' => 'decimal:2',
            'change' => 'decimal:2',
            'voided_at' => 'datetime',
        ];
    }

    /**
     * Orders are identified externally by their human order code
     * (ORD-XXXXXX — what the client and the receipt show), not by the
     * auto-increment key, so route model binding resolves on the code.
     */
    public function getRouteKeyName(): string
    {
        return 'order_code';
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cashier_id');
    }
}
