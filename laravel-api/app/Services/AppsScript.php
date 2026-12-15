<?php

namespace App\Services;

use App\Exceptions\UpstreamUnavailable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

final class AppsScript
{
    public function call(string $service, string $action, array $fields = []): object
    {
        $connection = $this->connection($service);
        $payload = ['token' => $connection->token, 'action' => $action] + $fields;
        // The upload POST includes the Base64 transfer and a Drive write before it redirects.
        $uploadsPhoto = $service === 'census' && in_array($action, ['adminUploadPhoto', 'submit'], true);
        $timeout = $uploadsPhoto ? 45 : 12;
        $http = Http::acceptJson()->withoutRedirecting()->connectTimeout(5)->timeout($timeout);

        try {
            $response = $http->post($connection->url, $payload);
            if (in_array($response->status(), [302, 303], true)) {
                $location = $response->header('Location');
                if (! preg_match('~\Ahttps://script\.googleusercontent\.com/macros/echo\?[^\r\n]+\z~', $location)) {
                    throw new UpstreamUnavailable('Unexpected Apps Script redirect.');
                }
                // The Content Service redirect is a result URL. Fetch it without the POST body or token.
                $response = Http::acceptJson()->withoutRedirecting()->connectTimeout(5)->timeout(12)->get($location);
            }
        } catch (ConnectionException) {
            throw new UpstreamUnavailable('Could not connect to Apps Script.');
        }

        $result = json_decode($response->body());
        if ($response->status() !== 200 || ! is_object($result)
            || in_array($result->error ?? null, ['unauthorized', 'source_unavailable'], true)) {
            throw new UpstreamUnavailable('Apps Script did not return a usable response.');
        }

        return $result;
    }

    private function connection(string $service): object
    {
        $directory = config('westroops.connection_directory');
        $file = is_string($directory) && $directory !== ''
            ? realpath($directory.DIRECTORY_SEPARATOR.$service.'-connection.json')
            : false;

        // Keep credentials outside the entire repository when the API lives alongside the legacy site.
        $checkout = is_dir(base_path('../outputs/westroops')) ? dirname(base_path()) : base_path();
        $checkout = rtrim(realpath($checkout) ?: $checkout, '\\/').DIRECTORY_SEPARATOR;
        if ($file === false || strncasecmp($file, $checkout, strlen($checkout)) === 0 || ! is_readable($file)) {
            throw new UpstreamUnavailable('Apps Script connection file is unavailable.');
        }

        $connection = json_decode((string) file_get_contents($file));
        if (! is_string($connection->url ?? null)
            || ! preg_match('~\Ahttps://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec\z~', $connection->url)
            || ! is_string($connection->token ?? null)
            || ! preg_match('~\A[a-f0-9]{64}\z~', $connection->token)) {
            throw new UpstreamUnavailable('Invalid Apps Script connection file.');
        }

        return $connection;
    }
}
