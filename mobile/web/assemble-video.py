# Turns the captured frames and captions of one part into an mp4 (phone on top, caption bar below).
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

part_dir = sys.argv[1]
out_mp4 = sys.argv[2] if len(sys.argv) > 2 else part_dir + '.mp4'
data = json.load(open(os.path.join(part_dir, 'frames.json')))
frames, captions, end = data['frames'], data['captions'], data['end']
FFMPEG = '/usr/local/bin/ffmpeg'
FONT = 'node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'
font = ImageFont.truetype(FONT, 38)
small = ImageFont.truetype(FONT, 26)

W, PH, STRIP = 780, 1688, 230
comp_dir = os.path.join(part_dir, 'comp')
os.makedirs(comp_dir, exist_ok=True)

def caption_at(t):
    cur = ''
    for c in captions:
        if c['t'] <= t: cur = c['text']
        else: break
    return cur

def wrap(draw, text, fnt, width):
    words, lines, line = text.split(), [], ''
    for w in words:
        trial = (line + ' ' + w).strip()
        if draw.textlength(trial, font=fnt) <= width: line = trial
        else:
            lines.append(line); line = w
    if line: lines.append(line)
    return lines

lines_out, last_key, last_img = [], None, None
for i, f in enumerate(frames):
    text = caption_at(f['t'])
    key = (f['file'], text)
    img = Image.new('RGB', (W, PH + STRIP), '#170D1C')
    img.paste(Image.open(f['file']).convert('RGB').resize((W, PH)), (0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle([0, PH, W, PH + STRIP], fill='#2A1630')
    d.text((W // 2, PH + 26), 'GIST  ·  browser preview of the app', font=small, fill='#C9B3D3', anchor='mt')
    y = PH + 84
    for ln in wrap(d, text, font, W - 80)[:3]:
        d.text((W // 2, y), ln, font=font, fill='#FFFFFF', anchor='mt'); y += 50
    p = os.path.join(comp_dir, f'c{i:06d}.jpg')
    img.save(p, quality=88)
    nxt = frames[i + 1]['t'] if i + 1 < len(frames) else end
    lines_out.append((p, max(1 / 60, nxt - f['t'])))

with open(os.path.join(part_dir, 'list.txt'), 'w') as fh:
    for p, dur in lines_out:
        fh.write(f"file '{os.path.abspath(p)}'\nduration {dur:.4f}\n")
    fh.write(f"file '{os.path.abspath(lines_out[-1][0])}'\n")

subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', os.path.join(part_dir, 'list.txt'),
                '-vf', 'fps=25,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-movflags', '+faststart', out_mp4], check=True)
total = sum(d for _, d in lines_out)
print(f'wrote {out_mp4}: {total:.1f} s, {os.path.getsize(out_mp4)/1e6:.1f} MB')
