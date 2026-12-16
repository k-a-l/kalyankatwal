<?php
declare(strict_types=1);

/**
 * Everything the admin can edit is described here once. The same definitions drive server-side
 * validation/CRUD and the admin UI forms (sent to the browser as JSON).
 */
final class Resources
{
    public static function all(): array
    {
        $vis = ['name' => 'visible', 'type' => 'bool', 'label' => 'Show on the site', 'default' => 1];
        return [
            'profile' => [
                'label' => 'Profile', 'group' => 'Content', 'icon' => 'user', 'single' => true, 'table' => 'profile',
                'help' => 'Your name, title and contact details — used on the 3D ride and the classic site.',
                'fields' => [
                    ['name' => 'name', 'type' => 'text', 'label' => 'Full name', 'required' => true, 'max' => 120],
                    ['name' => 'first_name', 'type' => 'text', 'label' => 'First name', 'required' => true, 'max' => 60],
                    ['name' => 'title', 'type' => 'text', 'label' => 'Title (3D ride)', 'required' => true, 'max' => 160],
                    ['name' => 'classic_role', 'type' => 'text', 'label' => 'Role (classic site)', 'max' => 160, 'help' => 'Leave empty to use the title.'],
                    ['name' => 'tagline', 'type' => 'text', 'label' => 'Tagline', 'max' => 200],
                    ['name' => 'intro', 'type' => 'textarea', 'label' => 'Intro', 'max' => 600, 'rows' => 3],
                    ['name' => 'bio', 'type' => 'list', 'label' => 'Bio paragraphs', 'table' => 'profile_bio', 'fk' => 'profile_id', 'col' => 'body', 'multiline' => true, 'max' => 1200],
                    ['name' => 'interests', 'type' => 'list', 'label' => 'Engineering interests', 'table' => 'profile_interests', 'fk' => 'profile_id', 'col' => 'label', 'max' => 120],
                    ['name' => 'email', 'type' => 'email', 'label' => 'Public email'],
                    ['name' => 'phone', 'type' => 'text', 'label' => 'Phone', 'max' => 40],
                    ['name' => 'location', 'type' => 'text', 'label' => 'Location', 'max' => 120],
                    ['name' => 'timezone', 'type' => 'text', 'label' => 'Time zone', 'max' => 60, 'help' => 'For example Asia/Kathmandu.'],
                    ['name' => 'availability', 'type' => 'text', 'label' => 'Availability text', 'max' => 120],
                    ['name' => 'is_available', 'type' => 'bool', 'label' => 'Available for work (green dot)'],
                    ['name' => 'portrait', 'type' => 'image', 'label' => 'Portrait'],
                    ['name' => 'resume', 'type' => 'file', 'label' => 'Resume (PDF)', 'help' => 'Empty = visitors can request it by email.'],
                ],
            ],
            'profile_stats' => [
                'label' => 'Highlights', 'group' => 'Content', 'icon' => 'sparkles', 'table' => 'profile_stats', 'fixed' => ['profile_id' => 1],
                'title' => 'label', 'columns' => ['value', 'label', 'visible'], 'help' => 'Short facts shown on About (e.g. “100+ Students mentored”).',
                'fields' => [['name' => 'value', 'type' => 'text', 'label' => 'Value', 'required' => true, 'max' => 20], ['name' => 'label', 'type' => 'text', 'label' => 'Label', 'required' => true, 'max' => 120], $vis],
            ],
            'socials' => [
                'label' => 'Social links', 'group' => 'Content', 'icon' => 'link', 'table' => 'socials', 'fixed' => ['profile_id' => 1],
                'title' => 'label', 'columns' => ['label', 'handle', 'visible'],
                'fields' => [
                    ['name' => 'label', 'type' => 'text', 'label' => 'Name', 'required' => true, 'max' => 60],
                    ['name' => 'handle', 'type' => 'text', 'label' => 'Handle', 'max' => 120],
                    ['name' => 'url', 'type' => 'url', 'label' => 'Link'],
                    ['name' => 'icon', 'type' => 'select', 'label' => 'Icon', 'options' => ['mail' => 'Email', 'github' => 'GitHub', 'linkedin' => 'LinkedIn', 'instagram' => 'Instagram', 'twitter' => 'X / Twitter', 'youtube' => 'YouTube', 'facebook' => 'Facebook', 'phone' => 'Phone', 'globe' => 'Website', 'link' => 'Other']],
                    $vis,
                ],
            ],
            'experiences' => [
                'label' => 'Experience', 'group' => 'Content', 'icon' => 'briefcase', 'table' => 'experiences',
                'title' => 'role', 'columns' => ['role', 'org', 'period', 'visible'],
                'fields' => [
                    ['name' => 'kind', 'type' => 'select', 'label' => 'Type', 'options' => ['work' => 'Work', 'freelance' => 'Freelance', 'teaching' => 'Teaching', 'education' => 'Education', 'training' => 'Training', 'other' => 'Other']],
                    ['name' => 'role', 'type' => 'text', 'label' => 'Role', 'required' => true, 'max' => 160],
                    ['name' => 'org', 'type' => 'text', 'label' => 'Organisation', 'required' => true, 'max' => 160],
                    ['name' => 'org_url', 'type' => 'url', 'label' => 'Organisation link'],
                    ['name' => 'place', 'type' => 'text', 'label' => 'Place / note', 'max' => 160],
                    ['name' => 'period', 'type' => 'text', 'label' => 'Period', 'required' => true, 'max' => 60, 'help' => 'e.g. Jul 2025 — Present'],
                    ['name' => 'type_label', 'type' => 'text', 'label' => 'Type label', 'max' => 120, 'help' => 'e.g. Full-time · Remote'],
                    ['name' => 'description', 'type' => 'textarea', 'label' => 'Summary', 'max' => 1200],
                    ['name' => 'points', 'type' => 'list', 'label' => 'Highlights', 'table' => 'experience_points', 'fk' => 'experience_id', 'col' => 'body', 'max' => 500],
                    ['name' => 'tags', 'type' => 'tags', 'label' => 'Tags', 'junction' => 'experience_tags', 'fk' => 'experience_id'],
                    $vis,
                ],
            ],
            'skill_groups' => [
                'label' => 'Skill groups', 'group' => 'Content', 'icon' => 'layers', 'table' => 'skill_groups',
                'title' => 'name', 'columns' => ['name', 'label', 'color', 'visible'],
                'fields' => [
                    ['name' => 'name', 'type' => 'text', 'label' => 'Name', 'required' => true, 'max' => 60],
                    ['name' => 'label', 'type' => 'text', 'label' => 'Display label', 'max' => 80],
                    ['name' => 'slug', 'type' => 'slug', 'label' => 'Key', 'from' => 'name', 'unique' => true, 'max' => 40],
                    ['name' => 'color', 'type' => 'color', 'label' => 'Colour', 'required' => true],
                    $vis,
                ],
            ],
            'skills' => [
                'label' => 'Skills', 'group' => 'Content', 'icon' => 'cpu', 'table' => 'skills',
                'title' => 'name', 'columns' => ['name', 'group_id', 'visible'], 'filter' => 'group_id',
                'fields' => [
                    ['name' => 'group_id', 'type' => 'select', 'label' => 'Group', 'source' => 'skill_groups', 'required' => true],
                    ['name' => 'name', 'type' => 'text', 'label' => 'Skill', 'required' => true, 'max' => 80],
                    ['name' => 'description', 'type' => 'textarea', 'label' => 'What you do with it', 'max' => 300, 'rows' => 2],
                    ['name' => 'level', 'type' => 'range', 'label' => 'Level (optional)', 'min' => 0, 'max' => 100, 'step' => 5, 'nullable' => true],
                    $vis,
                ],
            ],
            'projects' => [
                'label' => 'Projects', 'group' => 'Content', 'icon' => 'folder', 'table' => 'projects',
                'title' => 'title', 'columns' => ['image', 'title', 'category', 'featured', 'visible'],
                'fields' => [
                    ['name' => 'title', 'type' => 'text', 'label' => 'Title', 'required' => true, 'max' => 120],
                    ['name' => 'slug', 'type' => 'slug', 'label' => 'Key', 'from' => 'title', 'unique' => true, 'max' => 60],
                    ['name' => 'category', 'type' => 'text', 'label' => 'Category', 'max' => 120],
                    ['name' => 'status', 'type' => 'text', 'label' => 'Status', 'max' => 80, 'help' => 'e.g. Open source · MIT'],
                    ['name' => 'image', 'type' => 'image', 'label' => 'Cover image', 'help' => '16:10 works best.'],
                    ['name' => 'summary', 'type' => 'textarea', 'label' => 'Description', 'max' => 2000],
                    ['name' => 'ai_note', 'type' => 'textarea', 'label' => 'Where AI is used', 'max' => 800, 'rows' => 2],
                    ['name' => 'features', 'type' => 'list', 'label' => 'Key features', 'table' => 'project_features', 'fk' => 'project_id', 'col' => 'body', 'max' => 500],
                    ['name' => 'stack', 'type' => 'tags', 'label' => 'Tech stack', 'junction' => 'project_tags', 'fk' => 'project_id'],
                    ['name' => 'demo_url', 'type' => 'url', 'label' => 'Live / demo link'],
                    ['name' => 'github_url', 'type' => 'url', 'label' => 'Source code link'],
                    ['name' => 'note', 'type' => 'text', 'label' => 'Note', 'max' => 255, 'help' => 'e.g. Repository is private.'],
                    ['name' => 'featured', 'type' => 'bool', 'label' => 'Featured'],
                    ['name' => 'show_in_world', 'type' => 'bool', 'label' => 'Show as a monolith in the 3D ride', 'default' => 1],
                    ['name' => 'show_in_classic', 'type' => 'bool', 'label' => 'Show on the classic site', 'default' => 1],
                    $vis,
                ],
            ],
            'ai_work' => [
                'label' => 'Where I use AI', 'group' => 'Content', 'icon' => 'bot', 'table' => 'ai_work',
                'title' => 'place', 'columns' => ['place', 'description', 'visible'],
                'fields' => [['name' => 'place', 'type' => 'text', 'label' => 'Where', 'required' => true, 'max' => 120], ['name' => 'description', 'type' => 'textarea', 'label' => 'What', 'required' => true, 'max' => 400, 'rows' => 2], $vis],
            ],
            'archive_items' => [
                'label' => 'More open source', 'group' => 'Content', 'icon' => 'archive', 'table' => 'archive_items',
                'title' => 'name', 'columns' => ['name', 'stack', 'visible'],
                'fields' => [['name' => 'name', 'type' => 'text', 'label' => 'Name', 'required' => true, 'max' => 120], ['name' => 'description', 'type' => 'text', 'label' => 'Description', 'max' => 300], ['name' => 'stack', 'type' => 'text', 'label' => 'Stack', 'max' => 120], ['name' => 'url', 'type' => 'url', 'label' => 'Link'], $vis],
            ],
            'destinations' => [
                'label' => 'Journey stops', 'group' => 'Journey', 'icon' => 'map-pin', 'table' => 'destinations', 'pk' => 'id', 'order' => 'position',
                'noCreate' => true, 'noDelete' => true, 'noSort' => true,
                'title' => 'name', 'columns' => ['position', 'name', 'section', 'kicker'], 'help' => 'The six stops of the ride. Their places in the world are fixed; everything you read there is editable.',
                'fields' => [
                    ['name' => 'name', 'type' => 'text', 'label' => 'Name', 'required' => true, 'max' => 80],
                    ['name' => 'section', 'type' => 'text', 'label' => 'Section (menu label)', 'required' => true, 'max' => 40],
                    ['name' => 'kicker', 'type' => 'text', 'label' => 'Place line', 'max' => 120],
                    ['name' => 'heading', 'type' => 'text', 'label' => 'Heading', 'max' => 120],
                    ['name' => 'sub', 'type' => 'text', 'label' => 'Second line (italic)', 'max' => 120],
                    ['name' => 'summary', 'type' => 'textarea', 'label' => 'Summary', 'max' => 400, 'rows' => 2],
                    ['name' => 'hour', 'type' => 'range', 'label' => 'Time of day on arrival', 'min' => 0, 'max' => 31, 'step' => 0.05, 'unit' => 'h', 'help' => '24+ = the next morning.'],
                    ['name' => 'weather', 'type' => 'select', 'label' => 'Weather', 'options' => ['auto' => 'Automatic', 'clear' => 'Clear', 'misty' => 'Misty', 'cloudy' => 'Cloudy', 'rain' => 'Light rain', 'fog' => 'Mountain fog']],
                ],
            ],
            'billboards' => [
                'label' => 'Billboards', 'group' => 'Journey', 'icon' => 'presentation', 'table' => 'billboards', 'preview' => 'billboard',
                'title' => 'title', 'columns' => ['placement', 'title', 'board_type', 'scale', 'visible'],
                'help' => 'Boards at each stop and anywhere along the road. Type “Automatic” follows the global style in Billboard style.',
                'fields' => [
                    ['name' => 'placement', 'type' => 'select', 'label' => 'Where', 'options' => ['road' => 'Along the road', 'stop' => 'At a journey stop'], 'default' => 'road'],
                    ['name' => 'destination_id', 'type' => 'select', 'label' => 'Stop', 'source' => 'destinations', 'showIf' => ['placement', 'stop'], 'unique' => true],
                    ['name' => 'road_position', 'type' => 'range', 'label' => 'Position on the road', 'min' => 0.02, 'max' => 0.98, 'step' => 0.005, 'unit' => '%', 'showIf' => ['placement', 'road'], 'default' => 0.3],
                    ['name' => 'side', 'type' => 'select', 'label' => 'Side of the road', 'options' => ['left' => 'Left', 'right' => 'Right'], 'showIf' => ['placement', 'road']],
                    ['name' => 'distance', 'type' => 'range', 'label' => 'Distance from the road', 'min' => 3, 'max' => 30, 'step' => 0.5, 'unit' => 'm', 'showIf' => ['placement', 'road'], 'default' => 8],
                    ['name' => 'board_type', 'type' => 'select', 'label' => 'Board type', 'options' => ['auto' => 'Automatic (global style)', 'holo' => 'Holo shrine', 'classic' => 'Classic billboard', 'stele' => 'Stone stele', 'banner' => 'Cloth banner', 'neon' => 'Neon sign']],
                    ['name' => 'scale', 'type' => 'range', 'label' => 'Size', 'min' => 0.5, 'max' => 2, 'step' => 0.05, 'unit' => '×', 'default' => 1],
                    ['name' => 'accent_color', 'type' => 'color', 'label' => 'Accent colour', 'nullable' => true],
                    ['name' => 'bg_color', 'type' => 'color', 'label' => 'Background colour', 'nullable' => true],
                    ['name' => 'text_color', 'type' => 'color', 'label' => 'Text colour', 'nullable' => true],
                    ['name' => 'glow', 'type' => 'bool', 'label' => 'Glow at night', 'default' => 1],
                    ['name' => 'content_mode', 'type' => 'select', 'label' => 'Text', 'options' => ['custom' => 'Write my own', 'auto' => 'Automatic from my content'], 'showIf' => ['placement', 'stop'], 'default' => 'custom'],
                    ['name' => 'label', 'type' => 'text', 'label' => 'Small label', 'max' => 80],
                    ['name' => 'title', 'type' => 'text', 'label' => 'Title', 'max' => 120],
                    ['name' => 'subtitle', 'type' => 'text', 'label' => 'Subtitle', 'max' => 160],
                    ['name' => 'body', 'type' => 'lines', 'label' => 'Lines', 'max' => 2000, 'help' => 'One line per row (up to 6 show).'],
                    ['name' => 'chips', 'type' => 'lines', 'label' => 'Chips', 'max' => 600, 'help' => 'Short pills, one per row.'],
                    ['name' => 'link_type', 'type' => 'select', 'label' => 'When clicked', 'options' => ['none' => 'Nothing', 'destination' => 'Go to a stop', 'url' => 'Open a link']],
                    ['name' => 'link_value', 'type' => 'text', 'label' => 'Stop id or link', 'max' => 255, 'help' => 'A stop id (origin, roots, crossing, workshop, ascent, summit) or https://…'],
                    $vis,
                ],
            ],
            'classic_services' => [
                'label' => 'Services', 'group' => 'Classic site', 'icon' => 'layout-grid', 'table' => 'classic_services',
                'title' => 'title', 'columns' => ['title', 'art', 'visible'],
                'fields' => [
                    ['name' => 'title', 'type' => 'text', 'label' => 'Title', 'required' => true, 'max' => 120],
                    ['name' => 'description', 'type' => 'textarea', 'label' => 'Description', 'max' => 400, 'rows' => 3],
                    ['name' => 'tags', 'type' => 'tags', 'label' => 'Tags', 'junction' => 'service_tags', 'fk' => 'service_id'],
                    ['name' => 'art', 'type' => 'select', 'label' => 'Illustration', 'options' => ['code' => 'Code', 'layers' => 'Layers', 'orbit' => 'Orbit', 'terminal' => 'Terminal']],
                    $vis,
                ],
            ],
            'classic_stats' => [
                'label' => 'Counters', 'group' => 'Classic site', 'icon' => 'hash', 'table' => 'classic_stats',
                'title' => 'label', 'columns' => ['value', 'suffix', 'label', 'visible'],
                'fields' => [
                    ['name' => 'value', 'type' => 'text', 'label' => 'Number', 'required' => true, 'max' => 20, 'help' => 'A number, or auto:projects to count your projects.'],
                    ['name' => 'suffix', 'type' => 'text', 'label' => 'Suffix', 'max' => 10],
                    ['name' => 'pad', 'type' => 'number', 'label' => 'Pad to digits', 'min' => 0, 'max' => 4],
                    ['name' => 'label', 'type' => 'text', 'label' => 'Label', 'required' => true, 'max' => 120],
                    $vis,
                ],
            ],
            'playground_words' => [
                'label' => 'Playground words', 'group' => 'Classic site', 'icon' => 'shapes', 'table' => 'playground_words',
                'title' => 'word', 'columns' => ['word', 'caption', 'visible'],
                'fields' => [['name' => 'word', 'type' => 'text', 'label' => 'Word', 'required' => true, 'max' => 40], ['name' => 'caption', 'type' => 'text', 'label' => 'Caption', 'required' => true, 'max' => 200], $vis],
            ],
            'assistant_answers' => [
                'label' => 'Custom answers', 'group' => 'Assistant', 'icon' => 'message-square-text', 'table' => 'assistant_answers',
                'title' => 'question', 'columns' => ['question', 'keywords', 'visible'],
                'help' => 'Teach the assistant answers that aren\'t in your portfolio — rates, how you like to work, FAQs. A matching custom answer always wins over the automatic ones, and the AI uses them too.',
                'fields' => [
                    ['name' => 'question', 'type' => 'text', 'label' => 'Question', 'required' => true, 'max' => 255, 'help' => 'How a visitor might ask it, e.g. “Do you take freelance projects?”'],
                    ['name' => 'keywords', 'type' => 'text', 'label' => 'Also matches', 'max' => 500, 'help' => 'Other words or phrases, comma-separated — e.g. freelance, contract, side project.'],
                    ['name' => 'answer', 'type' => 'textarea', 'label' => 'Answer', 'required' => true, 'max' => 1500, 'rows' => 5, 'help' => 'Plain text. **bold**, lines starting with “- ” and links work.'],
                    ['name' => 'link_label', 'type' => 'text', 'label' => 'Button (optional)', 'max' => 80, 'help' => 'e.g. Send me a message'],
                    ['name' => 'link_url', 'type' => 'text', 'label' => 'Button goes to', 'max' => 255, 'help' => 'https://…, mailto:…, message (opens the message tab), resume, or a stop: origin, roots, crossing, workshop, ascent, summit.'],
                    $vis,
                ],
            ],
        ];
    }

