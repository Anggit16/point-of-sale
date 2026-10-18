<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    private array $keys = [
        'storeName',
        'tagline',
        'address',
        'phone',
        'taxPct',
        'receiptFooter',
    ];

    public function show(): JsonResponse
    {
        return response()->json(['settings' => $this->all()]);
    }

    public function update(Request $request): JsonResponse
    {
        // All fields are nullable: the frontend submits the WHOLE form, and
        // Laravel's ConvertEmptyStringsToNull middleware turns "" into null.
        // Without 'nullable' every save failed with 422 ("must be a string").
        $data = $request->validate([
            'storeName' => ['sometimes', 'nullable', 'string', 'max:255'],
            'tagline' => ['sometimes', 'nullable', 'string', 'max:255'],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:32'],
            'taxPct' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'receiptFooter' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        foreach ($data as $key => $value) {
            Setting::updateOrCreate(['key' => $key], ['value' => (string) ($value ?? '')]);
        }

        return response()->json(['settings' => $this->all()]);
    }

    private function all(): array
    {
        $settings = Setting::pluck('value', 'key')->toArray();

        return [
            'storeName' => $settings['storeName'] ?? 'Vendly Store',
            'tagline' => $settings['tagline'] ?? 'Point of Sale',
            'address' => $settings['address'] ?? '',
            'phone' => $settings['phone'] ?? '',
            'taxPct' => (float) ($settings['taxPct'] ?? 10),
            'receiptFooter' => $settings['receiptFooter'] ?? 'Thank you for your purchase!',
        ];
    }
}
