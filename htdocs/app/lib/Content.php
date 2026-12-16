<?php
declare(strict_types=1);

/**
 * Builds the public content snapshot from the database and publishes it as /data/content.json.
 * Visitors only ever download that static file — no PHP or MySQL work per page view.
 */
final class Content
{
    public static function build(): array
    {
        $p = Db::one('SELECT * FROM profile WHERE id = 1') ?? [];
        $col = static fn(string $sql, array $a = []) => array_column(Db::all($sql, $a), 'v');
        $profile = [
            'name' => $p['name'] ?? '', 'firstName' => $p['first_name'] ?? '', 'title' => $p['title'] ?? '', 'classicRole' => $p['classic_role'] ?: ($p['title'] ?? ''),
            'tagline' => $p['tagline'] ?? '', 'email' => $p['email'] ?? '', 'phone' => $p['phone'] ?? '', 'location' => $p['location'] ?? '',
            'timezone' => $p['timezone'] ?? 'Asia/Kathmandu', 'availability' => $p['availability'] ?? '', 'available' => (bool) ($p['is_available'] ?? 1),
            'portrait' => $p['portrait'] ?? '', 'resume' => $p['resume'] ?? '', 'intro' => $p['intro'] ?? '',
            'bio' => $col('SELECT body AS v FROM profile_bio WHERE profile_id = 1 ORDER BY sort, id'),
            'interests' => $col('SELECT label AS v FROM profile_interests WHERE profile_id = 1 ORDER BY sort, id'),
            'stats' => Db::all('SELECT value, label FROM profile_stats WHERE profile_id = 1 AND visible = 1 ORDER BY sort, id'),
            'socials' => Db::all('SELECT label, COALESCE(handle, \'\') AS handle, url, COALESCE(icon, \'link\') AS icon FROM socials WHERE profile_id = 1 AND visible = 1 AND url IS NOT NULL AND url <> \'\' ORDER BY sort, id'),
        ];

        $tagsFor = static function (string $junction, string $fk): array {
            $out = [];
            foreach (Db::all("SELECT j.`$fk` AS id, t.name FROM `$junction` j JOIN tags t ON t.id = j.tag_id ORDER BY j.sort, t.name") as $r) $out[$r['id']][] = $r['name'];
            return $out;
        };
        $childrenFor = static function (string $table, string $fk, string $c): array {
            $out = [];
            foreach (Db::all("SELECT `$fk` AS id, `$c` AS v FROM `$table` ORDER BY sort, id") as $r) $out[$r['id']][] = $r['v'];
            return $out;
        };

        $pts = $childrenFor('experience_points', 'experience_id', 'body');
        $etags = $tagsFor('experience_tags', 'experience_id');
        $experience = array_map(static fn($x) => [
            'period' => $x['period'], 'type' => $x['type_label'] ?? '', 'kind' => $x['kind'], 'role' => $x['role'], 'org' => $x['org'], 'orgUrl' => $x['org_url'] ?? '',
            'place' => $x['place'] ?? '', 'desc' => $x['description'] ?? '', 'points' => $pts[$x['id']] ?? [], 'tags' => $etags[$x['id']] ?? [],
        ], Db::all('SELECT * FROM experiences WHERE visible = 1 ORDER BY sort, id'));

        $groups = Db::all('SELECT id, name, COALESCE(NULLIF(label, \'\'), name) AS label, color FROM skill_groups WHERE visible = 1 ORDER BY sort, id');
        $gname = array_column($groups, 'name', 'id');
        $skills = [];
        foreach (Db::all('SELECT * FROM skills WHERE visible = 1 ORDER BY sort, id') as $s) {
            if (!isset($gname[$s['group_id']])) continue;
            $skills[] = ['name' => $s['name'], 'group' => $gname[$s['group_id']], 'desc' => $s['description'] ?? '', 'level' => $s['level'] === null ? null : (int) $s['level']];
        }

        $feats = $childrenFor('project_features', 'project_id', 'body');
        $ptags = $tagsFor('project_tags', 'project_id');
        $projects = array_map(static fn($r) => [
            'id' => $r['slug'], 'title' => $r['title'], 'category' => $r['category'] ?? '', 'status' => $r['status'] ?? '', 'image' => $r['image'] ?? '',
            'desc' => $r['summary'] ?? '', 'ai' => $r['ai_note'] ?? '', 'features' => $feats[$r['id']] ?? [], 'stack' => $ptags[$r['id']] ?? [],
            'demo' => $r['demo_url'] ?? '', 'github' => $r['github_url'] ?? '', 'note' => $r['note'] ?? '', 'featured' => (bool) $r['featured'],
            'world' => (bool) $r['show_in_world'], 'classic' => (bool) $r['show_in_classic'],
        ], Db::all('SELECT * FROM projects WHERE visible = 1 ORDER BY sort, id'));

        $destinations = array_map(static fn($d) => [
            'id' => $d['id'], 'index' => str_pad((string) $d['position'], 2, '0', STR_PAD_LEFT), 'name' => $d['name'], 'section' => $d['section'],
            'kicker' => $d['kicker'] ?? '', 'heading' => $d['heading'] ?? '', 'sub' => $d['sub'] ?? '', 'summary' => $d['summary'] ?? '',
            'hour' => (float) $d['hour'], 'weather' => $d['weather'],
        ], Db::all('SELECT * FROM destinations ORDER BY position'));

        $stags = $tagsFor('service_tags', 'service_id');
        $S = static fn(string $k) => Settings::get($k);
        $B = static fn(string $k) => Settings::bool($k);
        $publicKeys = [];
        foreach (Db::all('SELECT name, key_value FROM api_keys WHERE is_public = 1') as $k) $publicKeys[$k['name']] = Crypto::decrypt($k['key_value']);

        $content = [
            'version' => 1,
            'publishedAt' => gmdate('c'),
            'profile' => $profile,
            'experience' => $experience,
            'skillGroups' => array_map(static fn($g) => ['key' => $g['name'], 'label' => $g['label'], 'color' => $g['color']], $groups),
            'skills' => $skills,
            'projects' => $projects,
            'aiWork' => array_map(static fn($r) => ['where' => $r['place'], 'what' => $r['description']], Db::all('SELECT place, description FROM ai_work WHERE visible = 1 ORDER BY sort, id')),
            'archive' => array_map(static fn($r) => ['name' => $r['name'], 'desc' => $r['description'] ?? '', 'stack' => $r['stack'] ?? '', 'url' => $r['url'] ?? ''], Db::all('SELECT * FROM archive_items WHERE visible = 1 ORDER BY sort, id')),
            'destinations' => $destinations,
            'theme' => ['accent' => $S('theme.accent'), 'accent2' => $S('theme.accent2'), 'accent3' => $S('theme.accent3')],
            'world' => [
                'bikeStyle' => $S('world.bike_style'), 'bikePaint' => $S('world.bike_paint'), 'bikeTrim' => $S('world.bike_trim'), 'dirtPaint' => $S('world.dirt_paint'), 'riderAccent' => $S('world.rider_accent'),
                'season' => $S('world.season'), 'weather' => $S('world.weather'), 'timeMode' => $S('world.time_mode'), 'fixedHour' => (float) $S('world.fixed_hour'),
                'cruiseKmh' => (float) $S('world.cruise_kmh'), 'dwell' => (float) $S('world.dwell_seconds'),
                'animals' => $B('world.animals'), 'yeti' => $B('world.yeti'), 'mist' => $B('world.mist'), 'sand' => $B('world.sand'), 'title3d' => $B('world.title_3d'),
                'introTitle' => $S('world.intro_title') ?: ($profile['name'] ?? ''), 'camera' => $S('world.camera'),
            ],
            'classic' => [
                'services' => array_map(static fn($r) => ['title' => $r['title'], 'desc' => $r['description'] ?? '', 'tags' => $stags[$r['id']] ?? [], 'art' => $r['art']], Db::all('SELECT * FROM classic_services WHERE visible = 1 ORDER BY sort, id')),
                'stats' => array_map(static fn($r) => ['value' => is_numeric($r['value']) ? (float) $r['value'] : $r['value'], 'suffix' => $r['suffix'] ?? '', 'pad' => (int) $r['pad'], 'label' => $r['label']], Db::all('SELECT * FROM classic_stats WHERE visible = 1 ORDER BY sort, id')),
                'playground' => Db::all('SELECT word, caption FROM playground_words WHERE visible = 1 ORDER BY sort, id'),
            ],
            'seo' => ['title' => $S('site.title'), 'classicTitle' => $S('site.classic_title'), 'description' => $S('site.description'), 'keywords' => $S('site.keywords'), 'ogImage' => $S('site.og_image'), 'url' => $S('site.url')],
            'announcement' => ['enabled' => $B('site.announcement_enabled') && $S('site.announcement_text') !== '', 'text' => $S('site.announcement_text'), 'link' => $S('site.announcement_link')],
            'chat' => [
                'enabled' => $B('chat.enabled'), 'title' => $S('chat.title'), 'welcome' => $S('chat.welcome'), 'offline' => $S('chat.offline'), 'askEmail' => $B('chat.ask_email'),
                'contact' => $B('contact.enabled'), 'ai' => $B('chat.ai_enabled'),
                'turnstile' => Turnstile::enabledFor('public') ? Turnstile::siteKey() : null,
            ],
            'assistant' => Assistant::publicConfig(),
            'analytics' => ['enabled' => $B('analytics.enabled')],
            'keys' => (object) $publicKeys,
        ];
        $content['boards'] = self::boards($content);
        return $content;
    }

