<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');

const MIB = 1024 * 1024;
const MEMBER_ID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const CONTENT_ACTIONS = [
    'getContent', 'getFormConfig', 'track', 'adminLogin', 'adminLogout',
    'adminListUsers', 'adminAddUser', 'adminDeleteUser', 'adminSaveContent',
    'adminSaveFormConfig', 'adminAuditLog', 'adminUploadPhoto',
];

function sendJson(int $status, $payload)
{
    $body = json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    exit($body);
}

function requireMethod(string $method): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $method) {
        header('Allow: ' . $method);
        sendJson(405, ['ok' => false, 'error' => 'method_not_allowed']);
    }
}

function requestJson(int $limit): object
{
    $type = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '', 2)[0]));
    if ($type !== 'application/json') {
        sendJson(415, ['ok' => false, 'error' => 'expected_json']);
    }
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $limit) {
        sendJson(413, ['ok' => false, 'error' => 'payload_too_large']);
    }
    $raw = file_get_contents('php://input', false, null, 0, $limit + 1);
    if ($raw !== false && strlen($raw) > $limit) {
        sendJson(413, ['ok' => false, 'error' => 'payload_too_large']);
    }
    $body = $raw === false ? null : json_decode($raw);
    if (!is_object($body)) {
        sendJson(400, ['ok' => false, 'error' => 'invalid_request']);
    }
    return $body;
}

function readConnection(string $service): object
{
    // In DirectAdmin, the default points one level above the private Git checkout.
    $directory = getenv('WESTROOPS_CONFIG_DIR') ?: dirname(__DIR__, 4);
    $checkout = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR;
    $file = realpath($directory . DIRECTORY_SEPARATOR . $service . '-connection.json');
    if ($file === false || strncasecmp($file, $checkout, strlen($checkout)) === 0 || !is_readable($file)) {
        throw new RuntimeException('connection file missing, inaccessible, or inside checkout');
    }
    $connection = json_decode((string) file_get_contents($file));
    if (!is_string($connection->url ?? null)
        || !preg_match('~\Ahttps://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec\z~', $connection->url)
        || !is_string($connection->token ?? null)
        || !preg_match('~\A[a-f0-9]{64}\z~', $connection->token)) {
        throw new RuntimeException('invalid connection file');
    }
    return $connection;
}

function googleRequest(string $url, ?string $body = null): array
{
    if (!extension_loaded('curl')) {
        throw new RuntimeException('PHP cURL extension unavailable');
    }
    $handle = curl_init($url);
    $options = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
    ];
    if ($body !== null) {
        $options[CURLOPT_POST] = true;
        $options[CURLOPT_POSTFIELDS] = $body;
        $options[CURLOPT_HTTPHEADER][] = 'Content-Type: application/json';
    }
    curl_setopt_array($handle, $options);
    $result = curl_exec($handle);
    if ($result === false) {
        throw new RuntimeException('upstream cURL error ' . curl_errno($handle));
    }
    return [
        curl_getinfo($handle, CURLINFO_RESPONSE_CODE),
        curl_getinfo($handle, CURLINFO_REDIRECT_URL),
        $result,
    ];
}

function appsScript(string $service, string $action, array $fields = []): object
{
    $connection = readConnection($service);
    $body = json_encode(['token' => $connection->token, 'action' => $action] + $fields, JSON_THROW_ON_ERROR);
    [$status, $location, $response] = googleRequest($connection->url, $body);

    // Google Content Service returns the result at a one-time URL. Never forward the POST or token to it.
    if (in_array($status, [302, 303], true)) {
        if (!is_string($location) || !preg_match('~\Ahttps://script\.googleusercontent\.com/macros/echo\?[^\r\n]+\z~', $location)) {
            throw new RuntimeException('unexpected upstream redirect');
        }
        [$status, , $response] = googleRequest($location);
    }
    if ($status !== 200) {
        throw new RuntimeException('upstream HTTP ' . $status);
    }
    $result = json_decode($response);
    if (!is_object($result)) {
        throw new RuntimeException('upstream did not return JSON');
    }
    if (in_array($result->error ?? null, ['unauthorized', 'source_unavailable'], true)) {
        throw new RuntimeException('Apps Script rejected the connection or could not reach its data');
    }
    return $result;
}

