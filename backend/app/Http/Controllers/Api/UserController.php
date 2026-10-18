<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UserController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'users' => UserResource::collection(User::orderBy('created_at')->get()),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:255', 'unique:users,username'],
            'password' => ['required', Password::min(8)],
            'role' => ['required', Rule::in(['admin', 'cashier'])],
        ]);

        $user = User::create([
            'name' => $data['name'],
            'username' => $data['username'],
            'password' => $data['password'],
            'role' => $data['role'],
        ]);

        return response()->json(['user' => new UserResource($user)], 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'password' => ['sometimes', Password::min(8)],
            'role' => ['sometimes', Rule::in(['admin', 'cashier'])],
            'active' => ['sometimes', 'boolean'],
        ]);

        // Never allow removing the last active administrator.
        $becomesInactiveAdmin = $user->isAdmin()
            && array_key_exists('active', $data)
            && $data['active'] === false;

        if ($becomesInactiveAdmin) {
            $activeAdmins = User::where('role', 'admin')->where('active', true)->count();
            if ($activeAdmins <= 1) {
                return response()->json([
                    'message' => 'At least one active administrator account is required',
                ], 422);
            }
        }

        if (array_key_exists('password', $data)) {
            $data['password'] = $data['password']; // hashed via cast
        }

        $user->update($data);

        return response()->json(['user' => new UserResource($user)]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json([
                'message' => 'You cannot delete your own account',
            ], 422);
        }

        if ($user->isAdmin()) {
            $adminCount = User::where('role', 'admin')->count();
            if ($adminCount <= 1) {
                return response()->json([
                    'message' => 'At least one administrator account is required',
                ], 422);
            }
        }

        $user->delete();

        return response()->json(['message' => 'User deleted.']);
    }
}
