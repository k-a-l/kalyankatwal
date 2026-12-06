<?php
declare(strict_types=1);

/**
 * Minimal SMTP client (STARTTLS / SSL, AUTH LOGIN) — InfinityFree free hosting blocks PHP mail(),
 * so password resets and chat notifications go through an SMTP provider such as Gmail
 * (smtp.gmail.com:587 + an App Password) or Brevo (smtp-relay.brevo.com:587).
 */
final class Mailer
{
    public static function configured(): bool
    {
        $d = Settings::get('mail.driver');
        if ($d === 'mail') return true;
        return $d === 'smtp' && Settings::get('mail.host') !== '' && self::fromAddress() !== '';
    }

    private static function fromAddress(): string
    {
        $f = Settings::get('mail.from_email');
        return filter_var($f, FILTER_VALIDATE_EMAIL) ? $f : (filter_var(Settings::get('mail.username'), FILTER_VALIDATE_EMAIL) ? Settings::get('mail.username') : '');
    }

    /** @return array{ok:bool,error?:string} */
    public static function send(string $to, string $subject, string $html, ?string $text = null, ?string $replyTo = null): array
    {
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return ['ok' => false, 'error' => 'Invalid recipient address'];
        $driver = Settings::get('mail.driver');
        if ($driver === 'none' || !self::configured()) return ['ok' => false, 'error' => 'Email is not set up yet (Admin → Email).'];
        $from = self::fromAddress();
        $fromName = Settings::get('mail.from_name') ?: 'Website';
        $text ??= trim(html_entity_decode(strip_tags(preg_replace('/<br\s*\/?>|<\/p>/i', "\n", $html)), ENT_QUOTES, 'UTF-8'));
        $boundary = 'b' . bin2hex(random_bytes(8));
        $host = parse_url(Http::baseUrl(), PHP_URL_HOST) ?: 'localhost';
        $headers = [
            'Date: ' . gmdate('D, d M Y H:i:s') . ' +0000',
            'From: ' . self::encodeName($fromName) . " <$from>",
            "To: <$to>",
            'Subject: ' . self::encodeHeader($subject),
            'Message-ID: <' . bin2hex(random_bytes(12)) . "@$host>",
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"$boundary\"",
        ];
        if ($replyTo && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) $headers[] = "Reply-To: <$replyTo>";
        $body = "--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text))
              . "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
              . "--$boundary--\r\n";

        if ($driver === 'mail') {
            $ok = @mail($to, self::encodeHeader($subject), $body, implode("\r\n", array_filter($headers, static fn($h) => !str_starts_with($h, 'To:') && !str_starts_with($h, 'Subject:'))), "-f$from");
            return $ok ? ['ok' => true] : ['ok' => false, 'error' => 'PHP mail() is disabled on this host — use SMTP.'];
        }
        try {
            self::smtp($from, $to, implode("\r\n", $headers) . "\r\n\r\n" . $body);
            return ['ok' => true];
        } catch (Throwable $e) {
            return ['ok' => false, 'error' => $e->getMessage()];
        }
    }

    private static function smtp(string $from, string $to, string $data): void
    {
        $host = Settings::get('mail.host');
        $port = (int) (Settings::get('mail.port') ?: 587);
        $enc = Settings::get('mail.encryption');
        $remote = ($enc === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
        $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'SNI_enabled' => true, 'peer_name' => $host]]);
        $fp = @stream_socket_client($remote, $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $ctx);
        if (!$fp) throw new RuntimeException("Could not connect to $host:$port ($errstr)");
        stream_set_timeout($fp, 15);
        $read = static function () use ($fp): string {
            $out = '';
            while (($line = fgets($fp, 1024)) !== false) { $out .= $line; if (strlen($line) < 4 || $line[3] === ' ') break; }
            return $out;
        };
        $cmd = static function (string $c, array $ok) use ($fp, $read): string {
            if ($c !== '') fwrite($fp, $c . "\r\n");
            $r = $read();
            if (!in_array((int) substr($r, 0, 3), $ok, true)) {
                $shown = str_starts_with($c, 'AUTH') || strlen($c) > 60 ? strtok($c, ' ') : $c;
                throw new RuntimeException("SMTP error after '$shown': " . trim($r));
            }
            return $r;
        };
        $helo = parse_url(Http::baseUrl(), PHP_URL_HOST) ?: 'localhost';
        $cmd('', [220]);
        $ehlo = $cmd("EHLO $helo", [250]);
        if ($enc === 'tls') {
            $cmd('STARTTLS', [220]);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) throw new RuntimeException('TLS negotiation failed');
            $ehlo = $cmd("EHLO $helo", [250]);
        }
        $user = Settings::get('mail.username');
        if ($user !== '') {
            $cmd('AUTH LOGIN', [334]);
            $cmd(base64_encode($user), [334]);
            $cmd(base64_encode(Settings::get('mail.password')), [235]);
        }
        $cmd("MAIL FROM:<$from>", [250]);
        $cmd("RCPT TO:<$to>", [250, 251]);
        $cmd('DATA', [354]);
        $data = preg_replace('/^\./m', '..', $data); // dot-stuffing
        $cmd($data . "\r\n.", [250]);
        fwrite($fp, "QUIT\r\n");
        fclose($fp);
    }

    private static function encodeHeader(string $s): string { return preg_match('/[^\x20-\x7e]/', $s) ? '=?UTF-8?B?' . base64_encode($s) . '?=' : $s; }
    private static function encodeName(string $s): string { $s = str_replace(['"', "\r", "\n"], '', $s); return preg_match('/[^\x20-\x7e]/', $s) ? self::encodeHeader($s) : "\"$s\""; }

    /** Branded HTML email shell. */
    public static function layout(string $title, string $bodyHtml, ?string $buttonText = null, ?string $buttonUrl = null): string
    {
        $btn = $buttonText && $buttonUrl ? '<p style="margin:28px 0"><a href="' . e($buttonUrl) . '" style="background:#f4c45f;color:#1a1206;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:700;letter-spacing:.04em;display:inline-block">' . e($buttonText) . '</a></p>' : '';
        return '<!doctype html><html><body style="margin:0;background:#0b0d12;padding:32px 12px;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#e7eaee">'
            . '<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#12161d;border:1px solid #232833;border-radius:18px"><tr><td style="padding:32px">'
            . '<p style="margin:0 0 18px;font:600 12px monospace;letter-spacing:.2em;color:#f4c45f">KK. · BEYOND THE HORIZON</p>'
            . '<h1 style="margin:0 0 16px;font-size:24px;color:#fff">' . e($title) . '</h1>'
            . '<div style="font-size:15px;line-height:1.6;color:#c9ced6">' . $bodyHtml . '</div>' . $btn
            . '<p style="margin:26px 0 0;font-size:12px;color:#7c8492">Sent by ' . e(parse_url(Http::baseUrl(), PHP_URL_HOST) ?: 'your website') . '</p>'
            . '</td></tr></table></body></html>';
    }
}
