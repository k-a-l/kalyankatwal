<?php
declare(strict_types=1);

final class Http
{
    private static ?array $body = null;

    public static function method(): string { return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'); }

    /** JSON body (or form fields) as an array. */
    public static function input(): array
    {
        if (self::$body !== null) return self::$body;
        $type = $_SERVER['CONTENT_TYPE'] ?? '';
        if (str_contains($type, 'application/json')) {
            $raw = file_get_contents('php://input', false, null, 0, 2_000_000) ?: '';
            $j = json_decode($raw, true);
            self::$body = is_array($j) ? $j : [];
        } else {
            self::$body = $_POST;
        }
        return self::$body;
    }

    public static function str(array $src, string $key, int $max = 2000): string
    {
        $v = $src[$key] ?? '';
        if (!is_scalar($v)) return '';
        $v = trim((string) $v);
        return mb_substr($v, 0, $max);
    }

    /** Client IP — Cloudflare sends the visitor's address in CF-Connecting-IP. */
    public static function ip(): string
    {
        foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_REAL_IP'] as $h) {
            $v = $_SERVER[$h] ?? '';
            if ($v && filter_var($v, FILTER_VALIDATE_IP)) return $v;
        }
        $xf = explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')[0] ?? '';
        if ($xf && filter_var(trim($xf), FILTER_VALIDATE_IP)) return trim($xf);
        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }

    public static function country(): ?string
    {
        $c = strtoupper($_SERVER['HTTP_CF_IPCOUNTRY'] ?? '');
        return preg_match('/^[A-Z]{2}$/', $c) && $c !== 'XX' && $c !== 'T1' ? $c : null;
    }

    public static function userAgent(): string { return mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255); }

    public static function isHttps(): bool
    {
        if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') return true;
        if (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https') return true;
        return str_contains($_SERVER['HTTP_CF_VISITOR'] ?? '', 'https');
    }

    /** Site base URL without a trailing slash, e.g. https://kalyankatwal.com.np */
    public static function baseUrl(): string
    {
        $cfg = rtrim((string) Config::get('site_url', ''), '/');
        if ($cfg) return $cfg;
        $host = preg_replace('/[^a-z0-9.\-:\[\]]/i', '', $_SERVER['HTTP_HOST'] ?? 'localhost');
        return (self::isHttps() ? 'https' : 'http') . '://' . $host;
    }

    public static function noCache(): void
    {
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        header('Pragma: no-cache');
    }

    public static function securityHeaders(bool $admin = false): void
    {
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: same-origin');
        if ($admin) {
            header('X-Frame-Options: DENY');
            header('X-Robots-Tag: noindex, nofollow');
            header("Permissions-Policy: camera=(), microphone=(), geolocation=()");
            header("Content-Security-Policy: default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com https://unpkg.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self'; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
        }
    }

    public static function json(mixed $data, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        self::noCache();
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function ok(mixed $data = null): void { self::json(['ok' => true, 'data' => $data]); }

    public static function fail(string $error, int $status = 400, array $extra = []): void
    {
        self::json(['ok' => false, 'error' => $error] + $extra, $status);
    }

    public static function redirect(string $to): void { header('Location: ' . $to, true, 303); exit; }
}
