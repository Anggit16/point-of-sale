<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::create([
            'name' => 'Alex Carter',
            'username' => 'admin',
            'password' => 'admin123',
            'role' => 'admin',
            'active' => true,
        ]);

        User::create([
            'name' => 'Sari Dewi',
            'username' => 'kasir',
            'password' => 'kasir123',
            'role' => 'cashier',
            'active' => true,
        ]);

        $products = [
            ['name' => 'Margherita Pizza', 'price' => 75000, 'stock' => 12, 'category' => 'food', 'emoji' => '🍕', 'hue' => 8],
            ['name' => 'Cheeseburger', 'price' => 55000, 'stock' => 18, 'category' => 'food', 'emoji' => '🍔', 'hue' => 28],
            ['name' => 'Caesar Salad', 'price' => 45000, 'stock' => 20, 'category' => 'food', 'emoji' => '🥗', 'hue' => 140],
            ['name' => 'Grilled Sandwich', 'price' => 40000, 'stock' => 9, 'category' => 'food', 'emoji' => '🥪', 'hue' => 42],
            ['name' => 'Sushi Roll', 'price' => 85000, 'stock' => 0, 'category' => 'food', 'emoji' => '🍣', 'hue' => 200],
            ['name' => 'Pasta Carbonara', 'price' => 65000, 'stock' => 14, 'category' => 'food', 'emoji' => '🍝', 'hue' => 36],
            ['name' => 'Iced Latte', 'price' => 25000, 'stock' => 30, 'category' => 'drinks', 'emoji' => '☕', 'hue' => 24],
            ['name' => 'Orange Juice', 'price' => 22000, 'stock' => 24, 'category' => 'drinks', 'emoji' => '🧃', 'hue' => 26],
            ['name' => 'Sparkling Water', 'price' => 12000, 'stock' => 40, 'category' => 'drinks', 'emoji' => '💧', 'hue' => 192],
            ['name' => 'Green Smoothie', 'price' => 30000, 'stock' => 15, 'category' => 'drinks', 'emoji' => '🥤', 'hue' => 120],
            ['name' => 'Iced Tea', 'price' => 18000, 'stock' => 22, 'category' => 'drinks', 'emoji' => '🍵', 'hue' => 96],
            ['name' => 'Potato Chips', 'price' => 15000, 'stock' => 35, 'category' => 'snacks', 'emoji' => '🍟', 'hue' => 44],
            ['name' => 'Chocolate Bar', 'price' => 12000, 'stock' => 28, 'category' => 'snacks', 'emoji' => '🍫', 'hue' => 18],
            ['name' => 'Mixed Nuts', 'price' => 28000, 'stock' => 11, 'category' => 'snacks', 'emoji' => '🥜', 'hue' => 32],
            ['name' => 'Butter Croissant', 'price' => 20000, 'stock' => 3, 'category' => 'snacks', 'emoji' => '🥐', 'hue' => 38],
        ];

        foreach ($products as $product) {
            Product::create($product);
        }

        Setting::create(['key' => 'storeName', 'value' => 'Vendly Store']);
        Setting::create(['key' => 'tagline', 'value' => 'Point of Sale']);
        Setting::create(['key' => 'address', 'value' => '']);
        Setting::create(['key' => 'phone', 'value' => '']);
        Setting::create(['key' => 'taxPct', 'value' => '10']);
        Setting::create(['key' => 'receiptFooter', 'value' => 'Thank you for your purchase!']);
    }
}
