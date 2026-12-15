<?php
declare(strict_types=1);

/** Cookie-free visitor statistics: a daily-rotating, salted hash identifies a visit; no IPs are stored. */
final class Analytics
{
    private const TYPES = ['view', 'stop', 'panel', 'project', 'chat', 'contact', 'resume', 'outbound', 'board', 'skip', 'section', 'app'];

    public static function track(array $in): void
    {
        if (!Settings::bool('analytics.enabled')) return;
        $type = (string) ($in['type'] ?? '');
        if (!in_array($type, self::TYPES, true)) return;
        $ua = Http::userAgent();
        if ($ua === '' || preg_match('/bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python|httpclient/i', $ua)) return;
        $day = gmdate('Y-m-d');
        $session = substr(hash('sha256', $day . '|' . Http::ip() . '|' . $ua . '|' . Config::get('app_key')), 0, 16);
        if (!RateLimit::hit('track', $session, 400, 86400)) return;
        $site = in_array($in['site'] ?? '', ['ride', 'classic'], true) ? $in['site'] : 'ride';
        $label = mb_substr(trim(strip_tags((string) ($in['label'] ?? ''))), 0, 120) ?: null;
        $ref = null;
        if ($type === 'view' && !empty($in['ref'])) {
            $host = strtolower((string) parse_url((string) $in['ref'], PHP_URL_HOST));
            $own = strtolower((string) parse_url(Http::baseUrl(), PHP_URL_HOST));
            if ($host && $host !== $own && !str_ends_with($host, '.' . $own)) $ref = mb_substr(preg_replace('/^www\./', '', $host), 0, 120);
        }
        $device = preg_match('/iPad|Tablet|Kindle|Silk/i', $ua) ? 'tablet' : (preg_match('/Mobi|Android|iPhone/i', $ua) ? 'mobile' : 'desktop');
        Db::insert('analytics_events', ['day' => $day, 'session' => $session, 'site' => $site, 'type' => $type, 'label' => $label, 'referrer' => $ref, 'device' => $device, 'country' => Http::country()]);
        if (random_int(1, 400) === 1) {
            $keep = max(7, Settings::int('analytics.retention_days'));
            Db::q('DELETE FROM analytics_events WHERE day < UTC_DATE() - INTERVAL ? DAY', [$keep]);
        }
    }

    public static function summary(int $days = 30): array
    {
        $days = max(1, min(365, $days));
        $from = gmdate('Y-m-d', time() - ($days - 1) * 86400);
        $daily = [];
        for ($i = $days - 1; $i >= 0; $i--) $daily[gmdate('Y-m-d', time() - $i * 86400)] = ['views' => 0, 'visitors' => 0];
        foreach (Db::all("SELECT day, COUNT(*) AS views, COUNT(DISTINCT session) AS visitors FROM analytics_events WHERE type = 'view' AND day >= ? GROUP BY day", [$from]) as $r) {
            $daily[$r['day']] = ['views' => (int) $r['views'], 'visitors' => (int) $r['visitors']];
        }
        $top = static fn(string $type, string $col = 'label', int $n = 8) => Db::all("SELECT $col AS name, COUNT(*) AS n FROM analytics_events WHERE type = ? AND day >= ? AND $col IS NOT NULL GROUP BY $col ORDER BY n DESC LIMIT $n", [$type, $from]);
        $count = static fn(string $type) => (int) Db::val('SELECT COUNT(*) FROM analytics_events WHERE type = ? AND day >= ?', [$type, $from]);
        $app = static fn(string $label) => (int) Db::val("SELECT COUNT(*) FROM analytics_events WHERE type = 'app' AND label = ? AND day >= ?", [$label, $from]);
        return [
            'days' => $days,
            'daily' => array_map(static fn($d, $v) => ['day' => $d] + $v, array_keys($daily), array_values($daily)),
            'totals' => [
                'views' => array_sum(array_column($daily, 'views')),
                'visitors' => array_sum(array_column($daily, 'visitors')),
                'chats' => $count('chat'), 'contacts' => $count('contact'), 'resume' => $count('resume'), 'projects' => $count('project'),
                'appInstalls' => $app('install'), 'appOpens' => $app('open'),
            ],
            'stops' => $top('stop'), 'projects' => $top('project'), 'outbound' => $top('outbound'), 'boards' => $top('board'),
            'countries' => $top('view', 'country', 10), 'devices' => $top('view', 'device', 4), 'referrers' => $top('view', 'referrer', 8), 'sites' => $top('view', 'site', 2),
        ];
    }
}
