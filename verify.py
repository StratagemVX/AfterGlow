"""Build deterministic LF-normalized static releases with --build, or verify committed outputs."""
import base64
import hashlib
import json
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
        '*{box-sizing:border-box}body{margin:auto;max-width:920px;padding:32px 5vw 64px;background:radial-gradient(ellipse 80% 45% at 80% 10%,#0e3b3866,transparent 62%),#061114;color:#f6f2e8;font:16px/1.6 Arial,sans-serif}'
        'header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:18px;border-bottom:1px solid #ffffff22;margin-bottom:28px;flex-wrap:wrap}'
        '.logo{font-size:22px;font-weight:900;letter-spacing:-1px;text-decoration:none;color:#f6f2e8}.logo:before{content:"✳︎ ";color:#69f0ae}'
        '.author{font-size:14px;font-weight:700;padding:5px 12px;border-radius:30px;background:#122931cc;border:1px solid #ffffff24}h1{font-size:clamp(32px,5vw,52px);line-height:1.05;letter-spacing:-.04em;margin:0 0 16px}'
        'h2{font-size:22px;margin:0 0 12px;color:#f6f2e8}p,li{color:#a4c0c6;max-width:68ch}strong{color:#f6f2e8}code{background:#122931;padding:2px 6px;border-radius:6px;color:#69f0ae}'
        'section{background:#0c1c22e0;border:1px solid #ffffff20;border-radius:20px;padding:22px;margin:16px 0}'
        'a.btn{display:inline-flex;align-items:center;padding:11px 20px;border-radius:40px;background:#69f0ae;color:#071914;text-decoration:none;font-weight:800;font-size:14px}'
        'a.btn:hover{background:#8ef5c4}'
        'nav{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:26px}nav a:not(.btn){color:#9fb9c0;text-decoration:underline;text-underline-offset:4px;font-size:14px}nav a:not(.btn):hover{color:#69f0ae}'
        '.device{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}'
        '.step{background:#122931;border:1px solid #ffffff1c;border-radius:16px;padding:14px;margin:8px 0}.step b{background:#69f0ae;color:#071914;padding:2px 6px;border-radius:6px}'
        'footer{margin-top:40px;padding-top:16px;border-top:1px solid #ffffff22;font-size:13px;color:#8faab1}'
        '@media print{body{background:#fff;color:#000}section,.step{background:#fff;color:#000;border-color:#ccc}p,li,h2,strong{color:#000}}'
        '</style>'
        '<header><a class="logo" href="../">afterglow</a><span class="author">@the.suryaputraa</span></header>'
        f'<main><h1>{title}</h1>{body_html}'
        '<nav><a class="btn" href="../">Open AfterGlow</a><a href="../export/">Export Guide</a><a href="../privacy/">Privacy</a><a href="../security/">Security</a><a href="../methods/">Methods</a><a href="../faq/">FAQ</a></nav>'
        '</main>'
        '<footer>AfterGlow is an independent tool for analysing your own Instagram export. It is not affiliated with or endorsed by Instagram or Meta.</footer></html>\n'
    )


