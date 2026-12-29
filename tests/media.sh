set -eu
mkdir -p public/media
cd public/media
encode(){ ffmpeg -hide_banner -loglevel error -y "$@"; }
encode -f lavfi -i "smptebars=size=1280x720:rate=24,drawtext=font=monospace:text='StreamScope    %{pts\\:hms}':fontsize=42:x=(w-tw)/2:y=300:fontcolor=white:box=1:boxborderw=24:boxcolor=black,drawbox=x=0:y=0:w=iw:h=8:c=lime:t=fill" -f lavfi -i sine=frequency=440 -t 36 -c:v libx264 -threads 3 -preset veryfast -pix_fmt yuv420p -g 48 -sc_threshold 0 -c:a aac -movflags faststart demo.mp4
encode -i demo.mp4 -c copy demo.mkv
encode -i demo.mp4 -an -c copy silent.mp4
encode -i demo.mp4 -c:v copy -c:a ac3 ac3.mkv
encode -i demo.mp4 -map 0:v -map 0:v -map 0:v -map 0:a -c:v libx264 -threads 2 -preset veryfast -g 48 -sc_threshold 0 -s:v:0 640x360 -s:v:1 960x540 -b:v:0 500k -b:v:1 1100k -b:v:2 2200k -c:a copy -f dash -seg_duration 2 -adaptation_sets "id=0,streams=v id=1,streams=a" -hls_playlist 1 -hls_master_name demo.m3u8 demo.mpd
printf '1\n00:00:00,000 --> 00:00:08,000\nHello नमस्ते\n' > demo.srt
printf 'WEBVTT\n\n00:00:00.000 --> 00:00:08.000\nHello नमस्ते\n' > demo.vtt
printf '<MPD><Period>' > malformed.mpd
head -c 1200 demo.mp4 > truncated.mp4
sed -e '/^media_2.m3u8$/a #EXT-X-STREAM-INF:BANDWIDTH=2450000,RESOLUTION=1280x720,AUDIO="group_A1"\nsecond.m3u8' demo.m3u8 > duplicate.m3u8
cp media_2.m3u8 second.m3u8
python3 - <<'PY'
from pathlib import Path
import re
m=Path("demo.mpd").read_text()
d=re.search('mediaPresentationDuration="(.*?)"',m)[1]
period=m[m.index('<Period '):m.index('</Period>')+9]
m=m.replace('mediaPresentationDuration="'+d+'"','mediaPresentationDuration="PT72S"')
next_period=period.replace('<Period id="0" start="PT0.0S">','<Period id="1" start="PT36S">')
Path('periods.mpd').write_text(m.replace('</MPD>',next_period+'</MPD>'))
PY
