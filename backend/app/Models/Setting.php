<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $fillable = ['key', 'value'];

    /**
     * Master discount switch (admin-controlled). Stored as "1"/"0";
     * anything else (including a missing key) means OFF.
     */
    public static function parseEnabled(?string $raw): bool
    {
        return $raw === '1';
    }

    /**
     * Allowed discount percentages (admin presets). Stored as a comma
     * string ("5,10,15,20"). A missing key returns the default list until
     * the admin customizes it; a stored-but-empty value means "no presets"
     * (only the implicit 0 / "None" is allowed). 0 is never listed because
     * it already means "no discount".
     *
     * @return array<int, int>
     */
    public static function parsePresets(?string $raw): array
    {
        if ($raw === null) {
            return [5, 10, 15, 20];
        }

        $presets = array_map(fn ($p) => (int) trim($p), explode(',', $raw));

        return array_values(array_unique(array_filter($presets, fn ($p) => $p > 0 && $p <= 100)));
    }
}