function serveDirectory()
{
    $result = appsScript('roster', 'list');
    if (($result->ok ?? false) !== true || !is_array($result->members ?? null)) {
        throw new RuntimeException('invalid member list response');
    }
    $members = [];
    foreach ($result->members as $member) {
        $id = $member->id ?? '';
        $nickname = $member->namaPanggilan ?? '';
        if (!is_string($id) || !preg_match('~\A' . MEMBER_ID . '\z~', $id)
            || !is_string($nickname) || trim($nickname) === '') {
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
            'foto' => ($member->hasPhoto ?? false) ? '/api/roster/photo/' . $id : null,
        ];
    }
    sendJson(200, ['members' => $members]);
}

function servePhoto(string $id)
{
    $image = appsScript('roster', 'photo', ['memberId' => $id]);
    if (($image->error ?? '') === 'not_found') {
        sendJson(404, ['ok' => false, 'error' => 'not_found']);
    }
    if (($image->ok ?? false) !== true || !in_array($image->mime ?? '', PHOTO_TYPES, true) || !is_string($image->base64 ?? null)) {
        throw new RuntimeException('invalid photo response');
    }
    $bytes = base64_decode($image->base64, true);
    if ($bytes === false || $bytes === '' || strlen($bytes) > 5 * MIB) {
        throw new RuntimeException('invalid photo data');
    }
    header('Content-Type: ' . $image->mime);
    exit($bytes);
}

$route = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
    sendJson(403, ['ok' => false, 'error' => 'cross_site_request']);
}

try {
    switch ($route) {
        case '/api/activities':
            requireMethod('GET');
            $schedule = appsScript('roster', 'activities');
            if (($schedule->ok ?? false) !== true || !is_array($schedule->activities ?? null)) {
                throw new RuntimeException('invalid activities response');
            }
            sendJson(200, ['activities' => $schedule->activities]);
        case '/api/roster':
            requireMethod('GET');
            serveDirectory();
        case '/api/census/begin':
            requireMethod('POST');
            sendJson(200, appsScript('census', 'begin'));
        case '/api/census/submit':
            requireMethod('POST');
            // 20 MiB raw photo inflates to ~26.7 MiB as base64; round up for JSON overhead.
            sendJson(200, appsScript('census', 'submit', ['form' => requestJson(28 * MIB)]));
        case '/api/content':
            requireMethod('POST');
            // adminUploadPhoto_ allows photos up to 20 MiB raw; base64 inflates that to
            // roughly 26.7 MiB before JSON overhead, so the body limit must clear that.
            $body = (array) requestJson(28 * MIB);
            $action = $body['action'] ?? '';
            if (!in_array($action, CONTENT_ACTIONS, true)) {
                sendJson(400, ['ok' => false, 'error' => 'invalid_action']);
            }
            if (strncmp($action, 'admin', 5) === 0 && $action !== 'adminLogin') {
                $session = $body['sessionToken'] ?? null;
                if (!is_string($session) || trim($session) === '') {
                    sendJson(401, ['ok' => false, 'error' => 'session_required']);
                }
            }
            unset($body['token'], $body['action']);
            $body['userAgent'] = substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 200);
            sendJson(200, appsScript('census', $action, $body));
    }

    if (is_string($route) && preg_match('~\A/api/roster/photo/(' . MEMBER_ID . ')\z~', $route, $match)) {
        requireMethod('GET');
        servePhoto($match[1]);
    }
    sendJson(404, ['ok' => false, 'error' => 'not_found']);
} catch (RuntimeException $error) {
    error_log('[Westroops API] ' . $error->getMessage());
    sendJson(503, ['ok' => false, 'error' => 'service_unavailable']);
} catch (Throwable $error) {
    error_log('[Westroops API] Unexpected ' . get_class($error));
    sendJson(503, ['ok' => false, 'error' => 'service_unavailable']);
}
