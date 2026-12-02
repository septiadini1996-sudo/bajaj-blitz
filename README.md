# BAJAJ BLITZ — Balap Bajaj Jakarta

[![Best Racing Game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/septiadini1996-sudo/bajaj-blitz/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/septiadini1996-sudo/bajaj-blitz/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

Balap bajaj roda tiga di sirkuit jalanan Jakarta — dibuat untuk kompetisi
[Best Racing Game](https://make.fun/bounty/best-racing-game-20261202-2000) di
make.fun. Bukan mobil sport, bukan kart: bajaj oranye 2-tak yang **miring**
saat menikung, berasap, dan berklakson melewati angkot, gerobak, dan polisi
tidur.

## Yang ada di dalam game

- **4 sirkuit**: Kota Tua (1.400 m, 9 tikungan), Pasar Senen (1.700 m,
  12 tikungan), Puncak (2.100 m, 14 tikungan), Pelabuhan (1.200 m, 6 tikungan)
- **6 pembalap**: DINI (kamu) melawan Budi, Sari, Joko, Dewi, dan Agus —
  masing-masing punya kecepatan puncak, akselerasi, dan handling sendiri
- **Kejuaraan 4 balapan**, 3 lap per balapan, poin 25-18-15-12-10-8,
  klasemen selalu terlihat, medali emas/perak/perunggu di akhir
- **Mekanik**: gas/rem/setir, drift-miring di tikungan (tahan setir = boost),
  polisi tidur yang melontarkan bajaj, lalu-lintas (angkot, gerobak, bus)
  sebagai rintangan, asap 2-tak, klakson
- **HUD saat balap**: LAP x/3, kecepatan km/jam, POS x/6, waktu balapan,
  poin kejuaraan, dan bar progres balapan
- **Seni lukisan**: bajaj hero, skyline Jakarta yang tenang dan berkabut,
  serta warung, palem, angkot, dan gapura finis — semuanya lukisan, bukan
  vektor gambar-kode
- **Suara sintesis WebAudio**: deru mesin 2-tak, klakson, gesek drift,
  benturan — tanpa file audio eksternal

## Cara main

Buka `game/index.html` di browser desktop (atau jalankan server statis dari
folder `game/`). Pilih sirkuit di menu, tekan Enter untuk mulai kejuaraan.

| Tombol | Aksi |
| --- | --- |
| ↑ / W | Gas |
| ↓ / S | Rem |
| ← → / A D | Belok (tahan di tikungan = drift) |
| Spasi / H | Klakson |
| P / Esc | Jeda |
| M | Suara hidup/mati |
| 1–4 | Pilih sirkuit langsung dari menu |

Mode khusus untuk pengujian: `?shot=menu|race|action|finish` me-render satu
frame dossier secara deterministik, `?demo=1` menjalankan satu balapan penuh
dengan autopilot.
