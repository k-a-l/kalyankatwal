<?php
// The classic site with your published content (see app/page.php). index.html is the template.
require dirname(__DIR__) . '/app/page.php';
kk_serve_page(__DIR__ . '/index.html', dirname(__DIR__) . '/data/content.json', 'classic');
