<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\ShiftController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

// Brute-force protection: at most 10 login attempts per minute per IP.
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

// Named route required by the auth middleware — returns JSON 401 for API clients.
Route::get('/login', fn () => response()->json(['message' => 'Unauthenticated.'], 401))->name('login');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    // User management & account creation — admin only.
    Route::middleware('admin')->group(function () {
        Route::apiResource('users', UserController::class);
        // Account creation used to be open (UI-guarded only) — the server now
        // requires an admin bearer token.
        Route::post('/register', [AuthController::class, 'register']);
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

    // Cash-register shifts (Z-report) — cashier & admin alike: opening the
    // drawer and counting it down is daily cashier work, not an admin right.
    Route::get('/shifts', [ShiftController::class, 'index']);
    Route::post('/shifts', [ShiftController::class, 'store']);
    Route::post('/shifts/{shift}/close', [ShiftController::class, 'close']);
});
