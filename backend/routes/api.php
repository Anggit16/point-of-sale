<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);

// Named route required by the auth middleware — returns JSON 401 for API clients.
Route::get('/login', fn () => response()->json(['message' => 'Unauthenticated.'], 401))->name('login');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    // User management — admin only.
    Route::middleware('admin')->group(function () {
        Route::apiResource('users', UserController::class);
    });

    Route::apiResource('products', ProductController::class);
    Route::post('/products/{product}/stock', [ProductController::class, 'adjustStock']);

    Route::get('/orders', [OrderController::class, 'index']);
    Route::post('/orders', [OrderController::class, 'store']);
    // Cancel an order (any signed-in user — cashier or admin): the row stays
    // as an audit trail and the stock comes back. Bound by order_code.
    Route::post('/orders/{order}/void', [OrderController::class, 'void']);

    Route::get('/settings', [SettingController::class, 'show']);
    Route::put('/settings', [SettingController::class, 'update']);
});
