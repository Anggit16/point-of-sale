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
        'discountEnabled',
        'discountPresets',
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
            // Discount is admin-managed: a master on/off switch plus the list
            // of percentages a cashier may pick at the POS.
            'discountEnabled' => ['sometimes', 'boolean'],
            'discountPresets' => ['sometimes', 'array', 'max:20'],
            'discountPresets.*' => ['numeric', 'integer', 'min:1', 'max:100'],
        ]);

        foreach ($data as $key => $value) {
            Setting::updateOrCreate(['key' => $key], ['value' => $this->serialize($key, $value)]);
        }

        return response()->json(['settings' => $this->all()]);
    }

    /**
     * Store a setting as its string form. Booleans become "1"/"0" and the
     * discount preset array is collapsed to a sorted comma string, so the
     * key-value table never receives an unusable cast (e.g. "Array").
     */
    private function serialize(string $key, mixed $value): string
    {
        return match ($key) {
            'discountEnabled' => $value ? '1' : '0',
            'discountPresets' => implode(',', Setting::parsePresets(implode(',', (array) $value))),
            default => (string) ($value ?? ''),
        };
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
            'discountEnabled' => Setting::parseEnabled($settings['discountEnabled'] ?? null),
            'discountPresets' => Setting::parsePresets($settings['discountPresets'] ?? null),
        ];
    }
}
