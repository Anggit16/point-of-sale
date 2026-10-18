<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Void lifecycle for orders: an admin can cancel a transaction. The row
     * is kept forever as an audit trail (status "void", plus who/when) while
     * its stock is put back on the shelves — orders are never deleted.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('status', 10)->default('active')->after('payment_method');
            $table->timestamp('voided_at')->nullable()->after('status');
            $table->foreignId('voided_by')->nullable()->after('voided_at');
            $table->string('voided_by_name')->nullable()->after('voided_by');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['status', 'voided_at', 'voided_by', 'voided_by_name']);
        });
    }
};
