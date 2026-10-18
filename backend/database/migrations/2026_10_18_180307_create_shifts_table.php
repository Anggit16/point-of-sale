<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Cash-register shifts: open with an opening float, sell all day, close
     * with the counted drawer. The Z-report figures (cash in, refunds, card,
     * expected/counted/difference) are SNAPSHOT into the row at close time,
     * so a closed shift's history can never drift.
     */
    public function up(): void
    {
        Schema::create('shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cashier_id')->constrained('users');
            $table->string('cashier_name');
            $table->timestamp('opened_at');
            $table->timestamp('closed_at')->nullable();
            $table->decimal('opening_float', 12, 2);
            $table->decimal('cash_in', 12, 2)->nullable();
            $table->decimal('refunds', 12, 2)->nullable();
            $table->decimal('card_total', 12, 2)->nullable();
            $table->decimal('expected_cash', 12, 2)->nullable();
            $table->decimal('counted_cash', 12, 2)->nullable();
            $table->decimal('difference', 12, 2)->nullable();
            $table->string('note')->nullable();
            $table->timestamps();

            $table->index('closed_at'); // "is a shift open right now?" lookup
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shifts');
    }
};
