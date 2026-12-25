#!/bin/sh
# Pasa a OGG las voces recién generadas (banco.py e ia_hall.py escriben WAV) y borra el WAV. El juego solo lee OGG.
#   sh tools/voces/a-ogg.sh
find assets/sonidos/voces assets/sonidos/ia -name "*.wav" | while read -r f; do
  ffmpeg -nostdin -v error -y -i "$f" -c:a libvorbis -q:a 5 -map_metadata -1 "${f%.wav}.ogg" && rm "$f"
done
sed -i 's/\.wav"/.ogg"/' assets/sonidos/voces/indice.json
