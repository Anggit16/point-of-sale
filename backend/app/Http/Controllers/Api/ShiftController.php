<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ShiftResource;
use App\Models\Order;
use App\Models\Shift;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ShiftController extends Controller
{
    /**
     * GET /api/shifts — every shift, newest first (the open one included).
     * The Z-report fields stay null until a shift is closed.
     */
    public function index(): JsonResponse
    {
        return response()->json([
            'shifts' => ShiftResource::collection(Shift::orderByDesc('opened_at')->get()),
        ]);
    }

    /**
     * POST /api/shifts — open a shift with its opening float (the drawer
     * count before the first sale). Only ONE shift can be open at a time:
     * two open shifts would make the expected-cash math ambiguous.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'openingFloat' => ['required', 'numeric', 'min:0'],
        ]);

        $shift = DB::transaction(function () use ($request, $data) {
            $open = Shift::whereNull('closed_at')->lockForUpdate()->first();
            if ($open) {
                throw ValidationException::withMessages([
                    'openingFloat' => 'A shift is already open — close it first.',
                ]);
            }

            return Shift::create([
                'cashier_id' => $request->user()->id,
                'cashier_name' => $request->user()->name,
                'opened_at' => now(),
                'opening_float' => $data['openingFloat'],
            ]);
        });

        return response()->json(['shift' => new ShiftResource($shift)], 201);
    }

    /**
     * POST /api/shifts/{shift}/close — the Z-report. The cashier counts the
     * drawer and submits it; the server recomputes what SHOULD be there:
     *
     *   expected = opening float
     *            + cash orders CREATED during the shift (any status — the
     *              money physically entered the drawer when they were rung up)
     *            − cash orders VOIDED during the shift (the refund left the
     *              drawer then — a same-shift cancel nets to zero, a later
     *              cancel subtracts inside THAT shift's window)
     *
     * Card and QRIS totals never touch the drawer: reported separately, active
     * orders only. total_sales is the combined takings (cash + card + QRIS,
     * active orders) — the grand total shown in the report. Every figure is
     * snapshotted into the row on close.
     */
    public function close(Request $request, Shift $shift): JsonResponse
    {
        if ($shift->closed_at !== null) {
            return response()->json(['message' => 'Shift is already closed.'], 422);
        }

        $data = $request->validate([
            'countedCash' => ['required', 'numeric', 'min:0'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $shift = DB::transaction(function () use ($shift, $data) {
            $open = Shift::whereKey($shift->id)->lockForUpdate()->firstOrFail();
            if ($open->closed_at !== null) {
                throw ValidationException::withMessages([
                    'countedCash' => 'Shift is already closed.',
                ]);
            }

            $closedAt = now();

            $cashIn = (float) Order::where('payment_method', 'cash')
                ->where('created_at', '>=', $open->opened_at)
                ->where('created_at', '<', $closedAt)
                ->sum('total');

            $refunds = (float) Order::where('payment_method', 'cash')
                ->whereNotNull('voided_at')
                ->where('voided_at', '>=', $open->opened_at)
                ->where('voided_at', '<', $closedAt)
                ->sum('total');

            $cardTotal = (float) Order::where('payment_method', 'card')
                ->where('status', '!=', 'void')
                ->where('created_at', '>=', $open->opened_at)
                ->where('created_at', '<', $closedAt)
                ->sum('total');

            // QRIS sales in the window (active only) — cashless, like card.
            $qrTotal = (float) Order::where('payment_method', 'qris')
                ->where('status', '!=', 'void')
                ->where('created_at', '>=', $open->opened_at)
                ->where('created_at', '<', $closedAt)
                ->sum('total');

            // Combined takings: every ACTIVE order in the window regardless of
            // method (cash + card + QRIS). This is the grand total the report
            // shows — it deliberately does NOT touch the drawer expectation.
            $totalSales = (float) Order::where('status', '!=', 'void')
                ->where('created_at', '>=', $open->opened_at)
                ->where('created_at', '<', $closedAt)
                ->sum('total');

            $expected = round((float) $open->opening_float + $cashIn - $refunds, 2);
            $counted = round((float) $data['countedCash'], 2);

            $open->update([
                'closed_at' => $closedAt,
                'cash_in' => $cashIn,
                'refunds' => $refunds,
                'card_total' => $cardTotal,
                'qr_total' => $qrTotal,
                'total_sales' => $totalSales,
                'expected_cash' => $expected,
                'counted_cash' => $counted,
                'difference' => round($counted - $expected, 2),
                'note' => $data['note'] ?? null,
            ]);

            return $open;
        });

        return response()->json(['shift' => new ShiftResource($shift)]);
    }
}
