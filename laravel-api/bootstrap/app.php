<?php

use App\Exceptions\UpstreamUnavailable;
use App\Http\Middleware\WestroopsApi;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Foundation\Http\Middleware\ConvertEmptyStringsToNull;
use Illuminate\Foundation\Http\Middleware\TrimStrings;
use Illuminate\Http\Middleware\HandleCors;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(api: __DIR__.'/../routes/api.php', health: '/up')
    ->withMiddleware(function (Middleware $middleware): void {
        // Preserve raw JSON and the original same-origin API contract.
        $middleware->remove([HandleCors::class, TrimStrings::class, ConvertEmptyStringsToNull::class]);
        $middleware->prepend(WestroopsApi::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => WestroopsApi::matches($request) || $request->expectsJson()
        );
        $exceptions->render(fn (UpstreamUnavailable $exception) =>
            response()->json(['ok' => false, 'error' => 'service_unavailable'], 503)
        );
        $exceptions->render(function (HttpExceptionInterface $exception, Request $request) {
            if (! WestroopsApi::matches($request)) {
                return null;
            }

            $status = $exception->getStatusCode();
            $headers = $exception->getHeaders();
            $error = match ($status) {
                404 => 'not_found',
                405 => 'method_not_allowed',
                413 => 'payload_too_large',
                default => null,
            };
            if ($status === 405 && ($headers['Allow'] ?? '') === 'GET, HEAD') {
                $headers['Allow'] = 'GET';
            }

            return $error === null ? null : response()->json(['ok' => false, 'error' => $error], $status, $headers);
        });
    })
    ->create();
