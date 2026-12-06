<?php
declare(strict_types=1);

/** Media uploads (images + PDFs) into /uploads/YYYY/MM with strict type checks. */
final class Upload
{
    private const TYPES = [
        'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif', 'image/avif' => 'avif',
        'application/pdf' => 'pdf',
    ];

    public static function store(array $file, int $userId, string $alt = ''): array
    {
        if (!isset($file['error']) || is_array($file['error'])) throw new InvalidArgumentException('No file received.');
        if ($file['error'] !== UPLOAD_ERR_OK) {
            throw new InvalidArgumentException(match ($file['error']) {
                UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'That file is larger than the host allows.',
                UPLOAD_ERR_NO_FILE => 'No file received.',
                default => 'Upload failed (code ' . $file['error'] . ').',
            });
        }
        if (!is_uploaded_file($file['tmp_name'])) throw new InvalidArgumentException('Invalid upload.');
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']) ?: '';
        if (!isset(self::TYPES[$mime])) throw new InvalidArgumentException('Only JPG, PNG, WebP, GIF, AVIF images and PDF files are allowed.');
        $max = $mime === 'application/pdf' ? 10 : 6;
        if ($file['size'] > $max * 1024 * 1024) throw new InvalidArgumentException("Files must be under {$max} MB.");
        $w = $h = null;
        if (str_starts_with($mime, 'image/')) {
            $info = @getimagesize($file['tmp_name']);
            if (!$info) throw new InvalidArgumentException('That image could not be read.');
            [$w, $h] = $info;
            if ($w > 8000 || $h > 8000) throw new InvalidArgumentException('Images must be under 8000 × 8000 pixels.');
        }
        $ext = self::TYPES[$mime];
        $base = strtolower(preg_replace('/[^a-z0-9]+/i', '-', pathinfo((string) $file['name'], PATHINFO_FILENAME)));
        $base = trim(substr($base, 0, 48), '-') ?: 'file';
        $rel = Config::get('uploads_dir', 'uploads') . '/' . gmdate('Y/m');
        $dir = WEB_ROOT . '/' . $rel;
        if (!is_dir($dir) && !@mkdir($dir, 0755, true)) throw new RuntimeException('Could not create the uploads folder.');
        $name = $base . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
        if (!move_uploaded_file($file['tmp_name'], "$dir/$name")) throw new RuntimeException('Could not save the file.');
        @chmod("$dir/$name", 0644);
        $path = "$rel/$name";
        $id = Db::insert('media', ['filename' => mb_substr((string) $file['name'], 0, 190), 'path' => $path, 'mime' => $mime, 'size_bytes' => (int) $file['size'], 'width' => $w, 'height' => $h, 'alt' => $alt ? mb_substr($alt, 0, 190) : null, 'uploaded_by' => $userId]);
        Audit::log('media_upload', 'media', $id, $path);
        return Db::one('SELECT * FROM media WHERE id = ?', [$id]);
    }

    public static function delete(int $id): void
    {
        $m = Db::one('SELECT * FROM media WHERE id = ?', [$id]);
        if (!$m) return;
        $file = realpath(WEB_ROOT . '/' . $m['path']);
        $root = realpath(WEB_ROOT . '/' . Config::get('uploads_dir', 'uploads'));
        if ($file && $root && str_starts_with($file, $root . DIRECTORY_SEPARATOR)) @unlink($file);
        Db::q('DELETE FROM media WHERE id = ?', [$id]);
        Audit::log('media_delete', 'media', $id, $m['path']);
    }
}
