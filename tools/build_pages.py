# Generates one HTML file per clean path (schedule.html, results.html, ...) from index.html,
# changing only the title and the Open Graph block, so link previews (WhatsApp etc.) match each page.
# Run after every change to index.html:  python tools/build_pages.py
import re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = 'https://virtualsportsresults.com'
PAGES = {
    'schedule':        ('Schedule · ISF Gymnasiade Rio 2026 · Virtual Sports', 'Event schedule for Virtual Rowing (5 Dec) and Virtual Cycling (6 Dec), in Rio time and your local time.'),
    'results':         ('Live Results · ISF Gymnasiade Rio 2026 · Virtual Sports', 'Live results for Virtual Rowing and Virtual Cycling – Boys & Girls – ISF Gymnasiade Rio 2026.'),
    'cyclingweigh-in': ('Cycling Weigh-in · ISF Gymnasiade Rio 2026', 'Virtual Cycling athletes: submit your weigh-in video here. Watch the video guide before recording.'),
    'admin':           ('Admin · ISF Gymnasiade Rio 2026 · Virtual Sports', 'Technical team area – results entry and weigh-in review.'),
}
src = (ROOT / 'index.html').read_bytes().decode('utf-8')
nl = '\r\n' if '\r\n' in src else '\n'
for slug, (title, desc) in PAGES.items():
    og = nl.join([
        '    <!--OG-START-->',
        f'    <meta name="description" content="{desc}">',
        '    <meta property="og:type" content="website">',
        '    <meta property="og:site_name" content="ISF Gymnasiade Rio 2026 · Virtual Sports Results">',
        f'    <meta property="og:title" content="{title}">',
        f'    <meta property="og:description" content="{desc}">',
        f'    <meta property="og:url" content="{BASE}/{slug}">',
        f'    <meta property="og:image" content="{BASE}/og/{slug}.jpg">',
        '    <meta property="og:image:width" content="1200">',
        '    <meta property="og:image:height" content="630">',
        '    <meta name="twitter:card" content="summary_large_image">',
        f'    <meta name="twitter:image" content="{BASE}/og/{slug}.jpg">',
        '    <!--OG-END-->'])
    out = re.sub(r'    <!--OG-START-->.*?<!--OG-END-->', lambda m: og, src, count=1, flags=re.S)
    out = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', out, count=1)
    out = out.replace('<html lang="en">', '<html lang="en"><!-- GENERATED from index.html by tools/build_pages.py – do not edit -->', 1)
    (ROOT / f'{slug}.html').write_bytes(out.encode('utf-8'))
    print('wrote', slug + '.html')
