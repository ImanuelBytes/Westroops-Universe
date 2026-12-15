<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class WestroopsApi
{
    public static function matches(Request $request): bool
    {
        return $request->is('api', 'api/*');
    }

    public function handle(Request $request, Closure $next): Response
    {
        if (! self::matches($request)) {
            return $next($request);
        }

        if ($request->header('Sec-Fetch-Site') === 'cross-site') {
            $response = response()->json(['ok' => false, 'error' => 'cross_site_request'], 403);
        } else {
            // The legacy router looks at the transport method and ignores method overrides.
            $request->headers->remove('X-HTTP-Method-Override');
            $request->request->remove('_method');
            $request->query->remove('_method');
            $response = $next($request);
            $allow = $response->headers->get('Allow');
            if ($request->getRealMethod() === 'OPTIONS' && $response->isSuccessful() && $allow !== null) {
                $methods = array_diff(array_map('trim', explode(',', $allow)), ['HEAD']);
                $response = response()->json(['ok' => false, 'error' => 'method_not_allowed'], 405, [
                    'Allow' => implode(', ', $methods),
                ]);
            }
        }

        $response->headers->set('Cache-Control', 'private, no-store');
        $response->headers->set('X-Content-Type-Options', 'nosniff');

        return $response;
    }
}
