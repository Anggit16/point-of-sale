<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Cash-tender tracking: how much physical money the cashier received and
 * the change handed back. Card orders store paid = total / change = 0 so
 * "sum(paid) - sum(change) == sum(total)" always reconciles the drawer.
 * Nullable so orders created before this feature keep working untouched.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('amount_paid', 12, 2)->nullable()->after('total');
            $table->decimal('change', 12, 2)->nullable()->after('amount_paid');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['amount_paid', 'change']);
        });
    }
};
