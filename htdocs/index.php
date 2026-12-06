<?php
// The 3D ride with your published content (see app/page.php). index.html is the template.
require __DIR__ . '/app/page.php';
kk_serve_page(__DIR__ . '/index.html', __DIR__ . '/data/content.json', 'ride');