    /** Billboard specs: per-stop boards (auto text resolved here) + boards along the road. */
    public static function boards(array $c): array
    {
        $S = static fn(string $k) => Settings::get($k);
        $out = ['mode' => $S('boards.mode'), 'scale' => (float) $S('boards.scale'), 'accent' => $S('boards.accent'), 'bg' => $S('boards.bg'), 'text' => $S('boards.text'),
                'footer' => $S('boards.footer'), 'road' => Settings::bool('boards.road'), 'stops' => new stdClass(), 'roadBoards' => []];
        $stops = [];
        foreach (Db::all('SELECT * FROM billboards WHERE visible = 1 ORDER BY sort, id') as $b) {
            $spec = [
                'id' => (int) $b['id'], 'type' => $b['board_type'], 'scale' => (float) $b['scale'], 'accent' => $b['accent_color'], 'bg' => $b['bg_color'], 'text' => $b['text_color'],
                'glow' => (bool) $b['glow'], 'label' => $b['label'] ?? '', 'title' => $b['title'] ?? '', 'sub' => $b['subtitle'] ?? '',
                'lines' => self::lines($b['body']), 'chips' => self::lines($b['chips']),
                'link' => ['type' => $b['link_type'], 'value' => $b['link_value'] ?? ''],
            ];
            if ($b['placement'] === 'stop' && $b['destination_id']) {
                if ($b['content_mode'] === 'auto') $spec = array_merge($spec, self::autoBoard($b['destination_id'], $c, $spec));
                $stops[$b['destination_id']] = $spec;
            } elseif ($b['placement'] === 'road' && $b['road_position'] !== null) {
                $out['roadBoards'][] = $spec + ['at' => (float) $b['road_position'], 'side' => $b['side'], 'distance' => (float) $b['distance']];
            }
        }
        $out['stops'] = (object) $stops;
        return $out;
    }

