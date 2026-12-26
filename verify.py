"""Build deterministic LF-normalized static releases with --build, or verify committed outputs."""
import base64
import hashlib
import json
import re
import sys
from pathlib import Path


def read_lf(path: Path) -> str:
    return path.read_text(encoding='utf-8').replace('\r\n', '\n')


def sha256_b64(text: str) -> str:
    return base64.b64encode(hashlib.sha256(text.encode('utf-8')).digest()).decode('ascii')


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sign_csp(html: str) -> str:
    assert '<script>' in html and '</script>' in html
    script = html.split('<script>', 1)[1].split('</script>', 1)[0]
    return html.replace('SCRIPT_HASH', sha256_b64(script))


HALF_SUN_SVG = (
    '<svg viewBox="0 0 40 36" width="26" height="24" aria-hidden="true">'
    '<path d="M0,20 A20,20 0 0,1 40,20 Z"/>'
    '<rect x="0" y="23" width="40" height="4" rx="1"/>'
    '<rect x="5" y="30" width="30" height="3" rx="1"/>'
    '</svg>'
)


def make_info_page(title: str, desc: str, body_html: str) -> str:
    return (
        '<!doctype html><html lang="en"><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src \'none\'; style-src \'unsafe-inline\'; img-src \'self\' data:; base-uri \'none\'; form-action \'none\'; object-src \'none\'">'
        '<meta name="referrer" content="no-referrer">'
        f'<meta name="description" content="{desc}">'
        '<meta name="robots" content="index, follow">'
        f'<title>{title} | AfterGlow</title>'
        '<link rel="icon" href="../app.png">'
        '<style>'
        ':root{--paper:#FAF8F0;--surface:#FFFFFF;--surface-2:#F3EFE4;--ink:#20221E;--muted:#56534C;--clay:#A62F18;--mark:#BC381B;--plum:#28223E;--line:#20221E22}'
        '@media(prefers-color-scheme:dark){:root{--paper:#1D182E;--surface:#28223E;--surface-2:#322B4C;--ink:#FAF8F0;--muted:#D3CCE0;--clay:#FFD572;--mark:#FFD572;--plum:#FAF8F0;--line:#FAF8F026}}'
        '*{box-sizing:border-box}body{margin:auto;max-width:920px;padding:28px 16px 64px;background:var(--paper);color:var(--ink);font:17px/1.55 system-ui,-apple-system,Arial,sans-serif}'
        'header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--line);margin-bottom:28px;flex-wrap:wrap}'
        '.logo{display:inline-flex;align-items:center;gap:10px;font:700 22px/1 Georgia,serif;letter-spacing:-.02em;text-decoration:none;color:var(--ink)}'
        '.logo svg{fill:var(--mark)}'
        '.author{font-size:14px;font-weight:700;padding:5px 12px;border-radius:8px;background:var(--surface-2);border:1px solid var(--line)}'
        'h1{font:700 clamp(34px,5vw,56px)/1.05 Georgia,serif;letter-spacing:-.03em;margin:0 0 16px}'
        'h2{font:700 22px/1.2 Georgia,serif;margin:0 0 12px;color:var(--ink)}p,li{color:var(--muted);max-width:68ch}strong{color:var(--ink)}'
        'code{background:var(--surface-2);padding:2px 6px;border-radius:6px;color:var(--clay);font:600 14px/1.4 monospace}'
        'section{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:22px;margin:16px 0}'
        'a.btn{display:inline-flex;align-items:center;min-height:44px;padding:10px 20px;border-radius:8px;background:var(--clay);color:var(--surface);text-decoration:none;font-weight:700;font-size:15px}'
        'a.btn:hover{opacity:.92}'
        'nav{display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-top:26px}nav a:not(.btn){color:var(--ink);text-decoration:underline;text-underline-offset:4px;font-size:15px;min-height:44px;display:inline-flex;align-items:center}'
        '.stepsGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px}'
        '.step{background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:16px}.step b{background:#DFFA84;color:#20221E;padding:2px 6px;border-radius:4px}'
        '.step .n{display:inline-block;font:700 12px/1 monospace;letter-spacing:.08em;color:var(--clay);margin-bottom:6px}'
        'footer{margin-top:40px;padding-top:16px;border-top:1px solid var(--line);font-size:14px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}'
        '@media print{body{background:#fff;color:#000}section,.step{background:#fff;color:#000;border-color:#ccc}p,li,h2,strong{color:#000}}'
        '</style>'
        f'<header><a class="logo" href="../">{HALF_SUN_SVG}<span>AfterGlow</span></a><span class="author">@the.suryaputraa</span></header>'
        f'<main><h1>{title}</h1>{body_html}'
        '<nav><a class="btn" href="../">Use my export</a><a href="../export/">Export guide</a><a href="../privacy/">Privacy</a><a href="../security/">Security</a><a href="../methods/">Methods</a><a href="../faq/">FAQ</a></nav>'
        '</main>'
        '<footer><span>AfterGlow is an independent tool for analysing your own Instagram export. Not affiliated with or endorsed by Instagram or Meta.</span><span>Created by @the.suryaputraa</span></footer></html>\n'
    )


