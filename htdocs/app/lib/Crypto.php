<?php
declare(strict_types=1);

/** Secrets at rest (SMTP password, API keys, 2FA seeds) are encrypted with the app key. */
final class Crypto
{
    public static function newKey(): string { return base64_encode(random_bytes(32)); }

    private static function key(): string
    {
        $k = base64_decode((string) Config::get('app_key', ''), true);
        if (!$k || strlen($k) !== 32) throw new RuntimeException('Missing app key');
        return $k;
    }

    public static function encrypt(string $plain): string
    {
        if ($plain === '') return '';
        $key = self::key();
        if (function_exists('sodium_crypto_secretbox')) {
            $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
            return 'v1:' . base64_encode($nonce . sodium_crypto_secretbox($plain, $nonce, $key));
        }
        $iv = random_bytes(12); $tag = '';
        $c = openssl_encrypt($plain, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag);
        return 'v2:' . base64_encode($iv . $tag . $c);
    }

    public static function decrypt(?string $cipher): string
    {
        if (!$cipher) return '';
        $raw = base64_decode(substr($cipher, 3), true);
        if ($raw === false) return '';
        $key = self::key();
        if (str_starts_with($cipher, 'v1:') && function_exists('sodium_crypto_secretbox_open')) {
            $n = SODIUM_CRYPTO_SECRETBOX_NONCEBYTES;
            $p = sodium_crypto_secretbox_open(substr($raw, $n), substr($raw, 0, $n), $key);
            return $p === false ? '' : $p;
        }
        if (str_starts_with($cipher, 'v2:')) {
            $p = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', $key, OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16));
            return $p === false ? '' : $p;
        }
        return '';
    }

    /** URL-safe random token. */
    public static function token(int $bytes = 32): string { return rtrim(strtr(base64_encode(random_bytes($bytes)), '+/', '-_'), '='); }

    public static function hash(string $v): string { return hash('sha256', $v); }
}
