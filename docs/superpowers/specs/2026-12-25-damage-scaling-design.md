# Rancangan: skala damage mengikuti panjang kampanye

Tanggal: 2026-12-25

## Maksud

Game berakhir terlalu cepat. Argumen bagus (skor 7–8) menghasilkan damage 74–80 dari HP 100, sehingga tiap pemain hanya butuh 2 giliran untuk habis. Pilihan panjang kampanye (`maxRounds`, 4–20) tidak berpengaruh.

Tujuan: game berjalan sesuai panjang yang dipilih pemain, tanpa mengubah skor hakim.

## Tujuan dan bukan tujuan

- Tujuan: damage per giliran diskalakan ke `maxRounds`; territory ikut diskalakan; pemenang saat ronde habis tetap ditentukan territory.
- Bukan tujuan: mengubah rubrik penilaian, rumus damage dasar, unit, atau batas `maxRounds`.

## Pendekatan yang dipertimbangkan

1. **Skala damage mengikuti `maxRounds`** (dipilih). HP tetap 100. Rumus damage akhir = `round(dasar × 1,25 / maxRounds)`. Territory = `damage akhir × 0,5`.
2. HP diperbesar menjadi `80 × maxRounds`. Rasio damage/HP sama dengan opsi 1, tetapi angka HP menjadi 320–1600 dan bar HP di layar harus diubah.
3. Damage dibagi 4 (batas 1–20), HP 100. Perubahan paling kecil, tetapi `maxRounds` tetap tidak berpengaruh: game selalu selesai sekitar 5–6 ronde.

Opsi 1 dipilih karena `maxRounds` menjadi penentu panjang game dan angka yang tampil di layar tetap kecil.

## Keputusan

- Damage dasar tidak berubah: infanteri = rata-rata logika & relevansi × 10; kavaleri = retorika × 10 × 1,5 jika menyerang balik; artileri = faktual × 15 jika faktual ≥ 8. Dibulatkan lalu dibatasi 1–80.
- Damage akhir = `max(1, round(damageDasar × 1,25 / maxRounds))`.
- Pergeseran territory = `damageAkhir × 0,5` poin persen, nilai territory dibatasi 0–100.
- Dengan damage dasar 80, damage akhir = `round(100 / maxRounds)`. Total damage selama `maxRounds` giliran = 100 (HP penuh), dan total pergeseran territory = 50 poin persen.
- Batas damage dasar tetap 80, sehingga skor 8 dan 8,5 sama kuatnya. Durasi tetap mudah diprediksi.
- `maxRounds` selalu diambil dari data game (bawaan 10).

## Yang diserahkan ke pelaksana

- Tambah parameter `maxRounds` di `calculateCombat` (`backend/src/services/combat.ts`) dan pakai di `resolveTurn.ts`.
- Ganti rumus territory di `resolveTurn.ts`.
- Perbarui bagian matematika tempur di `README.md`.
