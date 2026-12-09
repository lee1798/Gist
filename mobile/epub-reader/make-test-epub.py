import zipfile
paras = [
 "The lamps along the pier had gone out one by one, and the water lay flat and grey.",
 "Everything had already come to this, and he told himself there was no use in regret.",
 "So he folded the letter, kept his face still, and walked on.",
 "A boat waited at the end of the harbour, its lantern burning low in the morning light.",
 "By noon the coast had thinned to a pale line, and nobody on deck spoke of home.",
 "The only passenger who looked back was a child, and she waved at the quiet sea until dawn.",
]
def chapter(n, title):
    body = "\n".join(f"<p>{p}</p>" for p in (paras * 6))
    return f'<?xml version="1.0" encoding="utf-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml"><head><title>{title}</title></head><body><h1>{title}</h1>\n{body}\n</body></html>'
container = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
opf = '''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">gist-test-1</dc:identifier><dc:title>The Quiet Harbour (test)</dc:title><dc:creator>Test Author</dc:creator><dc:language>en</dc:language></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="c2.xhtml" media-type="application/xhtml+xml"/></manifest>
<spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>'''
nav = '<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><ol><li><a href="c1.xhtml">Morning Ferry</a></li><li><a href="c2.xhtml">A Letter from Galle</a></li></ol></nav></body></html>'
with zipfile.ZipFile('test.epub', 'w') as z:
    z.writestr(zipfile.ZipInfo('mimetype'), 'application/epub+zip', compress_type=zipfile.ZIP_STORED)
    z.writestr('META-INF/container.xml', container, compress_type=zipfile.ZIP_DEFLATED)
    z.writestr('OEBPS/content.opf', opf, compress_type=zipfile.ZIP_DEFLATED)
    z.writestr('OEBPS/nav.xhtml', nav, compress_type=zipfile.ZIP_DEFLATED)
    z.writestr('OEBPS/c1.xhtml', chapter(1, 'Morning Ferry'), compress_type=zipfile.ZIP_DEFLATED)
    z.writestr('OEBPS/c2.xhtml', chapter(2, 'A Letter from Galle'), compress_type=zipfile.ZIP_DEFLATED)
print('ok')
