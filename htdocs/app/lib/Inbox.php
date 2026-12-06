<?php
declare(strict_types=1);

/** Visitor messages (message box + contact form) stored in MySQL. No live polling: InfinityFree forbids live-chat scripts, so threads load on open and replies also go out by email. */
final class Inbox
{
    public const MAX_BODY = 2000;

    public static function adminOnline(): bool
    {
        return (bool) Db::val("SELECT COUNT(*) FROM users WHERE status = 'active' AND last_seen_at > UTC_TIMESTAMP() - INTERVAL 3 MINUTE");
    }

    private static function conv(string $token): ?array
    {
        if (!preg_match('/^[A-Za-z0-9_\-]{24,64}$/', $token)) return null;
        return Db::one('SELECT * FROM chat_conversations WHERE token_hash = ?', [Crypto::hash($token)]);
    }

    private static function out(array $m): array
    {
        $from = ['visitor' => 'you', 'admin' => 'owner', 'ai' => 'ai', 'system' => 'system'][$m['sender']] ?? 'system';
        return ['id' => (int) $m['id'], 'from' => $from, 'body' => $m['body'], 'at' => str_replace(' ', 'T', (string) $m['created_at']) . 'Z'];
    }

    private static function cleanBody(array $in): string
    {
        $body = trim(str_replace("\r", '', (string) ($in['message'] ?? '')));
        $body = preg_replace("/\n{3,}/", "\n\n", $body);
        if ($body === '') throw new InvalidArgumentException('Write a message first.');
        if (mb_strlen($body) > self::MAX_BODY) throw new InvalidArgumentException('Please keep messages under ' . self::MAX_BODY . ' characters.');
        return $body;
    }

    private static function guard(array $in, bool $human): void
    {
        if (!empty($in['website'])) throw new InvalidArgumentException('Message rejected.');                     // honeypot
        if (!Settings::bool('chat.enabled') && !Settings::bool('contact.enabled')) throw new InvalidArgumentException('Messaging is switched off.');
        if ($human && Turnstile::enabledFor('public') && !Turnstile::verify((string) ($in['turnstile'] ?? ''))) throw new InvalidArgumentException('Please complete the human check.');
    }