def build_extra_pages() -> dict[str, str]:
    def step_card(num: str, grp: str, heading: str, action: str, result: str) -> str:
        return (
            '<div class="step">'
            f'<span class="n">STEP {num} · {grp}</span>'
            f'<div style="font-weight:700;font-size:17px;margin-bottom:6px">{heading}</div>'
            f'<p style="margin:0 0 8px">{action}</p>'
            f'<div style="font-size:13px"><strong>Next:</strong> {result}</div>'
            '</div>'
        )

    export_html = (
        '<p>Follow these nine manual steps inside Instagram to request a <strong>JSON ZIP archive (not HTML)</strong>. Requesting an export requires an Instagram connection; analysing it in AfterGlow runs locally offline. These cards are original text instructions — no account credentials are ever requested.</p>'
        '<section><h2>Quick groups &amp; nine steps (Android, iPhone &amp; Web)</h2>'
        '<p><strong>Quick groups:</strong> Account (01–02) · Information (03–04) · Device (05–07) · Dates &amp; Format JSON (08) · Download ZIP parts (09)</p>'
        '<div class="stepsGrid">'
        + step_card('01', 'ACCOUNT', 'Open profile settings', 'Open Instagram, go to your Profile tab, and tap ☰ (More → Settings on instagram.com).', 'Look for Meta Account or Accounts Center.')
        + step_card('02', 'ACCOUNT', 'Open Accounts Center', 'Choose Meta Account / Accounts Center at the top of Settings (labels vary slightly by app version).', 'Account center settings appear.')
        + step_card('03', 'INFORMATION', 'Open information & permissions', 'Tap Your information and permissions below Connected experiences.', 'Opens the personal data menu.')
        + step_card('04', 'INFORMATION', 'Open Export your information', 'Tap Export your information (or Download your information in older app builds).', 'Shows Create export and Current activity.')
        + step_card('05', 'DEVICE', 'Tap Create export', 'Select Create export to start a new local archive request (or go to step 09 if one is ready).', 'Opens the profile selector.')
        + step_card('06', 'DEVICE', 'Choose your Instagram profile', 'Select only the single Instagram profile you want to inspect. Keep separate accounts in separate exports.', 'Opens destination options.')
        + step_card('07', 'DEVICE', 'Choose Export to device', 'Select Export to device (never transfer to a third-party cloud service).', 'Opens scope, date range, and format.')
        + step_card('08', 'FORMAT · JSON', 'Pick scope, Dates & switch HTML → JSON', 'Choose categories (or likes, saves &amp; comments for a lighter file), pick a date range (e.g. Last year or All time), tap <b>Format → JSON</b> (never HTML), set Media quality to Low, and tap Start export.', 'Instagram queues the local ZIP.')
        + step_card('09', 'DOWNLOAD', 'Save every ZIP part locally', 'When Meta notifies you, return to Export your information and download every ZIP part into local Downloads / Save to Files (not cloud-only placeholders).', 'Open AfterGlow → Use my export and select all parts.')
        + '</div>'
        '<div class="step" style="margin-top:14px"><strong>If your menu looks different:</strong> Search “Export your information” inside Instagram Settings. You do not need messages or a lifetime archive unless you want those optional views; likes, saves and comments create a fast, lighter ZIP.</div>'
        '</section>'
    )
    privacy_html = (
        '<section><h2>Local-only processing &amp; static delivery</h2><p>AfterGlow parses selected Instagram ZIP or JSON files entirely inside your browser session memory with zero telemetry, cookies, accounts, third-party scripts, or external fonts. Ordinary static hosts may still log standard HTTP requests for public HTML/JS assets.</p></section>'
        '<section><h2>One-to-one chat consent (review before read)</h2><p>When you pick or drop a ZIP, AfterGlow opens file review before extracting any file. One-to-one chat counting starts checked on a fresh visit so you can uncheck it directly above <strong>Read selected files</strong>. When unchecked, message entries are skipped before decompression (and your Off choice is preserved across retries and navigation). When enabled, one-to-one metadata (participants, senders, timestamps) stays strictly in memory for the local Private chats inspector only — message text bodies, group threads, and attachments are discarded, and private totals never appear in share cards, PNGs, ZIPs, clipboard summaries, or printouts.</p></section>'
        '<section><h2>Hide, erase &amp; deletion limits</h2><p>Quick hide pauses playback and conceals private DOM/accessible text until you explicitly resume. Delete my data permanently clears active state, workers, timers, aliases, object URLs, and canvases without reloading. Browser extensions, OS screenshots, original ZIPs, and already saved files remain outside AfterGlow’s control.</p></section>'
    )
    security_html = (
        '<section><h2>Content Security Policy &amp; Worker Isolation</h2><p>All HTML documents and the parser worker enforce <code>connect-src \'none\'</code>, strict script SHA-256 hash pinning, frame ancestors denial, and strict ZIP/JSON bounds (256 inputs, 180,000 entries, 96 MB/file, 450 MB total, 120 MB private data, 800,000 public rows, 250,000 private rows).</p></section>'
        '<section><h2>Report a vulnerability safely</h2><p>Report security issues privately via <a href="https://github.com/StratagemVX/AfterGlow/security/advisories/new" rel="noopener noreferrer" target="_blank">GitHub Private Vulnerability Reporting</a> (or directly to <strong>@the.suryaputraa</strong> for UI concerns). Never attach real Instagram exports, chat logs, passwords, or private recap screenshots.</p>'
        '<p><strong>Safe report example:</strong> Include only browser + version, steps to reproduce, and a synthetic fixture description (for example: <em>“Chrome 134 on Windows — moving Interactions before Cover caused Save PNG to download Cover.”</em>).</p></section>'
    )
    methods_html = (
        '<section><h2>Confirmed Total Reels Watched</h2><p>Counts confirmed recorded Reel views only: dedicated Reel-watch files, explicit Reel/Clips type markers, or validated <code>instagram.com/reel/...</code> URLs in watch records. Ordinary videos and unclassified records are tracked separately so combined totals reconcile (<code>confirmed + other + unresolved = recorded views</code>). Rewatches at distinct timestamps count again.</p></section>'
        '<section><h2>Days, Streaks, Scoring &amp; Estimates</h2><ul>'
        '<li><strong>Interaction days &amp; streak:</strong> Distinct local calendar dates and longest consecutive run across post likes, comment likes, authored comments, saves, and story reactions (chats excluded).</li>'
        '<li><strong>Recorded activity days &amp; streak:</strong> Distinct local calendar dates and longest consecutive run across any accepted non-chat event (watch-only dates extend this streak but never the interaction streak).</li>'
        '<li><strong>Weekday vs weekend ratio:</strong> Divides average events per actual eligible weekend day by average events per actual eligible weekday in the selected calendar span (never a fixed 5:2 ratio; displays “No comparison” when a divisor is zero).</li>'
        '<li><strong>Inner circle points:</strong> Like / comment like / story reaction +1, save +2, comment +3 (ties keep equal rank; self handle excluded before ranking).</li>'
        '<li><strong>Viewing sessions:</strong> Split watch events when gap &gt; threshold (default 5 min, range 1–30 min); single view = 20 s, multi-view = elapsed span + min(mean gap, 45 s). Long session = 10+ views or 5+ spanning ≥ 20 min.</li>'
        '<li><strong>Estimated activity time:</strong> Splits all non-chat events at gaps ≥ 10 min, adding 60 s per session. Always labelled as an estimate — not measured OS screen time or guaranteed minimum.</li>'
        '<li><strong>Personality (Playful):</strong> Checked in order using unrounded rates: ≥40 confirmed Reels/day → Reels Regular; ≥40 videos/day → Video Regular; ≥25% late-night → Night Owl; ≥20% saves → Collector; ≥65% rounded comments+reactions → Social Butterfly; comments &gt; post likes → Conversationalist; else Explorer. Skipped when activity is insufficient.</li>'
        '</ul></section>'
    )
    faq_html = (
        '<section><h2>Does AfterGlow upload my data?</h2><p>No. Processing runs locally inside your browser session memory. You can also save the portable standalone HTML file and run it from disk offline.</p></section>'
        '<section><h2>What is the difference between the offline download and offline cache?</h2><p><strong>Save portable app (HTML)</strong> downloads a single self-contained file you can open directly from disk without a server. <strong>Offline cache (hosted mode)</strong> stores versioned static assets in a Service Worker cache for reloading this site offline — it never caches your exports or generated cards.</p></section>'
        '<section><h2>What if my file is HTML instead of JSON?</h2><p>Meta defaults some requests to HTML. Request a new archive with <strong>Format → JSON</strong> (Step 8 of the <a href="../export/">Export guide</a>); HTML archives are rejected safely before reading.</p></section>'
        '<section><h2>Why does it say "Watch history unavailable" vs "0"?</h2><p>If your archive has no watch-history JSON, or watch records fall outside the selected dates, AfterGlow shows Unavailable or “No watch records in [period]” rather than inventing zero. Zero appears only when complete verified coverage contains no matching views.</p></section>'
        '<section><h2>Can AfterGlow block screenshots or cloud backups?</h2><p>No website can prevent OS screenshots, browser extensions, or cloud-synced Downloads folders. Always inspect the share preview before saving PNGs or ZIPs.</p></section>'
    )
    return {
        'export/index.html': make_info_page('Export guide', 'Nine-step instructions to request your Instagram data in JSON format for AfterGlow.', export_html),
        'privacy/index.html': make_info_page('Privacy', 'Local processing, explicit review before reading one-to-one chat counts, and deletion limits.', privacy_html),
        'security/index.html': make_info_page('Security', 'Content Security Policy, worker bounds, and private vulnerability reporting for AfterGlow.', security_html),
        'methods/index.html': make_info_page('Methods & Calculations', 'Exact rules for Reels Watched, both streak definitions, weekday rates, sessions, and estimates.', methods_html),
        'faq/index.html': make_info_page('FAQ', 'Frequently asked questions about AfterGlow offline Instagram recap.', faq_html),
    }


