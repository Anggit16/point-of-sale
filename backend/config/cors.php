<?php

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => [env('FRONTEND_URL', 'http://localhost:3000')],

    // The Next.js dev server may land on ANY localhost port (3000, 3001, ...)
    // whenever the previous instance still holds its port, so accept every
    // localhost/127.0.0.1 origin. Matched origins are echoed back per-request,
    // and foreign origins stay blocked (no ACAO header is ever sent to them).
    'allowed_origins_patterns' => [
        '~^https?://(localhost|127\.0\.0\.1)(:\d+)?$~',
    ],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => true,
];
