<?php
declare(strict_types=1);

/** Fixed-window rate limiting stored in MySQL (works on shared hosting without Redis). */
final class RateLimit
{
    /** Records a hit and returns true while the caller is within $limit hits per $window seconds. */
    public static function hit(string $bucket, string $key, int $limit, int $window): bool
    {
        $k = Crypto::hash($bucket . '|' . strtolower($key));
        Db::q('INSERT INTO rate_limits (bucket, rkey, hits, window_start) VALUES (?, ?, 1, UTC_TIMESTAMP())
               ON DUPLICATE KEY UPDATE
                 hits = IF(window_start < UTC_TIMESTAMP() - INTERVAL ? SECOND, 1, hits + 1),
                 window_start = IF(window_start < UTC_TIMESTAMP() - INTERVAL ? SECOND, UTC_TIMESTAMP(), window_start)',
            [$bucket, $k, $window, $window]);
        $hits = (int) Db::val('SELECT hits FROM rate_limits WHERE bucket = ? AND rkey = ?', [$bucket, $k]);
        if (random_int(1, 200) === 1) Db::q('DELETE FROM rate_limits WHERE window_start < UTC_TIMESTAMP() - INTERVAL 2 DAY');
        return $hits <= $limit;
    }

    public static function clear(string $bucket, string $key): void
    {
        Db::q('DELETE FROM rate_limits WHERE bucket = ? AND rkey = ?', [$bucket, Crypto::hash($bucket . '|' . strtolower($key))]);
    }
}