def build_extra_pages() -> dict[str, str]:
    def phone_svg(num: str, head: str, active: str, item1: str, item2: str) -> str:
        return (
            f'<div class="step" style="text-align:center"><svg viewBox="0 0 180 264" style="width:154px;margin:0 auto 10px;display:block" aria-hidden="true">'
            '<rect x="6" y="4" width="168" height="256" rx="22" fill="#0b0f14" stroke="#69f0ae55" stroke-width="2.5"/>'
            f'<text x="90" y="34" text-anchor="middle" font-family="monospace" font-size="9.5" font-weight="700" fill="#69f0ae">STEP {num} · {head}</text>'
            '<rect x="16" y="50" width="148" height="36" rx="9" fill="#152b33"/>'
            f'<text x="90" y="72" text-anchor="middle" font-family="Arial" font-size="10" fill="#cbd8dc">{item1}</text>'
            '<rect x="16" y="96" width="148" height="46" rx="11" fill="#69f0ae"/>'
            f'<text x="90" y="123" text-anchor="middle" font-family="Arial" font-size="10.5" font-weight="800" fill="#071914">{active}</text>'
            '<rect x="16" y="152" width="148" height="36" rx="9" fill="#152b33"/>'
            f'<text x="90" y="174" text-anchor="middle" font-family="Arial" font-size="10" fill="#ff9f8e">{item2}</text>'
            '<rect x="44" y="208" width="92" height="28" rx="14" fill="#0095f6"/>'
            '<text x="90" y="226" text-anchor="middle" font-family="Arial" font-size="10" font-weight="700" fill="#fff">Continue</text>'
            '</svg>'
            f'<strong>{num} · {active}</strong></div>'
        )

    export_html = (
        '<p>Request your complete Instagram export as a <strong>JSON ZIP archive (not HTML)</strong> so AfterGlow can read every folder locally on your device. Requesting the export requires internet; analysing it does not.</p>'
        '<section><h2>Six visual steps (Android, iPhone &amp; Web)</h2>'
        '<div class="device">'
        + phone_svg('01', 'INSTAGRAM', 'Accounts Center', 'Profile → ☰ Settings', 'Saved & Activity')
        + phone_svg('02', 'ACCOUNTS CENTER', 'Export your info', 'Your info & permissions', 'Personal details')
        + phone_svg('03', 'EXPORT', 'Export to device ●', 'Create export', 'Skip cloud transfer')
        + phone_svg('04', 'COMPLETE ZIP', 'All info · All time', 'Customize information', 'Avoid partial selection')
        + phone_svg('05', 'FORMAT', '● JSON (Required ✓)', 'Media quality: Low', '✕ Not HTML format')
        + phone_svg('06', 'DOWNLOADS', 'Save every .zip part', 'Available downloads', 'Local Files / Downloads')
        + '</div>'
        '<div class="step"><strong>Tip:</strong> On iPhone choose <b>Save to Files</b> (On My iPhone). On Android keep every `.zip` part locally in <b>Downloads</b> (not cloud-only placeholders). Always verify the downloaded file ends in <code>.zip</code> containing <code>.json</code> files — HTML exports are rejected.</div>'
        '</section>'
    )
    privacy_html = (
        '<section><h2>Local-only processing</h2><p>AfterGlow processes your selected Instagram export in browser session memory with no login, no server upload, no analytics, no cookies, and no external fonts or CDNs. The static host may still observe ordinary web requests for public HTML/JS assets.</p></section>'
        '<section><h2>Private conversations</h2><p>One-to-one chat analysis is <strong>off by default</strong>. When off, message entries are rejected before decompression. When opted in, raw bytes are scanned locally for participant names, senders, and dates only; message text is discarded and never displayed or exported to cards.</p></section>'
        '<section><h2>Deletion &amp; sharing limits</h2><p>Use <strong>Delete my data</strong> to clear the active session without reloading. Original ZIPs, saved PNGs/ZIPs, and items handed to other apps remain outside AfterGlow’s control and may sync via OS cloud backups.</p></section>'
    )
    security_html = (
        '<section><h2>Content Security Policy &amp; Worker Isolation</h2><p>Documents and the dedicated parser worker enforce <code>connect-src \'none\'</code>, script hash pinning, and no inline event handlers. Heavy ZIP/JSON parsing runs in a terminable worker with strict allowlists and hard bounds.</p></section>'
        '<section><h2>Reporting a vulnerability</h2><p>Report security issues privately via GitHub private vulnerability reporting on the repository. Never include real Instagram exports, signing keys, passwords, or private screenshots.</p></section>'
    )
    methods_html = (
        '<section><h2>Total Reels Watched</h2><p>Counts confirmed recorded Reel views only: dedicated Reel-watch files, explicit Reel/Clips type markers, or validated Instagram Reel URLs. Generic video views without a Reel marker are tracked separately and never inflate the confirmed Reel count. Rewatches at distinct timestamps count again.</p></section>'
        '<section><h2>Coverage &amp; Estimates</h2><ul>'
        '<li><strong>Day spans</strong> use inclusive local calendar dates (e.g., Oct 22 through Dec 4 = 44 days).</li>'
        '<li><strong>Inner circle</strong> scores: like/reaction +1, save +2, comment +3.</li>'
        '<li><strong>Scroll sessions</strong> split after the chosen quiet gap (default 5 min). Long scroll = 10+ views, or 5+ views spanning ≥20 min.</li>'
        '<li><strong>App time</strong> groups non-chat events with a 10-min break plus 60 s per session (estimate only, not actual screen time).</li>'
        '<li><strong>Personality</strong> uses deterministic rules and requires confirmed Reel evidence for <em>Reels Regular</em>; otherwise labels high video volume as <em>Video Regular</em>.</li>'
        '</ul></section>'
    )
    faq_html = (
        '<section><h2>Does AfterGlow upload my data?</h2><p>No. Processing happens locally in your browser. Even the portable HTML works offline via <code>file://</code>.</p></section>'
        '<section><h2>Why does it say "Confirmed views only · Total unknown"?</h2><p>When your watch history contains generic video records without explicit Reel markers, or when some records are missing/skipped, AfterGlow refuses to guess the full Reel total.</p></section>'
        '<section><h2>Do I need to install an APK?</h2><p>No. APK distribution was removed due to an unresolved Android WebView crash. Use a modern mobile or desktop browser, or save the offline HTML file.</p></section>'
        '<section><h2>Are screenshots prevented?</h2><p>No. Web apps cannot block OS screenshots or browser extensions. Always review cards before saving or sharing.</p></section>'
    )
    return {
        'export/index.html': make_info_page('Export Guide', 'Step-by-step instructions to export your Instagram data in JSON format for AfterGlow.', export_html),
        'privacy/index.html': make_info_page('Privacy', 'How AfterGlow protects your Instagram export locally with zero telemetry and opt-in chats.', privacy_html),
        'security/index.html': make_info_page('Security', 'Content Security Policy, worker isolation, input limits, and vulnerability reporting for AfterGlow.', security_html),
        'methods/index.html': make_info_page('Methods & Calculations', 'Exact rules for Total Reels Watched, inclusive dates, scoring, sessions, and personality labels.', methods_html),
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
        'theme_color': '#faf6eb',
        'background_color': '#faf6eb',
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
    local = source.replace('<link rel=manifest href="./manifest.webmanifest">', '').replace('<link rel=icon href="./app.png">', '').replace('<link rel=apple-touch-icon href="./app.png">', '').replace('<link rel=ard href="./.well-known/ard.json">', '').replace('<link rel=canonical href="https://afterglow-recap.vercel.app/">', '').replace('<meta property=og:url content="https://afterglow-recap.vercel.app/">', '').replace('<meta property=og:image content="https://afterglow-recap.vercel.app/og.png">', '').replace('<meta property=og:image:width content="1200">', '').replace('<meta property=og:image:height content="630">', '').replace('<meta name=twitter:image content="https://afterglow-recap.vercel.app/og.png">', '').replace('<a class=btn id=gcalBtn href="https://calendar.google.com/calendar/render?action=TEMPLATE&amp;text=Download+Instagram+export&amp;details=Request+your+Instagram+data+in+JSON+format+for+AfterGlow" target=_blank rel="noopener noreferrer">Google Calendar ↗</a>', '')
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
        '- [Export Guide](https://afterglow-recap.vercel.app/export/): Six-step instructions to request your Instagram JSON export.\n'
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
