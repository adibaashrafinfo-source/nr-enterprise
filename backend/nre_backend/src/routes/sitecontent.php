<?php
declare(strict_types=1);

/**
 * CMS: editable website content stored as key/value rows in site_content.
 * A missing row means "use the default text/media built into the website".
 */
const SITE_TEXT_KEYS = [
    'header.phone' => 40, 'header.cta_label' => 40,
    'hero.slides' => 4000,
    'footer.emails' => 600, 'footer.about' => 400, 'footer.copyright' => 200,
    'contact.banner_title' => 120, 'contact.banner_text' => 300, 'contact.emails' => 1500, 'contact.form_title' => 120, 'contact.visit_label' => 60, 'contact.call_label' => 60, 'contact.email_label' => 60, 'contact.heading' => 120, 'contact.intro' => 600,
    'about.md_name' => 120, 'about.md_title' => 120, 'about.md_message' => 2000,
    'home.about_text' => 1200,
];
const SITE_MEDIA_KEYS = ['header.logo' => 'image', 'footer.logo' => 'image', 'hero.poster' => 'image', 'hero.video' => 'video', 'about.md_photo' => 'image'];

/** Creates the table on first use so the CMS works even if the SQL update was not run yet. */
function siteContentEnsure(): bool
{
    static $ok = null;
    if ($ok !== null) return $ok;
    try {
        Db::exec('CREATE TABLE IF NOT EXISTS site_content (
            content_key VARCHAR(80) NOT NULL, content_value MEDIUMTEXT NULL,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (content_key)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
        return $ok = true;
    } catch (Throwable $e) {
        Log::error('site_content table: ' . $e->getMessage());
        return $ok = false;
    }
}
function siteContentAll(): array
{
    if (!siteContentEnsure()) return [];
    $o = [];
    foreach (Db::all('SELECT content_key, content_value FROM site_content') as $r) $o[$r['content_key']] = (string)$r['content_value'];
    return $o;
}
function siteContentSet(string $key, ?string $value): void
{
    if ($value === null || $value === '') Db::exec('DELETE FROM site_content WHERE content_key=?', [$key]);
    else Db::exec('INSERT INTO site_content (content_key, content_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE content_value=VALUES(content_value)', [$key, $value]);
}

Router::add('GET', '/public/site-content', 'P', fn(Request $r) => Response::ok((object)siteContentAll(), null, 200, true));
Router::add('GET', '/site-content', 'M', fn(Request $r) => Response::ok((object)siteContentAll()));

Router::add('PUT', '/site-content', 'M', function (Request $r) {
    $vals = $r->body['values'] ?? $r->body;
    if (!is_array($vals)) throw new ApiException('VALIDATION', 'Send values as an object', 422);
    $fields = [];
    foreach ($vals as $k => $v) {
        if (!isset(SITE_TEXT_KEYS[$k])) throw new ApiException('VALIDATION', "Unknown content key: $k", 422, [(string)$k => 'Unknown key']);
        if (!is_string($v) && $v !== null) throw new ApiException('VALIDATION', 'Text only', 422, [(string)$k => 'Text only']);
        $v = trim((string)$v);
        if (mb_strlen($v) > SITE_TEXT_KEYS[$k]) $fields[$k] = 'Too long (max ' . SITE_TEXT_KEYS[$k] . ')';
        if ($k === 'hero.slides' && $v !== '') {
            $j = json_decode($v, true);
            if (!is_array($j) || count($j) > 8) $fields[$k] = 'Invalid slides';
        }
    }
    if ($fields) throw new ApiException('VALIDATION', 'Please fix the highlighted fields', 422, $fields);
    if (!siteContentEnsure()) throw new ApiException('DB_SETUP', 'The site_content table is missing. Run UPDATE_2026-12-01_cms.sql in phpMyAdmin once.', 500);
    Db::tx(function () use ($vals) { foreach ($vals as $k => $v) siteContentSet((string)$k, trim((string)$v)); });
    Audit::log('site_content', 'UPDATE', null, ['keys' => array_keys($vals)]);
    Response::ok((object)siteContentAll());
});

// upload (or reset) one media item: multipart  key=<media key>  file=<file>  — or JSON/form  key + reset=1
Router::add('POST', '/site-content/media', 'M', function (Request $r) {
    $key = (string)($r->body['key'] ?? '');
    if (!isset(SITE_MEDIA_KEYS[$key])) throw new ApiException('VALIDATION', 'Unknown media key', 422, ['key' => 'Unknown key']);
    if (!siteContentEnsure()) throw new ApiException('DB_SETUP', 'The site_content table is missing. Run UPDATE_2026-12-01_cms.sql in phpMyAdmin once.', 500);
    $old = Db::val('SELECT content_value FROM site_content WHERE content_key=?', [$key]);
    if (($r->body['reset'] ?? '') === '1' || ($r->body['reset'] ?? false) === true) { $url = null; }
    else $url = SITE_MEDIA_KEYS[$key] === 'video' ? Upload::video($r->files, 'file', 'site') : Upload::image($r->files, 'file', 'site', true);
    siteContentSet($key, $url);
    if ($old && str_starts_with((string)$old, '/uploads/')) Upload::deletePublic((string)$old);
    Audit::log('site_content', 'MEDIA', null, ['key' => $key]);
    Response::ok(['key' => $key, 'url' => $url]);
});
