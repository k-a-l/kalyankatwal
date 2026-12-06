<?php
declare(strict_types=1);

/**
 * Serves a static page (index.html / classic/index.html) with the published SEO text and the
 * content snapshot inlined, so visitors need no extra request and link previews show your edits.
 * Reads only files — no database work per page view. Falls back to the plain page on any problem.
 */
function kk_serve_page(string $htmlFile, string $contentFile, string $kind): void
{
    $html = @file_get_contents($htmlFile);
    if ($html === false) { http_response_code(500); echo 'Page missing.'; return; }
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-cache, must-revalidate');
    $raw = @file_get_contents($contentFile);
    $c = $raw ? json_decode($raw, true) : null;
    if (!is_array($c) || empty($c['version'])) { echo $html; return; }

    $h = static fn($v) => htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $seo = $c['seo'] ?? [];
    $p = $c['profile'] ?? [];
    $site = rtrim((string) ($seo['url'] ?? ''), '/');
    if ($site === '' || !preg_match('#^https?://#', $site)) {
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https' || str_contains($_SERVER['HTTP_CF_VISITOR'] ?? '', 'https');
        $site = ($https ? 'https' : 'http') . '://' . preg_replace('/[^a-z0-9.\-:]/i', '', $_SERVER['HTTP_HOST'] ?? 'localhost');
    }
    $abs = static fn(string $u) => $u === '' ? '' : (preg_match('#^https?://#', $u) ? $u : $site . '/' . ltrim($u, '/'));

    $title = trim((string) ($kind === 'classic' ? ($seo['classicTitle'] ?? '') : ($seo['title'] ?? '')));
    $desc = trim((string) ($seo['description'] ?? ''));
    $img = $abs(trim((string) ($seo['ogImage'] ?? '')));
    $set = static function (string $pattern, string $value) use (&$html): void {
        if ($value !== '') $html = preg_replace($pattern, '${1}' . str_replace(['\\', '$'], ['\\\\', '\\$'], $value) . '${2}', $html, 1) ?? $html;
    };
    if ($title !== '') {
        $set('#(<title>).*?(</title>)#s', $h($title));
        $set('#(<meta property="og:title" content=")[^"]*(")#', $h($title));
        $set('#(<meta name="twitter:title" content=")[^"]*(")#', $h($title));
    }
    if ($desc !== '') {
        $set('#(<meta name="description" content=")[^"]*(")#', $h($desc));
        $set('#(<meta property="og:description" content=")[^"]*(")#', $h($desc));
        $set('#(<meta name="twitter:description" content=")[^"]*(")#', $h($desc));
    }
    if ($img !== '') {
        $set('#(<meta property="og:image" content=")[^"]*(")#', $h($img));
        $set('#(<meta name="twitter:image" content=")[^"]*(")#', $h($img));
    }
    if (!empty($seo['keywords']) && !str_contains($html, 'name="keywords"')) {
        $html = preg_replace('#(<meta name="author"[^>]*>)#', '$1' . "\n  " . '<meta name="keywords" content="' . $h($seo['keywords']) . '">', $html, 1) ?? $html;
    }

    // Structured data for search engines, from the profile.
    $same = [];
    foreach ($p['socials'] ?? [] as $s) if (!empty($s['url']) && preg_match('#^https?://#', $s['url'])) $same[] = $s['url'];
    $ld = ['@context' => 'https://schema.org', '@type' => 'Person', 'name' => $p['name'] ?? '', 'url' => $site, 'jobTitle' => $p['title'] ?? ''];
    if (!empty($p['location'])) $ld['address'] = ['@type' => 'PostalAddress', 'addressLocality' => trim(explode(',', $p['location'])[0])];
    if ($same) $ld['sameAs'] = $same;
    $skills = array_slice(array_column($c['skills'] ?? [], 'name'), 0, 14);
    if ($skills) $ld['knowsAbout'] = $skills;
    $ldJson = json_encode($ld, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
    $html = preg_replace('#<script type="application/ld\+json">.*?</script>#s', '<script type="application/ld+json">' . str_replace('$', '\\$', (string) $ldJson) . '</script>', $html, 1) ?? $html;

    // The content itself, so the page doesn't have to fetch it.
    $inline = json_encode($c, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
    if ($inline !== false) {
        $pos = stripos($html, '</head>');
        if ($pos !== false) $html = substr($html, 0, $pos) . '<script id="kk-content" type="application/json">' . $inline . "</script>\n" . substr($html, $pos);
    }
    echo $html;
}
