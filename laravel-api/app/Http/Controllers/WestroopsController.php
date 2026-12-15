<?php

namespace App\Http\Controllers;

use App\Exceptions\UpstreamUnavailable;
use App\Services\AppsScript;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class WestroopsController
{
    public const MEMBER_ID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

    private const MAX_JSON_BYTES = 28 * 1024 * 1024;
    private const MAX_ROSTER_PHOTO_BYTES = 5 * 1024 * 1024;
    private const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
    private const CONTENT_ACTIONS = [
        'getContent', 'getFormConfig', 'track', 'adminLogin', 'adminLogout',
        'adminListUsers', 'adminAddUser', 'adminDeleteUser', 'adminSaveContent',
        'adminSaveFormConfig', 'adminAuditLog', 'adminUploadPhoto',
    ];

    public function __construct(private readonly AppsScript $appsScript) {}

    public function activities(Request $request): JsonResponse
    {
        $this->requireGet($request);
        $result = $this->appsScript->call('roster', 'activities');
        if (($result->ok ?? false) !== true || ! is_array($result->activities ?? null)) {
            throw new UpstreamUnavailable('Invalid activity list response.');
        }

        return response()->json(['activities' => $result->activities], options: JSON_UNESCAPED_UNICODE);
    }

    public function roster(Request $request): JsonResponse
    {
        $this->requireGet($request);
        $result = $this->appsScript->call('roster', 'list');
        if (($result->ok ?? false) !== true || ! is_array($result->members ?? null)) {
            throw new UpstreamUnavailable('Invalid member list response.');
        }

        $members = [];
        foreach ($result->members as $member) {
            $id = $member->id ?? '';
            $nickname = $member->namaPanggilan ?? '';
            if (! is_string($id) || ! preg_match('~\A'.self::MEMBER_ID.'\z~', $id)
                || ! is_string($nickname) || trim($nickname) === '') {
                continue;
            }
            $members[] = [
                'nama' => trim($nickname),
                'namaPanggilan' => trim($nickname),
                'umur' => $member->umur ?? null,
                'kelompok' => $member->kelompok ?? '',
                'lewatBatas' => $member->lewatBatas ?? false,
                'asalGereja' => $member->asalGereja ?? '',
                'minat' => $member->minat ?? [],
                'foto' => ($member->hasPhoto ?? false) ? '/api/roster/photo/'.$id : null,
            ];
        }

        return response()->json(['members' => $members], options: JSON_UNESCAPED_UNICODE);
    }

    public function photo(Request $request, string $id): Response
    {
        $this->requireGet($request);
        $image = $this->appsScript->call('roster', 'photo', ['memberId' => $id]);
        if (($image->error ?? null) === 'not_found') {
            $this->fail(404, 'not_found');
        }
        if (($image->ok ?? false) !== true || ! in_array($image->mime ?? '', self::PHOTO_TYPES, true)
            || ! is_string($image->base64 ?? null)) {
            throw new UpstreamUnavailable('Invalid member photo response.');
        }

        $bytes = base64_decode($image->base64, true);
        if ($bytes === false || $bytes === '' || strlen($bytes) > self::MAX_ROSTER_PHOTO_BYTES) {
            throw new UpstreamUnavailable('Invalid member photo data.');
        }

        return response($bytes, 200, ['Content-Type' => $image->mime]);
    }

    public function beginCensus(): JsonResponse
    {
        return response()->json($this->appsScript->call('census', 'begin'), options: JSON_UNESCAPED_UNICODE);
    }

    public function submitCensus(Request $request): JsonResponse
    {
        $form = $this->requestJson($request);
        $nickname = $form->namaPanggilan ?? null;
        if (! is_string($nickname) || trim($nickname) === '' || mb_strlen(trim($nickname)) > 60) {
            $this->fail(422, 'invalid_nickname');
        }
        $form->namaPanggilan = trim($nickname);

        return response()->json($this->appsScript->call('census', 'submit', ['form' => $form]), options: JSON_UNESCAPED_UNICODE);
    }

    public function content(Request $request): JsonResponse
    {
        $body = (array) $this->requestJson($request);
        $action = $body['action'] ?? '';
        if (! in_array($action, self::CONTENT_ACTIONS, true)) {
            $this->fail(400, 'invalid_action');
        }
        if (str_starts_with($action, 'admin') && $action !== 'adminLogin') {
            $session = $body['sessionToken'] ?? null;
            if (! is_string($session) || trim($session) === '') {
                $this->fail(401, 'session_required');
            }
        }

        unset($body['token'], $body['action']);
        $body['userAgent'] = substr($request->userAgent() ?? '', 0, 200);

        return response()->json($this->appsScript->call('census', $action, $body), options: JSON_UNESCAPED_UNICODE);
    }

    private function requestJson(Request $request): object
    {
        $type = strtolower(trim(explode(';', $request->header('Content-Type', ''), 2)[0]));
        if ($type !== 'application/json') {
            $this->fail(415, 'expected_json');
        }
        // A 20 MiB photo expands to about 26.7 MiB in Base64 before JSON metadata.
        if ((int) $request->header('Content-Length', '0') > self::MAX_JSON_BYTES) {
            $this->fail(413, 'payload_too_large');
        }
        $raw = stream_get_contents($request->getContent(asResource: true), self::MAX_JSON_BYTES + 1);
        if ($raw !== false && strlen($raw) > self::MAX_JSON_BYTES) {
            $this->fail(413, 'payload_too_large');
        }
        $body = $raw === false ? null : json_decode($raw);
        if (! is_object($body)) {
            $this->fail(400, 'invalid_request');
        }

        return $body;
    }

    private function requireGet(Request $request): void
    {
        if ($request->getRealMethod() !== 'GET') {
            $this->fail(405, 'method_not_allowed', ['Allow' => 'GET']);
        }
    }

    private function fail(int $status, string $error, array $headers = []): never
    {
        throw new HttpResponseException(response()->json(['ok' => false, 'error' => $error], $status, $headers));
    }
}
