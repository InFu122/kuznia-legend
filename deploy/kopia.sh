#!/bin/sh
# Codzienna kopia zapasowa bazy graczy (usługa `kopia` w docker-compose.yml).
# Kopia od razu po starcie (np. po zaniku prądu) i potem codziennie o KOPIA_GODZINA czasu UTC
# (3 UTC = 4:00 czasu polskiego zimą, 5:00 latem). Zostaje KOPIE_ILE najnowszych plików, starsze znikają.
# Plik to zrzut w formacie pg_dump -Fc (skompresowany); przywracanie: docs/SERWER.md → „Kopie zapasowe”.
set -u

DIR="${KOPIE_DIR:-/kopie}"
KEEP="${KOPIE_ILE:-14}"
HOUR="${KOPIA_GODZINA:-3}"
DB_HOST="${PGHOST:-postgres}"
START_WAIT="${KOPIA_START:-60}"

mkdir -p "$DIR"

kopia() {
  f="$DIR/kuznia-$(date -u +%Y-%m-%d_%H%M).dump"
  # Najpierw do pliku tymczasowego; dopiero sprawdzona kopia dostaje właściwą nazwę.
  if pg_dump -h "$DB_HOST" -U nakama -d nakama -Fc -f "$f.tmp" && pg_restore -l "$f.tmp" >/dev/null; then
    mv "$f.tmp" "$f"
    echo "$(date -u '+%F %T') kopia gotowa: $(basename "$f") ($(du -h "$f" | cut -f1))"
  else
    rm -f "$f.tmp"
    echo "$(date -u '+%F %T') BŁĄD: kopia bazy się nie udała" >&2
  fi
  # Zostaje KEEP najnowszych kopii.
  ls -1t "$DIR"/kuznia-*.dump 2>/dev/null | tail -n +"$((KEEP + 1))" | while read -r old; do rm -f "$old"; done
}

# Ile sekund do najbliższej pełnej godziny HOUR (UTC).
do_godziny() {
  now=$(( $(date -u +%s) % 86400 ))
  w=$(( (HOUR * 3600 - now + 86400) % 86400 ))
  [ "$w" -eq 0 ] && w=86400
  echo "$w"
}

sleep "$START_WAIT"
kopia
while true; do
  sleep "$(do_godziny)"
  kopia
done
