<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Currency conversion (USD -> IDR) multiplies every money value by an
 * exchange rate. decimal(10,2) tops out at 99,999,999.99, which an order
 * total above ~$6,100 would exceed once multiplied by ~16,350 — so every
 * money column is widened to decimal(12,2) (max 999,999,999.99 ~= 1 billion)
 * BEFORE any conversion can run. Percentage columns (tax_rate) are untouched.
 */
return new class extends Migration
{
    /**
     * Money columns to widen: [table, columns].
     *
     * @var array<string, array<int, string>>
     */
    private array $moneyColumns = [
        'products' => ['price'],
        'order_items' => ['price'],
        'orders' => ['subtotal', 'discount', 'tax', 'total'],
    ];

    public function up(): void
    {
        foreach ($this->moneyColumns as $table => $columns) {
            Schema::table($table, function (Blueprint $blueprint) use ($columns) {
                foreach ($columns as $column) {
                    $blueprint->decimal($column, 12, 2)->change();
                }
            });
        }
    }

    public function down(): void
    {
        foreach ($this->moneyColumns as $table => $columns) {
            Schema::table($table, function (Blueprint $blueprint) use ($columns) {
                foreach ($columns as $column) {
                    $blueprint->decimal($column, 10, 2)->change();
                }
            });
        }
    }
};
