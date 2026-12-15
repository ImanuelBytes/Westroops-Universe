<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

final class ApiContractTest extends TestCase
{
    private const MEMBER = '12345678-abcd-1234-5678-123456789abc';
    private const ROSTER_URL = 'https://script.google.com/macros/s/fixture-roster/exec';
    private const CENSUS_URL = 'https://script.google.com/macros/s/fixture-census/exec';
    private const RESULT_URL = 'https://script.googleusercontent.com/macros/echo?fixture=result';

    private string $fixtureDirectory;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
        $this->fixtureDirectory = sys_get_temp_dir().DIRECTORY_SEPARATOR.'westroops-test-'.bin2hex(random_bytes(8));
        mkdir($this->fixtureDirectory, 0700);
        foreach (['census' => self::CENSUS_URL, 'roster' => self::ROSTER_URL] as $service => $url) {
            file_put_contents($this->fixtureDirectory.'/'.$service.'-connection.json', json_encode([
                'url' => $url,
                'token' => str_repeat('a', 64),
            ], JSON_THROW_ON_ERROR));
        }
        config(['westroops.connection_directory' => $this->fixtureDirectory]);
    }

    protected function tearDown(): void
    {
        if (isset($this->fixtureDirectory)) {
            unlink($this->fixtureDirectory.'/census-connection.json');
            unlink($this->fixtureDirectory.'/roster-connection.json');
            rmdir($this->fixtureDirectory);
        }
        parent::tearDown();
    }

    public function test_activities_uses_the_roster_connection_and_fetches_the_redirect_without_a_body(): void
    {
        Http::fake([
            self::ROSTER_URL => Http::response('', 302, ['Location' => self::RESULT_URL]),
            self::RESULT_URL => Http::response(['ok' => true, 'activities' => [['title' => 'Ibadah']]]),
        ]);

        $response = $this->get('/api/activities')->assertOk()->assertExactJson([
            'activities' => [['title' => 'Ibadah']],
        ])->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
        Http::assertSent(fn (Request $request) => $request->url() === self::ROSTER_URL
            && $request->method() === 'POST' && $request['action'] === 'activities');
        Http::assertSent(fn (Request $request) => $request->url() === self::RESULT_URL
            && $request->method() === 'GET' && $request->body() === '');
        Http::assertSentCount(2);
    }

    public function test_roster_only_exposes_public_fields_and_photos_are_served_with_their_mime_type(): void
    {
        Http::fake([self::ROSTER_URL => fn (Request $request) => Http::response(match ($request['action']) {
            'list' => ['ok' => true, 'members' => [
                ['id' => self::MEMBER, 'nama' => 'Nama Lengkap Privat', 'namaPanggilan' => 'Contoh', 'hasPhoto' => true, 'email' => 'private@example.test'],
                ['id' => 'abcdef00-abcd-1234-5678-123456789abc', 'nama' => 'Anggota Tanpa Nama Panggilan'],
                ['id' => 'invalid', 'nama' => 'Invalid'],
            ]],
            'photo' => ['ok' => true, 'mime' => 'image/png', 'base64' => base64_encode('photo bytes')],
        })]);

        $this->get('/api/roster')->assertOk()->assertExactJson(['members' => [[
            'nama' => 'Contoh', 'namaPanggilan' => 'Contoh', 'umur' => null, 'kelompok' => '', 'lewatBatas' => false,
            'asalGereja' => '', 'minat' => [], 'foto' => '/api/roster/photo/'.self::MEMBER,
        ]]]);
        $this->get('/api/roster/photo/'.self::MEMBER)
            ->assertOk()->assertHeader('Content-Type', 'image/png')->assertContent('photo bytes');
        $this->get('/api/roster/photo/invalid')->assertNotFound()->assertJsonPath('error', 'not_found');
        Http::assertSent(fn (Request $request) => $request['action'] === 'photo' && $request['memberId'] === self::MEMBER);
    }

    public function test_census_and_admin_requests_keep_the_existing_apps_script_payload(): void
    {
        Http::fake([self::CENSUS_URL => Http::response(['ok' => true])]);

        $this->post('/api/census/begin')->assertOk()->assertJsonPath('ok', true);
        $this->postJson('/api/census/submit', ['token' => 'census-session', 'nama' => ' Contoh ', 'namaPanggilan' => ' Contoh '])->assertOk();
        $this->postJson('/api/content', [
            'action' => 'adminUploadPhoto', 'token' => 'client-token', 'sessionToken' => 'admin-session',
        ], ['User-Agent' => 'test-agent'])->assertOk();

        Http::assertSent(fn (Request $request) => $request['action'] === 'begin');
        Http::assertSent(fn (Request $request) => $request['action'] === 'submit'
            && json_decode($request->body(), true)['form'] === ['token' => 'census-session', 'nama' => ' Contoh ', 'namaPanggilan' => 'Contoh']);
        Http::assertSent(fn (Request $request) => $request['action'] === 'adminUploadPhoto'
            && $request['token'] === str_repeat('a', 64)
            && $request['sessionToken'] === 'admin-session' && $request['userAgent'] === 'test-agent');
    }

    public function test_invalid_requests_do_not_reach_apps_script(): void
    {
        Http::fake();
        $this->get('/api/roster', ['Sec-Fetch-Site' => 'cross-site'])
            ->assertForbidden()->assertJsonPath('error', 'cross_site_request');
        $this->post('/api/activities')->assertStatus(405)->assertHeader('Allow', 'GET')
            ->assertJsonPath('error', 'method_not_allowed');
        $this->call('OPTIONS', '/api/activities')->assertStatus(405)->assertHeader('Allow', 'GET');
        $this->call('HEAD', '/api/activities')->assertStatus(405)->assertHeader('Allow', 'GET');
        $this->post('/api/activities', [], ['X-HTTP-Method-Override' => 'GET'])->assertStatus(405);
        $this->get('/api/census/begin')->assertStatus(405)->assertHeader('Allow', 'POST');
        $this->post('/api/census/submit')->assertStatus(415)->assertJsonPath('error', 'expected_json');
        $this->postJson('/api/census/submit', [])->assertBadRequest()->assertJsonPath('error', 'invalid_request');
        $this->postJson('/api/census/submit', ['namaPanggilan' => '  '])->assertUnprocessable()->assertJsonPath('error', 'invalid_nickname');
        $this->postJson('/api/content', ['action' => 'unknown'])->assertBadRequest()->assertJsonPath('error', 'invalid_action');
        $this->postJson('/api/content', ['action' => 'adminUploadPhoto'])->assertUnauthorized()->assertJsonPath('error', 'session_required');
        Http::assertNothingSent();
    }

    public function test_photo_payload_fits_and_requests_over_28_mib_are_rejected(): void
    {
        Http::fake();
        $photo = base64_encode(str_repeat('x', 20 * 1024 * 1024));
        $this->postJson('/api/content', ['action' => 'adminUploadPhoto', 'photo' => $photo])
            ->assertUnauthorized()->assertJsonPath('error', 'session_required');
        unset($photo);

        foreach (['/api/content', '/api/census/submit'] as $path) {
            $this->call('POST', $path, server: [
                'CONTENT_TYPE' => 'application/json',
                'CONTENT_LENGTH' => 28 * 1024 * 1024 + 1,
            ], content: '{}')->assertStatus(413)->assertJsonPath('error', 'payload_too_large');
        }
        Http::assertNothingSent();
    }

    public function test_only_photo_upload_posts_use_the_longer_timeout(): void
    {
        $timeouts = [];
        Http::globalMiddleware(function ($handler) use (&$timeouts) {
            return function ($request, $options) use ($handler, &$timeouts) {
                $timeouts[] = $options['timeout'];

                return $handler($request, $options);
            };
        });
        Http::fake([
            self::CENSUS_URL => Http::response('', 303, ['Location' => self::RESULT_URL]),
            self::RESULT_URL => Http::response(['ok' => true]),
        ]);

        $this->postJson('/api/content', ['action' => 'adminLogin'])->assertOk();
        $this->postJson('/api/content', ['action' => 'adminUploadPhoto', 'sessionToken' => 'fixture'])->assertOk();
        $this->postJson('/api/census/submit', ['namaPanggilan' => 'Contoh', 'fotoBase64' => 'aW1hZ2U='])->assertOk();

        $this->assertSame([12, 12, 45, 12, 45, 12], $timeouts);
    }

    public function test_an_unexpected_redirect_is_not_followed(): void
    {
        Http::fake([self::ROSTER_URL => Http::response('', 302, ['Location' => 'https://example.test/'])]);

        $this->get('/api/roster')->assertStatus(503)->assertExactJson([
            'ok' => false, 'error' => 'service_unavailable',
        ]);
        Http::assertSentCount(1);
    }
}