    private static function lines(?string $s): array { return array_values(array_filter(array_map('trim', preg_split('/\r?\n/', (string) $s)))); }

    /** Text generated from the portfolio content (keeps boards in sync with edits). */
    public static function autoBoard(string $id, array $c, array $spec): array
    {
        $p = $c['profile'];
        $pick = static fn($v, $d) => $v !== '' && $v !== null ? $v : $d;
        $skillsIn = static fn(string $g, int $n) => implode(' · ', array_slice(array_column(array_filter($c['skills'], static fn($s) => $s['group'] === $g), 'name'), 0, $n));
        switch ($id) {
            case 'origin':
                $g = array_column($c['skillGroups'], 'key');
                $l = [$p['location']];
                foreach (array_slice($g, 0, 2) as $k) if ($s = $skillsIn($k, 4)) $l[] = $s;
                $l[] = $p['availability'];
                return ['label' => $pick($spec['label'], 'Introduction'), 'title' => $pick($spec['title'], $p['name']), 'sub' => $pick($spec['sub'], $p['title']), 'lines' => array_values(array_filter($l))];
            case 'roots':
                return ['label' => $pick($spec['label'], 'About me'), 'title' => $pick($spec['title'], 'Rooted in curiosity.'), 'sub' => $pick($spec['sub'], 'Driven by discovery.'),
                        'lines' => array_slice($p['interests'], 0, 3), 'chips' => array_map(static fn($s) => $s['value'] . ' ' . $s['label'], $p['stats'])];
            case 'crossing':
                return ['label' => $pick($spec['label'], 'Experience'), 'title' => $pick($spec['title'], 'The journey so far.'),
                        'lines' => array_map(static fn($x) => $x['role'] . ' — ' . $x['org'] . ' · ' . $x['period'], array_slice($c['experience'], 0, 4))];
            case 'workshop':
                $l = [];
                foreach ($c['skillGroups'] as $g) if ($s = $skillsIn($g['key'], 5)) $l[] = $g['label'] . ' — ' . $s;
                return ['label' => $pick($spec['label'], 'Skills'), 'title' => $pick($spec['title'], 'Tools of the trade.'), 'lines' => array_slice($l, 0, 4)];
            case 'ascent':
                $l = []; $i = 0;
                foreach ($c['projects'] as $pr) { if (!$pr['world']) continue; $l[] = str_pad((string) ++$i, 2, '0', STR_PAD_LEFT) . '  ' . $pr['title'] . ' — ' . $pr['category'] . ($pr['ai'] ? '  · AI' : ''); if ($i >= 5) break; }
                return ['label' => $pick($spec['label'], 'Projects'), 'title' => $pick($spec['title'], "Things I've built."), 'lines' => $l];
            case 'summit':
                $l = [$p['email']];
                foreach ($p['socials'] as $s) {
                    if ($s['label'] === 'GitHub') $l[] = 'github.com/' . ltrim($s['handle'], '@');
                    if ($s['label'] === 'LinkedIn') $l[] = 'LinkedIn · ' . $s['handle'];
                }
                $l[] = $p['availability'];
                return ['label' => $pick($spec['label'], 'Contact'), 'title' => $pick($spec['title'], "Let's build something real."), 'lines' => array_values(array_filter($l))];
        }
        return [];
    }

    /** Writes /data/content.json atomically. */
    public static function publish(?int $userId = null, string $note = ''): array
    {
        $json = json_encode(self::build(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $file = WEB_ROOT . '/' . Config::get('content_file', 'data/content.json');
        $dir = dirname($file);
        if (!is_dir($dir)) @mkdir($dir, 0755, true);
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        if (@file_put_contents($tmp, $json, LOCK_EX) === false || !@rename($tmp, $file)) { @unlink($tmp); throw new RuntimeException('Could not write data/content.json — check folder permissions.'); }
        @chmod($file, 0644);
        $sum = sha1($json);
        Db::insert('publish_log', ['user_id' => $userId, 'bytes' => strlen($json), 'checksum' => $sum, 'note' => mb_substr($note, 0, 120)]);
        return ['bytes' => strlen($json), 'checksum' => $sum, 'at' => gmdate('c')];
    }
}