def main():
    root = Path(__file__).resolve().parent
    build_mode = '--build' in sys.argv
    app_template = read_lf(root / 'app.html')
    parser_src = read_lf(root / 'src' / 'parser.js')
    worker_parser_src = read_lf(root / 'src' / 'worker-parser.js')
    model_src = read_lf(root / 'src' / 'model.js')
    motion_src = read_lf(root / 'src' / 'motion.js')
    sw_template = read_lf(root / 'worker.js')
    icon = (root / 'public' / 'iphone' / 'app.png').read_bytes()
    og_image = (root / 'public' / 'og.png').read_bytes()

    # Inline pure JS modules into app template deterministically
    inlined_js = '\n'.join([parser_src, model_src, motion_src])
    source = app_template.replace('/*__MODULES__*/', inlined_js)
    parser_worker_bundle = parser_src + '\n' + worker_parser_src + '\n'

    manifest = json.dumps({
        'name': 'AfterGlow',
        'short_name': 'AfterGlow',
        'start_url': './',
        'scope': './',
        'display': 'standalone',
        'theme_color': '#FAF8F0',
        'background_color': '#FAF8F0',
        'icons': [{'src': './app.png', 'sizes': '512x512', 'type': 'image/png'}]
    })

    extra_pages = build_extra_pages()
    version_hash = hashlib.sha256()
    for part in [source, parser_worker_bundle, sw_template, manifest, json.dumps(extra_pages, sort_keys=True)]:
        version_hash.update(part.encode('utf-8'))
    version_hash.update(icon)
    version = version_hash.hexdigest()

    shell = sign_csp(source.replace("'BUILD_ID'", f"'{version}'"))

    # Build portable standalone HTML (no service worker, no manifest, no external URLs)
    local = source.replace('<link rel=manifest href="./manifest.webmanifest">', '').replace('<link rel=icon href="./app.png">', '').replace('<link rel=apple-touch-icon href="./app.png">', '').replace('<link rel=ard href="./.well-known/ard.json">', '').replace('<link rel=canonical href="https://afterglow-recap.vercel.app/">', '').replace('<meta property=og:url content="https://afterglow-recap.vercel.app/">', '').replace('<meta property=og:image content="https://afterglow-recap.vercel.app/og.png">', '').replace('<meta property=og:image:width content="1200">', '').replace('<meta property=og:image:height content="630">', '').replace('<meta name=twitter:image content="https://afterglow-recap.vercel.app/og.png">', '')
    local = re.sub(r'<a[^>]*id=gcalBtn[^>]*>.*?</a>', '', local)
    local = local.replace("worker-src 'self'; manifest-src 'self'", "worker-src 'none'")
    local = local.replace("img-src 'self'", "img-src")
    local = local.replace('const IS_PORTABLE = false;', 'const IS_PORTABLE = true;')
    local = local.replace("'BUILD_ID'", f"'{version}'")
    portable = sign_csp(local)
    assert 'navigator.serviceWorker' not in portable or 'IS_PORTABLE' in portable
    assert 'https://' not in portable, 'Portable HTML must not contain external HTTPS links'

    # Compose service worker with embedded immutable public assets
    worker_js = sw_template
    for key, val in {
        'shell': shell,
        'portable': portable,
        'parserWorker': parser_worker_bundle,
        'manifest': manifest,
        'icon': base64.b64encode(icon).decode('ascii'),
        'extraPages': extra_pages,
        'version': version
    }.items():
        worker_js += f'\nconst {key} = {json.dumps(val)};'
    worker_js += '\n'

    robots = 'User-agent: *\nAllow: /\nSitemap: https://afterglow-recap.vercel.app/sitemap.xml\n'
    llms_txt = (
        '# AfterGlow\n\n'
        '> An independent, offline-first Instagram recap web app that counts confirmed Total Reels Watched locally in your browser. Zero uploads, zero logins, zero analytics.\n\n'
        '## Key Pages\n'
        '- [Home](https://afterglow-recap.vercel.app/): Launch AfterGlow, run the synthetic demo, or import an Instagram JSON export.\n'
        '- [Export Guide](https://afterglow-recap.vercel.app/export/): Nine-step instructions to request your Instagram JSON export.\n'
        '- [Privacy](https://afterglow-recap.vercel.app/privacy/): Local processing, opt-in private chat metadata handling, and deletion limits.\n'
        '- [Security](https://afterglow-recap.vercel.app/security/): Content Security Policy (`connect-src \'none\'`), worker isolation, and reporting.\n'
        '- [Methods](https://afterglow-recap.vercel.app/methods/): Exact rules for Total Reels Watched, inclusive calendar days, and session estimates.\n'
        '- [FAQ](https://afterglow-recap.vercel.app/faq/): Common questions about offline use and Reel counts.\n'
    )
    ard_json = json.dumps({
        'schemaVersion': '1.0',
        'name': 'AfterGlow',
        'description': 'Offline-first Instagram recap counting confirmed Total Reels Watched locally in the browser.',
        'url': 'https://afterglow-recap.vercel.app/',
        'resources': [
            {'type': 'webpage', 'name': 'AfterGlow App', 'url': 'https://afterglow-recap.vercel.app/'},
            {'type': 'documentation', 'name': 'Export Guide', 'url': 'https://afterglow-recap.vercel.app/export/'},
            {'type': 'documentation', 'name': 'Privacy', 'url': 'https://afterglow-recap.vercel.app/privacy/'},
            {'type': 'documentation', 'name': 'Security', 'url': 'https://afterglow-recap.vercel.app/security/'},
            {'type': 'documentation', 'name': 'Methods', 'url': 'https://afterglow-recap.vercel.app/methods/'},
            {'type': 'documentation', 'name': 'FAQ', 'url': 'https://afterglow-recap.vercel.app/faq/'},
            {'type': 'llms-txt', 'name': 'llms.txt', 'url': 'https://afterglow-recap.vercel.app/llms.txt'}
        ]
    }, indent=2) + '\n'
    sitemap = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        '  <url><loc>https://afterglow-recap.vercel.app/</loc></url>\n'
        '  <url><loc>https://afterglow-recap.vercel.app/export/</loc></url>\n'
        '  <url><loc>https://afterglow-recap.vercel.app/privacy/</loc></url>\n'
        '  <url><loc>https://afterglow-recap.vercel.app/security/</loc></url>\n'
        '  <url><loc>https://afterglow-recap.vercel.app/methods/</loc></url>\n'
        '  <url><loc>https://afterglow-recap.vercel.app/faq/</loc></url>\n'
        '</urlset>\n'
    )

    outputs: dict[str, bytes] = {}
    for prefix in ['', 'iphone/']:
        outputs[f'{prefix}app.png'] = icon
        outputs[f'{prefix}index.html'] = shell.encode('utf-8')
        outputs[f'{prefix}Afterglow.html'] = portable.encode('utf-8')
        outputs[f'{prefix}sw.js'] = worker_js.encode('utf-8')
        outputs[f'{prefix}parser.worker.js'] = parser_worker_bundle.encode('utf-8')
        outputs[f'{prefix}manifest.webmanifest'] = manifest.encode('utf-8')

    outputs['robots.txt'] = robots.encode('utf-8')
    outputs['llms.txt'] = llms_txt.encode('utf-8')
    outputs['.well-known/ard.json'] = ard_json.encode('utf-8')
    outputs['sitemap.xml'] = sitemap.encode('utf-8')
    outputs['og.png'] = og_image
    for rel, content in extra_pages.items():
        outputs[rel] = content.encode('utf-8')

    pub = root / 'public'
    stale = []
    for rel, data in sorted(outputs.items()):
        target = pub / rel
        if build_mode:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
        elif not target.exists() or target.read_bytes() != data:
            stale.append(str(target.relative_to(root)))

    # Write unsigned deterministic release manifest
    release_manifest = {
        'version': '3.1.0',
        'buildId': version,
        'signed': False,
        'note': 'Unsigned build manifest. Same-host checksums cannot prove publisher identity.',
        'artifacts': {
            rel: {'bytes': len(data), 'sha256': sha256_hex(data)}
            for rel, data in sorted(outputs.items())
        }
    }
    manifest_bytes = (json.dumps(release_manifest, indent=2) + '\n').encode('utf-8')
    manifest_path = root / 'release-manifest.json'
    if build_mode:
        manifest_path.write_bytes(manifest_bytes)
    elif not manifest_path.exists() or manifest_path.read_bytes() != manifest_bytes:
        stale.append('release-manifest.json')

    if stale:
        sys.exit('Stale outputs: ' + ', '.join(stale))

    # Enforce no APK binaries in public/
    apks = list(pub.rglob('*.apk'))
    assert not apks, f'APK files forbidden in public/: {apks}'

    # Enforce valid CSP script hashes and connect-src 'none' on all HTML outputs
    for html_file in pub.rglob('*.html'):
        raw = html_file.read_bytes().decode('utf-8')
        assert "connect-src 'none'" in raw, f"Missing connect-src 'none' in {html_file}"
        if '<script>' in raw:
            script = raw.split('<script>', 1)[1].split('</script>', 1)[0]
            expected = f"script-src 'sha256-{sha256_b64(script)}'"
            assert expected in raw, f"CSP script hash mismatch in {html_file}"

    print(f'Verified deterministic release {version[:12]} ({len(outputs)} artifacts, unsigned)')


if __name__ == '__main__':
    main()
