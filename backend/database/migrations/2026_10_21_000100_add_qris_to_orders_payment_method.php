<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The orders.payment_method column was created as enum('cash','card')
     * before QRIS became a real recorded method. Inserting 'qris' now fails
     * at the database level (a 500) even though the API validates it. Widen
     * the enum to accept the third method.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->enum('payment_method', ['cash', 'card', 'qris'])
                ->default('card')
                ->change();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->enum('payment_method', ['cash', 'card'])
                ->default('card')
                ->change();
        });
    }
};
