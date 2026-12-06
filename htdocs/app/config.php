<?php
/*
 * Public, non-secret defaults. The installer writes the database password and the
 * encryption key to app/config.local.php on the server — that file is never committed.
 */
return [
    'app_name'          => 'KK. Admin',
    'site_url'          => '',                       // empty = detect from the request
    // Only databases of this InfinityFree account can be connected by the installer.
    'db_account_prefix' => 'if0_36586694',
    'db_defaults'       => [
        'host' => 'sql109.infinityfree.com',         // InfinityFree → MySQL Databases → MySQL Hostname
        'port' => 3306,
        'name' => 'if0_36586694_kalyandb',
        'user' => 'if0_36586694',
    ],
    'content_file'      => 'data/content.json',
    'uploads_dir'       => 'uploads',
    'session_name'      => 'kkadmin',
];