    /** Settings forms (key => field definition), grouped. */
    public static function settings(): array
    {
        $c = static fn($k, $l, $extra = []) => ['name' => $k, 'type' => 'color', 'label' => $l] + $extra;
        $b = static fn($k, $l, $extra = []) => ['name' => $k, 'type' => 'bool', 'label' => $l] + $extra;
        $t = static fn($k, $l, $extra = []) => ['name' => $k, 'type' => 'text', 'label' => $l, 'max' => 300] + $extra;
        return [
            'appearance' => ['label' => 'Appearance', 'icon' => 'palette', 'cap' => 'settings', 'help' => 'Colours used across both sites and the motorcycles.', 'fields' => [
                $c('theme.accent', 'Accent (gold)'), $c('theme.accent2', 'Secondary (blue)'), $c('theme.accent3', 'Highlight (light blue)'),
                ['name' => 'world.bike_style', 'type' => 'select', 'label' => 'Motorcycle', 'options' => ['auto' => 'Automatic — tourer on tarmac, dirt bike in the desert & mountains', 'tourer' => 'Adventure tourer everywhere', 'dirt' => 'Dirt bike everywhere']],
                $c('world.bike_paint', 'Tourer paint'), $c('world.bike_trim', 'Tourer trim'), $c('world.dirt_paint', 'Dirt bike plastics'), $c('world.rider_accent', 'Rider jacket accent'),
            ]],
            'boards' => ['label' => 'Billboard style', 'icon' => 'presentation', 'cap' => 'settings', 'preview' => 'boards', 'help' => 'The look of every board whose type is “Automatic”.', 'fields' => [
                ['name' => 'boards.mode', 'type' => 'select', 'label' => 'Board style', 'options' => ['mix' => 'Mix — a different type at each stop', 'holo' => 'Holo shrines', 'classic' => 'Classic billboards', 'stele' => 'Stone steles', 'banner' => 'Cloth banners', 'neon' => 'Neon signs']],
                ['name' => 'boards.scale', 'type' => 'range', 'label' => 'Size of all boards', 'min' => 0.6, 'max' => 1.8, 'step' => 0.05, 'unit' => '×'],
                $c('boards.accent', 'Accent colour'), $c('boards.bg', 'Background colour'), $c('boards.text', 'Text colour'),
                $b('boards.road', 'Show the boards along the road'), $t('boards.footer', 'Footer text on stop boards'),
            ]],
            'world' => ['label' => '3D world', 'icon' => 'mountain', 'cap' => 'settings', 'help' => 'How the ride behaves for every visitor.', 'fields' => [
                ['name' => 'world.season', 'type' => 'select', 'label' => 'Season', 'options' => ['monsoon' => 'Monsoon green', 'autumn' => 'Autumn gold', 'winter' => 'Winter']],
                ['name' => 'world.weather', 'type' => 'select', 'label' => 'Weather', 'options' => ['auto' => 'Automatic per stop', 'clear' => 'Clear', 'misty' => 'Misty', 'cloudy' => 'Cloudy', 'rain' => 'Light rain', 'fog' => 'Mountain fog']],
                ['name' => 'world.time_mode', 'type' => 'select', 'label' => 'Time of day', 'options' => ['journey' => 'Sunrise to night along the journey', 'fixed' => 'Fixed hour']],
                ['name' => 'world.fixed_hour', 'type' => 'range', 'label' => 'Fixed hour', 'min' => 0, 'max' => 24, 'step' => 0.25, 'unit' => 'h', 'showIf' => ['world.time_mode', 'fixed']],
                ['name' => 'world.cruise_kmh', 'type' => 'range', 'label' => 'Guided ride speed', 'min' => 30, 'max' => 140, 'step' => 5, 'unit' => 'km/h'],
                ['name' => 'world.dwell_seconds', 'type' => 'range', 'label' => 'Auto-continue after', 'min' => 5, 'max' => 60, 'step' => 1, 'unit' => 's'],
                ['name' => 'world.camera', 'type' => 'select', 'label' => 'Starting camera', 'options' => ['auto' => 'Auto — cinematic cuts on the guided ride', 'chase' => 'Third person', 'firstperson' => 'First person', 'aerial' => 'Aerial', 'orbit' => 'Free view', 'side' => 'Side', 'low' => 'Low angle'], 'help' => 'Visitors can switch cameras and drag to look around; their choice is remembered on their device.'],
                $b('world.animals', 'Wildlife (rhinos, yaks, red pandas…)'), $b('world.yeti', 'Yeti at the summit'), $b('world.mist', 'Valley mist & low clouds'),
                $b('world.sand', 'Blowing sand in the desert'), $b('world.title_3d', 'Intro title behind the mountains'),
                $t('world.intro_title', 'Intro title text', ['help' => 'Empty = your name.']),
            ]],
            'site' => ['label' => 'SEO & banner', 'icon' => 'globe', 'cap' => 'settings', 'fields' => [
                $t('site.title', 'Page title (3D ride)'), $t('site.classic_title', 'Page title (classic site)'),
                ['name' => 'site.description', 'type' => 'textarea', 'label' => 'Description', 'max' => 400, 'rows' => 3],
                $t('site.keywords', 'Keywords'), ['name' => 'site.og_image', 'type' => 'image', 'label' => 'Share image (1200 × 630)'],
                ['name' => 'site.url', 'type' => 'url', 'label' => 'Site address'],
                $b('site.announcement_enabled', 'Show an announcement banner'), $t('site.announcement_text', 'Announcement'),
                ['name' => 'site.announcement_link', 'type' => 'text', 'label' => 'Announcement link', 'max' => 255, 'help' => '#chat opens the chat; or https://…'],
            ]],
            'chat' => ['label' => 'Messages & contact', 'icon' => 'message-circle', 'cap' => 'settings', 'help' => 'Visitors leave messages in a message box; you answer from the Inbox and your reply is also emailed to them. (InfinityFree doesn\'t allow live-chat scripts, so nothing refreshes in the background.)', 'fields' => [
                $b('chat.enabled', 'Show the message bubble'), $t('chat.title', 'Message box title'),
                ['name' => 'chat.welcome', 'type' => 'textarea', 'label' => 'Welcome message', 'max' => 400, 'rows' => 2],
                ['name' => 'chat.offline', 'type' => 'textarea', 'label' => 'Reply-time note', 'max' => 400, 'rows' => 2],
                $b('chat.ask_email', 'Ask visitors for their email'), ['name' => 'chat.notify_email', 'type' => 'email', 'label' => 'Email me new messages at', 'help' => 'Empty = your profile email.'],
                $b('contact.enabled', 'Show the contact form at the summit and on the classic site'),
                $b('chat.ai_enabled', 'AI assistant answers instantly when you are away'),
                ['name' => 'chat.ai_provider', 'type' => 'select', 'label' => 'AI provider', 'options' => ['anthropic' => 'Anthropic (Claude)', 'openai' => 'OpenAI', 'gemini' => 'Google Gemini', 'openai_compatible' => 'OpenAI-compatible (Groq, OpenRouter…)'], 'showIf' => ['chat.ai_enabled', '1']],
                $t('chat.ai_model', 'Model', ['showIf' => ['chat.ai_enabled', '1']]),
                ['name' => 'chat.ai_base_url', 'type' => 'url', 'label' => 'API base URL', 'showIf' => ['chat.ai_provider', 'openai_compatible']],
                $t('chat.ai_key_name', 'API key name (from API keys)', ['showIf' => ['chat.ai_enabled', '1']]),
                ['name' => 'chat.ai_instructions', 'type' => 'textarea', 'label' => 'Assistant instructions', 'max' => 2000, 'rows' => 4, 'showIf' => ['chat.ai_enabled', '1']],
            ]],
            'assistant' => ['label' => 'Assistant', 'icon' => 'bot', 'cap' => 'settings', 'help' => 'A small open-source assistant that answers visitors\' questions about you — instantly, from your published content, even offline. Rename it, change what it says, and optionally let an open-source AI model handle the open-ended questions.', 'fields' => [
                $b('assistant.enabled', 'Show the assistant', ['section' => 'The assistant']),
                ['name' => 'assistant.name', 'type' => 'text', 'label' => 'Name', 'max' => 40, 'help' => 'What visitors call it — e.g. Saathi, Yeti, Kaji.'],
                ['name' => 'assistant.subtitle', 'type' => 'text', 'label' => 'Subtitle', 'max' => 80, 'help' => '{first} = your first name.'],
                ['name' => 'assistant.pronoun', 'type' => 'select', 'label' => 'It talks about you as', 'options' => ['he' => 'he / him', 'she' => 'she / her', 'they' => 'they / them']],
                ['name' => 'assistant.greeting', 'type' => 'textarea', 'label' => 'Greeting', 'max' => 400, 'rows' => 2, 'help' => '{bot} = its name, {first} = your first name.'],
                ['name' => 'assistant.suggestions', 'type' => 'lines', 'label' => 'Suggested questions', 'max' => 600, 'rows' => 5, 'help' => 'Tap-to-ask buttons under the greeting. One per line, up to 6.'],
                ['name' => 'assistant.fallback', 'type' => 'textarea', 'label' => 'When it doesn\'t know', 'max' => 400, 'rows' => 2, 'help' => 'A “Message” button is added automatically.'],
                $b('assistant.on_ride', 'Show on the 3D ride'), $b('assistant.on_classic', 'Show on the classic site'),
                $b('assistant.nudge', 'Say hello to new visitors (at most once a week each)'),
                $b('assistant.log', 'Save visitors\' questions — anonymously — so you can see what people ask and teach better answers'),
                ['name' => 'assistant.skin', 'type' => 'select', 'label' => 'Avatar', 'section' => 'Avatar & button', 'options' => ['gold' => 'Robot head — gold (matches the site)', 'silver' => 'Robot head — silver', 'sky' => 'Robot head — sky blue', 'mint' => 'Robot head — mint', 'coral' => 'Robot head — coral']],
                ['name' => 'assistant.avatar', 'type' => 'image', 'label' => 'Or your own picture', 'help' => 'Replaces the robot head everywhere — your portrait works too. Leave empty for the robot.'],
                ['name' => 'assistant.position_ride', 'type' => 'select', 'label' => 'Button on the 3D ride', 'options' => ['bottom-right' => 'Bottom right — next to the speed read-outs', 'bottom-left' => 'Bottom left — beside the mini-map', 'top' => 'Top bar — with the other buttons'], 'help' => 'For computers. Phones and tablets always show it in the top bar, because the riding controls fill the bottom of the screen there.'],
                $b('assistant.hide_riding', 'Hide the button while the bike is moving — it comes back at every stop', ['showIf' => ['assistant.position_ride', '!top']]),
                ['name' => 'assistant.position_classic', 'type' => 'select', 'label' => 'Button on the classic site', 'options' => ['bottom-right' => 'Bottom right', 'bottom-left' => 'Bottom left'], 'help' => 'Bottom left can sit over the first screen\'s buttons on shorter screens.'],
                ['name' => 'assistant.button_label', 'type' => 'text', 'label' => 'Text next to the button', 'max' => 30, 'help' => 'Shown on wide screens, e.g. “Ask {bot}” ({bot} = its name). Empty = just the avatar.'],
                $b('assistant.ai_enabled', 'Smarter answers with an open-source AI model', ['section' => 'AI (optional)', 'help' => 'Without AI the assistant still answers from your content. With it, open-ended questions (“Would he fit a fintech backend role?”) get a written answer.']),
                ['name' => 'assistant.ai_provider', 'type' => 'select', 'label' => 'Provider', 'options' => ['groq' => 'Groq — free plan, very fast (recommended)', 'openrouter' => 'OpenRouter — free open models', 'cloudflare' => 'Cloudflare Workers AI — free daily allowance', 'huggingface' => 'Hugging Face Inference Providers', 'ollama' => 'My own server — Ollama, llama.cpp, vLLM…', 'custom' => 'Another OpenAI-compatible API'], 'showIf' => ['assistant.ai_enabled', '1']],
                $t('assistant.ai_model', 'Model(s)', ['showIf' => ['assistant.ai_enabled', '1'], 'help' => 'Empty = the recommended open models for the provider. Several, comma-separated: the next one takes over when one is busy or its free quota is used up.']),
                ['name' => 'assistant.ai_base_url', 'type' => 'url', 'label' => 'API address', 'showIf' => ['assistant.ai_enabled', '1'], 'help' => 'Only needed for Cloudflare (https://api.cloudflare.com/client/v4/accounts/<account id>/ai/v1), your own server (https://…/v1) or another provider.'],
                ['name' => 'assistant.ai_key_name', 'type' => 'text', 'label' => 'API key name (from API keys)', 'max' => 60, 'showIf' => ['assistant.ai_enabled', '1']],
                ['name' => 'assistant.ai_mode', 'type' => 'select', 'label' => 'Use the AI for', 'options' => ['smart' => 'Open-ended questions — instant answers for the rest (saves free quota)', 'always' => 'Every question'], 'showIf' => ['assistant.ai_enabled', '1']],
                ['name' => 'assistant.ai_daily_cap', 'type' => 'number', 'label' => 'AI answers per day (all visitors together)', 'min' => 0, 'max' => 100000, 'showIf' => ['assistant.ai_enabled', '1'], 'help' => '0 = no limit. After the limit the instant answers take over until the next day.'],
                ['name' => 'assistant.instructions', 'type' => 'textarea', 'label' => 'Extra instructions for the AI', 'max' => 1500, 'rows' => 3, 'showIf' => ['assistant.ai_enabled', '1'], 'help' => 'Tone, things to mention or avoid. It still only uses facts from your portfolio.'],
            ]],
            'mail' => ['label' => 'Email (SMTP)', 'icon' => 'mail', 'cap' => 'mail', 'help' => 'InfinityFree can only send email through an outside SMTP server on port 587 with STARTTLS. Gmail: smtp.gmail.com · 587 · STARTTLS · a Google App Password. Brevo: smtp-relay.brevo.com · 587.', 'fields' => [
                ['name' => 'mail.driver', 'type' => 'select', 'label' => 'Sending', 'options' => ['none' => 'Off', 'smtp' => 'SMTP', 'mail' => 'PHP mail() (not on InfinityFree)']],
                $t('mail.host', 'SMTP server'), ['name' => 'mail.port', 'type' => 'number', 'label' => 'Port', 'min' => 1, 'max' => 65535],
                ['name' => 'mail.encryption', 'type' => 'select', 'label' => 'Encryption', 'options' => ['tls' => 'STARTTLS (port 587 — use this)', 'ssl' => 'SSL (port 465 — blocked on InfinityFree)', 'none' => 'None']],
                $t('mail.username', 'Username'), ['name' => 'mail.password', 'type' => 'secret', 'label' => 'Password / App Password'],
                ['name' => 'mail.from_email', 'type' => 'email', 'label' => 'From address'], $t('mail.from_name', 'From name'),
            ]],
            'security' => ['label' => 'Security', 'icon' => 'shield', 'cap' => 'security', 'fields' => [
                $t('security.turnstile_site_key', 'Cloudflare Turnstile site key'), ['name' => 'security.turnstile_secret', 'type' => 'secret', 'label' => 'Turnstile secret key'],
                $b('security.turnstile_login', 'Require Turnstile on admin sign-in'), $b('security.turnstile_public', 'Require Turnstile on chat & contact'),
                ['name' => 'security.max_attempts', 'type' => 'number', 'label' => 'Failed sign-ins before lock', 'min' => 3, 'max' => 20],
                ['name' => 'security.lockout_minutes', 'type' => 'number', 'label' => 'Lock for (minutes)', 'min' => 1, 'max' => 1440],
                ['name' => 'security.session_hours', 'type' => 'number', 'label' => 'Sign-in lasts (hours)', 'min' => 1, 'max' => 72],
                ['name' => 'security.remember_days', 'type' => 'number', 'label' => '“Remember me” lasts (days)', 'min' => 1, 'max' => 90],
                $b('analytics.enabled', 'Visitor statistics (no cookies)'), ['name' => 'analytics.retention_days', 'type' => 'number', 'label' => 'Keep statistics for (days)', 'min' => 7, 'max' => 730],
            ]],
        ];
    }
}
