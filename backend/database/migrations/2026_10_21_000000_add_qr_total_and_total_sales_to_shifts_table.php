<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Extend the Z-report snapshot with the cashless figures:
     *
     * - qr_total    — QRIS sales in the shift window (active orders only).
     * - total_sales — combined takings (cash + card + QRIS), active orders
     *                 only, so the report can show one grand total without
     *                 folding card/QRIS into the physical drawer.
     *
     * expected_cash (the drawer) is intentionally left alone — card and QRIS
     * money never enters the till.
     */
    public function up(): void
    {
        Schema::table('shifts', function (Blueprint $table) {
            $table->decimal('qr_total', 12, 2)->nullable()->after('card_total');
            $table->decimal('total_sales', 12, 2)->nullable()->after('qr_total');
        });
    }

    public function down(): void
    {
        Schema::table('shifts', function (Blueprint $table) {
            $table->dropColumn(['qr_total', 'total_sales']);
        });
    }
};
