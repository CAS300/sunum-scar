# sunum-scar

Moleküler Markörler ve Analiz Yöntemleri dersi — **SCAR (Sekansı Tanımlanmış Çoğaltılmış Bölge)** animasyonlu web sunumu.
Yayın: `sunum.erensahin.tr/scar.html`

- İçerik (kilitli): `content/SUNUM_METNI.md`
- `npm ci --ignore-scripts` ve `python build.py` komutları `src/` içeriğini çevrimdışı çalışan tek bir `dist/scar.html` dosyasına derler.
- Klavye: → / Space ileri · ← geri · F tam ekran · N notlar · O genel bakış · Home başa

## V3 · Moleküler Mercek

19 slaytta başlangıç kareleri dahil 96 durak var. Her ok tuşu bir durak ilerler veya geri döner. Animasyon sırasında yeni bir tuşa basıldığında geçiş tamamlanır ve sonraki adım başlar.

Three.js 0.187.0 yerel paketten gömülür. WebGL2 varsa moleküller tek bir bağlamda çizilir. WebGL2 yoksa kâğıt çizimler kullanılır. Akıcı hareket için tarayıcıda donanım hızlandırmayı açın.

Örneğin `scar.html#S16/2` hurma havuzlarını, `scar.html?static=1#S10/8` PCR uzamasının son karesini gösterir. S5–S11 ortak tezgâh sayacı kullandığı için bağlantıda görünen sayı slaydın yerel adımından farklı olabilir.

## Kontrol

Python ortamında Playwright, Chromium ve Pillow gereklidir. Derlemeden sonra şu komutları proje kökünde çalıştırın.

| Komut | Çıktı |
|---|---|
| `python tests/run_tests.py --strict` | Metin, gezinme, WebGL2 ve 2B rota, görsel çakışmalar, piksel eşitliği, bellek ve performans denetimleri. Geçerse her slaydın son karesini içeren `dist/scar.pdf` dosyasını üretir. |
| `python tests/mol_shots.py` | 1920 × 1080 ve 1366 × 768 karelerini `.hermes/shots_v3/` altına yazar ve mercek sınırlarını denetler. |
| `python tests/mol_checkpoints.py` | PCR döngülerini, zincir uçlarını, uyumsuz bazları ve fosfat sayılarını denetler. |
| `python tests/mol_timing.py` | Isınmadan sonra her molekül hareketinin FPS ve en uzun kare süresini ölçer. Yalnızca seçili slaytlar için sonuna örneğin `10 16` eklenebilir. |
