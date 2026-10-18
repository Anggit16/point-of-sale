<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_code')->unique(); // ORD-XXXXX
            $table->string('customer_name')->default('Walk-in Customer');
            $table->decimal('subtotal', 10, 2);
            $table->decimal('discount', 10, 2)->default(0);
            $table->decimal('tax', 10, 2)->default(0);
            $table->decimal('tax_rate', 5, 4)->default(0.1); // snapshot at sale time
            $table->decimal('total', 10, 2);
            $table->enum('payment_method', ['cash', 'card'])->default('card');
            $table->foreignId('cashier_id')->nullable()->constrained('users');
            $table->string('cashier_name')->nullable(); // snapshot
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
