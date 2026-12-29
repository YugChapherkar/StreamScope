set -eu
mkdir -p public/media/live
cd public/media/live
exec ffmpeg -loglevel error -re -stream_loop -1 -i ../demo.mp4 -map 0:v -map 0:v -map 0:v -map 0:a -c:v libx264 -threads 2 -preset ultrafast -g 48 -sc_threshold 0 -s:v:0 640x360 -s:v:1 960x540 -b:v:0 500k -b:v:1 1100k -b:v:2 2200k -c:a aac -f dash -window_size 10 -extra_window_size 10 -seg_duration 2 -adaptation_sets "id=0,streams=v id=1,streams=a" -hls_playlist 1 -hls_master_name demo.m3u8 demo.mpd
