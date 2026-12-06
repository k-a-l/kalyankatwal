<?php
declare(strict_types=1);

/* Admin app shell. Everything after sign-in is a single page that talks to /api/admin.php. */
require __DIR__ . '/../app/bootstrap.php';
Http::securityHeaders(true);
Http::noCache();
if (!Config::installed() || !Installer::hasUsers()) Http::redirect('install.php');
$user = Auth::user();
if (!$user) Http::redirect('login.php');

$ver = static fn(string $f) => @filemtime(__DIR__ . '/assets/' . $f) ?: 1;
$boot = ['csrf' => Auth::csrf(), 'api' => '../api/admin.php', 'site' => '../'];
header('Content-Type: text/html; charset=utf-8');
?><!doctype html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#0a0c10">
  <title>KK. Admin</title>
  <link rel="icon" href="../assets/brand/logo-mark.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter+Tight:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/admin.css?v=<?= $ver('admin.css') ?>">
  <script id="kk-boot" type="application/json"><?= json_encode($boot, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES) ?></script>
  <script src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js" defer></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js" defer></script>
  <script type="module" src="assets/admin.js?v=<?= $ver('admin.js') ?>"></script>
</head>
<body>
  <div class="boot" data-boot>
    <img src="../assets/brand/logo-mark.svg" alt="" width="44" height="44">
    <p>Loading your admin…</p>
    <noscript><p>The admin needs JavaScript.</p></noscript>
  </div>
  <div class="app" data-app hidden></div>
  <div class="toasts" data-toasts aria-live="polite"></div>
</body>
</html>
