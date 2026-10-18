<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'products' => ProductResource::collection(Product::orderBy('name')->get()),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:0.01'],
            'stock' => ['required', 'integer', 'min:0'],
            'categoryId' => ['required', Rule::in(['food', 'drinks', 'snacks'])],
            'emoji' => ['required', 'string', 'max:8'],
        ]);

        $product = Product::create([
            'name' => $data['name'],
            'price' => $data['price'],
            'stock' => $data['stock'],
            'category' => $data['categoryId'],
            'emoji' => $data['emoji'],
            'hue' => $request->integer('hue', $this->hueFromString($data['name'])),
        ]);

        return response()->json(['product' => new ProductResource($product)], 201);
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'price' => ['sometimes', 'numeric', 'min:0.01'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'categoryId' => ['sometimes', Rule::in(['food', 'drinks', 'snacks'])],
            'emoji' => ['sometimes', 'string', 'max:8'],
        ]);

        if (array_key_exists('categoryId', $data)) {
            $data['category'] = $data['categoryId'];
            unset($data['categoryId']);
        }

        $product->update($data);

        return response()->json(['product' => new ProductResource($product)]);
    }

    public function destroy(Product $product): JsonResponse
    {
        $product->delete();

        return response()->json(['message' => 'Product deleted.']);
    }

    public function adjustStock(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate(['delta' => ['required', 'integer']]);

        // Re-read the row under a lock so rapid +/- taps from several
        // screens can't interleave and push stock below zero.
        $product = DB::transaction(function () use ($product, $data) {
            $fresh = Product::whereKey($product->id)->lockForUpdate()->firstOrFail();
            $fresh->stock = max(0, $fresh->stock + $data['delta']);
            $fresh->save();

            return $fresh;
        });

        return response()->json(['product' => new ProductResource($product)]);
    }

    private function hueFromString(string $value): int
    {
        $hash = 0;
        for ($i = 0; $i < strlen($value); $i++) {
            $hash = ($hash * 31 + ord($value[$i])) & 0xFFFFFFFF;
        }

        return $hash % 360;
    }
}
