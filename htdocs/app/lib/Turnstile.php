<?php
declare(strict_types=1);

/** Cloudflare Turnstile (free, privacy-friendly CAPTCHA) — optional on login and on public forms. */
final class Turnstile
{
    public static function enabledFor(string $where): bool
    {
        if (Settings::get('security.turnstile_site_key') === '' || Settings::get('security.turnstile_secret') === '') return false;
        return Settings::bool($where === 'login' ? 'security.turnstile_login' : 'security.turnstile_public');
    }

    public static function siteKey(): string { return Settings::get('security.turnstile_site_key'); }

    public static function verify(?string $token): bool
    {
        if (!$token) return false;
        $payload = http_build_query(['secret' => Settings::get('security.turnstile_secret'), 'response' => $token, 'remoteip' => Http::ip()]);
        $res = Net::post('https://challenges.cloudflare.com/turnstile/v0/siteverify', $payload, ['Content-Type: application/x-www-form-urlencoded'], 8);
        $j = json_decode($res['body'] ?? '', true);
        return is_array($j) && !empty($j['success']);
    }
}