    /** First message from a visitor (chat or contact form). Returns a private token for follow-ups. */
    public static function start(array $in, string $source): array
    {
        self::guard($in, true);
        if (!RateLimit::hit('chat_start', Http::ip(), 6, 3600)) throw new InvalidArgumentException('Too many new conversations — please try again later.');
        $body = self::cleanBody($in);
        $email = trim((string) ($in['email'] ?? ''));
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) throw new InvalidArgumentException('That email address doesn\'t look right.');
        if ($source === 'contact' && $email === '') throw new InvalidArgumentException('Add your email so I can reply.');
        $name = mb_substr(trim(strip_tags((string) ($in['name'] ?? ''))), 0, 120);
        $token = Crypto::token(24);
        $id = Db::tx(static function () use ($token, $name, $email, $source, $in, $body) {
            $id = Db::insert('chat_conversations', [
                'token_hash' => Crypto::hash($token), 'visitor_name' => $name ?: null, 'visitor_email' => $email ?: null,
                'source' => in_array($source, ['ride', 'classic', 'contact'], true) ? $source : 'other',
                'page_url' => mb_substr((string) ($in['page'] ?? ''), 0, 255) ?: null, 'country' => Http::country(), 'ip' => Http::ip(),
                'user_agent' => Http::userAgent(), 'unread_admin' => 1, 'last_message_at' => now(),
            ]);
            Db::insert('chat_messages', ['conversation_id' => $id, 'sender' => 'visitor', 'body' => $body]);
            return $id;
        });
        self::notifyOwner($id, $body, true);
        self::maybeAi($id);
        return ['token' => $token] + self::state($id, 0);
    }

    /** New messages after $after for the visitor's conversation. */
    public static function poll(string $token, int $after): array
    {
        $c = self::conv($token);
        if (!$c) throw new InvalidArgumentException('Conversation not found.');
        Db::q('UPDATE chat_conversations SET visitor_seen_at = UTC_TIMESTAMP(), unread_visitor = 0 WHERE id = ?', [$c['id']]);
        return self::state((int) $c['id'], $after);
    }

    public static function send(string $token, array $in): array
    {
        self::guard($in, false);
        $c = self::conv($token);
        if (!$c) throw new InvalidArgumentException('Conversation not found.');
        if ($c['status'] === 'spam') throw new InvalidArgumentException('Message rejected.');
        if (!RateLimit::hit('chat_msg', (string) $c['id'], 30, 600)) throw new InvalidArgumentException('You\'re sending messages too quickly. Please wait a moment.');
        $body = self::cleanBody($in);
        $upd = ['unread_admin' => (int) $c['unread_admin'] + 1, 'last_message_at' => now(), 'status' => 'open'];
        $email = trim((string) ($in['email'] ?? ''));
        if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) && !$c['visitor_email']) $upd['visitor_email'] = $email;
        $name = mb_substr(trim(strip_tags((string) ($in['name'] ?? ''))), 0, 120);
        if ($name !== '' && !$c['visitor_name']) $upd['visitor_name'] = $name;
        Db::tx(static function () use ($c, $body, $upd) {
            Db::insert('chat_messages', ['conversation_id' => $c['id'], 'sender' => 'visitor', 'body' => $body]);
            Db::update('chat_conversations', $upd, 'id = ?', [$c['id']]);
        });
        self::notifyOwner((int) $c['id'], $body, false);
        self::maybeAi((int) $c['id']);
        return self::state((int) $c['id'], (int) ($in['after'] ?? 0));
    }

    private static function state(int $id, int $after): array
    {
        $msgs = Db::all('SELECT * FROM chat_messages WHERE conversation_id = ? AND id > ? ORDER BY id LIMIT 200', [$id, $after]);
        $c = Db::one('SELECT status, visitor_email, visitor_name FROM chat_conversations WHERE id = ?', [$id]);
        return ['messages' => array_map([self::class, 'out'], $msgs), 'online' => self::adminOnline(), 'status' => $c['status'] ?? 'open',
                'hasEmail' => !empty($c['visitor_email']), 'name' => $c['visitor_name'] ?? ''];
    }

    private static function notifyOwner(int $id, string $body, bool $first): void
    {
        try {
            if (self::adminOnline() || !Mailer::configured()) return;
            if (!$first && !RateLimit::hit('chat_notify', (string) $id, 1, 1800)) return;
            $to = Settings::get('chat.notify_email') ?: (string) Db::val('SELECT email FROM profile WHERE id = 1');
            if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return;
            $c = Db::one('SELECT * FROM chat_conversations WHERE id = ?', [$id]);
            $who = $c['visitor_name'] ?: ($c['visitor_email'] ?: 'A visitor');
            $url = Http::baseUrl() . '/super-admin/#/inbox/' . $id;
            Mailer::send($to, ($first ? 'New message from ' : 'New reply from ') . $who, Mailer::layout($first ? 'New message on your website' : 'New reply in a conversation',
                '<p><strong>' . e($who) . '</strong>' . ($c['visitor_email'] ? ' (' . e($c['visitor_email']) . ')' : '') . ' wrote:</p><blockquote style="margin:0;padding:12px 16px;border-left:3px solid #f4c45f;background:#0b0d12;color:#e7eaee">' . nl2br(e($body)) . '</blockquote>',
                'Open the inbox', $url), null, $c['visitor_email'] ?: null);
        } catch (Throwable) {}
    }

    private static function maybeAi(int $id): void
    {
        try {
            if (!Ai::enabled() || self::adminOnline()) return;
            $c = Db::one('SELECT ai_enabled, status FROM chat_conversations WHERE id = ?', [$id]);
            if (!$c || !(int) $c['ai_enabled'] || $c['status'] === 'spam') return;
            if (!RateLimit::hit('chat_ai', (string) $id, 15, 86400) || !RateLimit::hit('chat_ai_ip', Http::ip(), 40, 86400)) return;
            $reply = Ai::reply($id);
            if ($reply) Db::tx(static function () use ($id, $reply) {
                Db::insert('chat_messages', ['conversation_id' => $id, 'sender' => 'ai', 'body' => $reply]);
                Db::q('UPDATE chat_conversations SET unread_visitor = unread_visitor + 1, last_message_at = UTC_TIMESTAMP() WHERE id = ?', [$id]);
            });
        } catch (Throwable) {}
    }

    /* ---------------- admin side ---------------- */
    public static function list(string $status = 'open', string $q = ''): array
    {
        $where = $status === 'all' ? '1=1' : 'c.status = ?';
        $params = $status === 'all' ? [] : [$status];
        if ($q !== '') { $where .= ' AND (c.visitor_name LIKE ? OR c.visitor_email LIKE ? OR EXISTS (SELECT 1 FROM chat_messages m2 WHERE m2.conversation_id = c.id AND m2.body LIKE ?))'; $like = '%' . $q . '%'; array_push($params, $like, $like, $like); }
        return Db::all("SELECT c.id, c.visitor_name, c.visitor_email, c.source, c.country, c.status, c.unread_admin, c.last_message_at, c.created_at,
                (SELECT body FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_body,
                (SELECT sender FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_sender,
                (SELECT COUNT(*) FROM chat_messages m WHERE m.conversation_id = c.id) AS message_count
            FROM chat_conversations c WHERE $where ORDER BY c.last_message_at DESC LIMIT 200", $params);
    }

    public static function thread(int $id): array
    {
        $c = Db::one('SELECT id, visitor_name, visitor_email, source, page_url, country, user_agent, status, ai_enabled, visitor_seen_at, last_message_at, created_at FROM chat_conversations WHERE id = ?', [$id]);
        if (!$c) throw new InvalidArgumentException('Conversation not found.');
        Db::q('UPDATE chat_conversations SET unread_admin = 0 WHERE id = ?', [$id]);
        $msgs = Db::all('SELECT m.id, m.sender, m.body, m.emailed, m.created_at, u.name AS author FROM chat_messages m LEFT JOIN users u ON u.id = m.user_id WHERE m.conversation_id = ? ORDER BY m.id', [$id]);
        return ['conversation' => $c, 'messages' => $msgs];
    }

    public static function reply(int $id, string $body, array $user, bool $email): array
    {
        $body = trim($body);
        if ($body === '') throw new InvalidArgumentException('Write a reply first.');
        if (mb_strlen($body) > 5000) throw new InvalidArgumentException('Keep replies under 5000 characters.');
        $c = Db::one('SELECT * FROM chat_conversations WHERE id = ?', [$id]);
        if (!$c) throw new InvalidArgumentException('Conversation not found.');
        $emailed = 0; $mailError = null;
        if ($email && $c['visitor_email']) {
            $profileName = (string) Db::val('SELECT name FROM profile WHERE id = 1') ?: 'Me';
            $r = Mailer::send($c['visitor_email'], 'Reply from ' . $profileName, Mailer::layout('A reply to your message', '<p>' . nl2br(e($body)) . '</p><p style="color:#7c8492">— ' . e($user['name']) . '</p>'), null, Settings::get('chat.notify_email') ?: (string) Db::val('SELECT email FROM profile WHERE id = 1'));
            $emailed = $r['ok'] ? 1 : 0; $mailError = $r['error'] ?? null;
        }
        $mid = Db::tx(static function () use ($id, $user, $body, $emailed) {
            $mid = Db::insert('chat_messages', ['conversation_id' => $id, 'sender' => 'admin', 'user_id' => $user['id'], 'body' => $body, 'emailed' => $emailed]);
            Db::q("UPDATE chat_conversations SET unread_visitor = unread_visitor + 1, unread_admin = 0, last_message_at = UTC_TIMESTAMP(), status = 'open' WHERE id = ?", [$id]);
            return $mid;
        });
        Audit::log('chat_reply', 'conversation', $id);
        return ['id' => $mid, 'emailed' => (bool) $emailed, 'mailError' => $mailError];
    }

    public static function setStatus(int $id, string $status): void
    {
        if (!in_array($status, ['open', 'closed', 'spam'], true)) throw new InvalidArgumentException('Unknown status.');
        Db::update('chat_conversations', ['status' => $status], 'id = ?', [$id]);
        Audit::log('chat_' . $status, 'conversation', $id);
    }

    public static function setAi(int $id, bool $on): void { Db::update('chat_conversations', ['ai_enabled' => $on ? 1 : 0], 'id = ?', [$id]); }

    public static function delete(int $id): void { Db::q('DELETE FROM chat_conversations WHERE id = ?', [$id]); Audit::log('chat_delete', 'conversation', $id); }

    public static function unread(): int { return (int) Db::val("SELECT COALESCE(SUM(unread_admin), 0) FROM chat_conversations WHERE status = 'open'"); }
}
