# Milestone Taşı — Proje Özeti

Masaüstünün kenarında duran, projenin aktif milestone'unu gösteren küçük bir taş. Amaç, milestone'larla ilerlemeyi hem hatırlatıcı hem de eğlenceli hale getirmek. Her milestone tamamlandığında kısa bir geriye bakış yapılır, ardından taş mühürlenir.

İlk kullanım alanı Türkiye Halüsinasyon Haritası projesinin milestone'larıydı. v1.0 ile herkesin kurabileceği bir "skill + widget" paketi: tek bir kurulum `.exe`'si ve tepsiden kurulan Claude skill'i.

## Mimari

- **`milestones.json`**: tek doğruluk kaynağı. Konumu `%USERPROFILE%\.milestone-stone\milestones.json`. GitHub modunda doğruluk kaynağı depodaki dosya, yereldeki önbellek.
- **Widget (Electron)**: dosyayı okur, taşı çizer, + / − ve mühürleme işlemlerini dosyaya yazar. Dosya dışarıdan değişirse kendini yeniler.
  - `main.js`: şeffaf, çerçevesiz pencere; varsayılan yeri sağ alt köşe, sürüklenince yeri köşeye göre saklanır. Taşın dışında kalan alanda tıklamalar masaüstüne geçer.
  - `preload.js`: arayüz ile dosya sistemi arasındaki köprü.
  - `store.js`: dosyayı güvenle okuyup atomik yazan katman (bozuk JSON'da çökmez, yedek tutar). `npm test` ile denenir.
  - `remote.js`: isteğe bağlı GitHub modu. Bir depodaki dosyayı çekip o deponun yerel kopyasına yazar (yerel tikleri koruyarak); yerel kopya önbellek olarak kalır.
  - `sources.js`: `config.json`'daki izlenen depo listesi (v0.3 tek depo biçimi de geçerli), her deponun yerel kopyası (`repos\sahip__ad.json`), en son hareket eden depoyu bulma, eski `milestones.json`'u ilk deponun kopyasına taşıma.
  - `index.html`: taş tasarımı (SVG), büyüme ve dönme animasyonu, mantık.
  - `prefs.js`: bu bilgisayara özel pencere ayarları (`prefs.json`: boyut, konum, üstte tutma, bildirim, ses). `milestones.json`'dan ayrı, çünkü GitHub modunda o dosya depodan gelir.
  - `notify.js`: dışarıdan tamamlanan milestone'u bulur ve motive edici bildirim metnini seçer.
  - `stats.js`: seri (üst üste ilerleme günleri, `activity.json`), tamamlanan iş ve mühür sayısı.
  - `github-auth.js`: "GitHub ile bağlan" (cihaz kodu akışı, OAuth App), kullanıcının depolarını listeleme, depoda plan var mı bakma, token'ı Windows'un şifrelemesiyle (`safeStorage`) `auth.json`'da saklama.
  - `setup.html` + `setup-preload.js`: kurulum penceresi (ilk açılışta ve tepsiden "Depoları seç…"). `config.json`'u o yazar; kimse elle düzenlemez.
  - `i18n.js`: Türkçe ve İngilizce metinler. Tepsi, bildirim, taş ve kurulum penceresi aynı tabloyu kullanır. Dil `prefs.json` içinde (`auto` Windows dilini izler).
  - `skill-install.js`: paketle gelen skill'i `%USERPROFILE%\.claude\skills\milestone-stone` klasörüne kopyalar (tepsi: "Claude skill'ini kur").
  - `assets/`: uygulama simgesi (`icon.svg` kaynak; `icon.ico` tepsi ve .exe için, `icon.png` bildirim için).
  - `milestones.json` (uygulamadaki): yalnızca son yedek şablon, genel bir "İlk projem" planı. Yerel modda dosya yoksa taş kullanıcının dilinde küçük bir başlangıç planı yazar.
- **Paketleme**: `npm run dist` (electron-builder, `package.json` içindeki `build`). Tek kullanıcılık NSIS kurulumu `dist\Milestone-Stone-Setup-<sürüm>.exe`; skill `resources\skills` altında asar dışında durur ki dosya olarak kopyalanabilsin. `build/installer.nsh` kaldırırken "Windows açılınca başlat" kaydını siler. appId (`com.greythegangalf.milestone-stone`) bildirimlerin AppUserModelID'siyle aynı olmalı.
- **Şema**: `SCHEMA.md` ve `milestones.schema.json` (sürüm 1).
- **Skill v0** (`skills/milestone-stone`): Claude ile konuşurken aynı JSON dosyasını okuyup yazar. "M0 bitti" denince retroyu yürütür ve taşı mühürler; PROJE.md'den ya da konuşmadan plan çıkarabilir. `scripts/stone.js` dosyayı doğrulayıp atomik yazar.

## Tasarım kararları

- Taş özgün bir tasarım: ortası oyulmuş yuvarlak, üzerinde kırmızı kuşak ve düğüm, yuvarlağın içinde milestone numarası. Herhangi bir oyundaki taşın kopyası değil, ve öyle kalmalı.
- Tarih yok, milestone var. Hedef, milestone'ların "bitti" tanımlarını tamamlamak.
- Yuvarlağın etrafındaki halka ilerlemeyi gösteriyor. 5 gün ilerleme olmazsa nabız gibi atıyor (`staleDays` ayarı).
- Duraklatma birinci sınıf bir durum: kullanıcı ilerlemeyen bir işi suçluluk duymadan durdurabilmeli.
- Taş varsayılan olarak üstte durmaz; masaüstünde bekler, tepsiden öne çağrılır. Yer işgal etmemeli.
- Uygulama simgesi taşın kendisinin sadeleştirilmiş hali (aynı özgün tasarım), 16 px'te de okunacak şekilde.
- Bildirim yalnızca dışarıdan gelen tamamlanmada gider; kullanıcı taşın üstündeyken zaten görüyor.
- Seri suçluluk üretmemeli: kırılınca uyarı yok, yalnızca sessizce sıfırdan başlar. Bugün boşsa gün bitene kadar seri bozulmuş sayılmaz. Duraklatma ilkesiyle uyumlu.
- Mühürleme anı "Kesik": özgün bir samuray silüeti (geniş şapka, taşın kuşağıyla aynı kırmızıda atkı ve kuşak) taşı tek çapraz çekişle keser, yarılar ayrılır, kılıç kınına girince altın dikişle birleşir, taş ancak o zaman sıradakine geçer. Hiçbir oyun ya da filmdeki karakterin kopyası değil, öyle kalmalı.
- Mühürleme sesi dosya değil, Web Audio ile üretiliyor (davul, çelik çınlaması, çatlama, kın tıkı, geniş akor ve çanlar); tepsiden kapatılabilir.
- Taş her açılışta görünür; gizleme yalnızca o oturum için.
- Birden fazla proje: her proje kendi deposunda kendi `milestones.json`'unu tutar; taş yalnızca `config.json`'daki depoları izler. "En son hareket eden" planın `updatedAt` alanıyla belirlenir (skill ve taş her yazışta ayarlar), ek GitHub isteği gerekmez. Tepsiden bir depo seçilirse taş orada kalır (`prefs.json` içinde `repo`). Tikler depo başına ayrı kopyada durur, birbirine karışmaz.
- Kurulumda hiçbir dosya elle düzenlenmez: GitHub'a cihaz koduyla bağlanılır (token kopyalanmaz), depolar listeden tiklenir. Varsayılan izin kapsamı boş (yalnızca herkese açık depolar okunur); özel depolar için GitHub OAuth App'lere yalnızca `repo` kapsamını sunduğu için bu kullanıcı açıkça işaretlerse istenir. Taş bu izinle de GitHub'a yazmaz.
- Planı olmayan depoda taş kendisi dosya oluşturmaz: GitHub'ın "yeni dosya" sayfasını boş planla doldurup açar ya da Claude'a söylenecek cümleyi kopyalar.
- Skill izlenmeyen bir depoda plan bulursa taşa eklemeyi bir kez sorar; onaylanırsa `stone.js watch` ile ekler, çalışan taş birkaç saniyede görür.
- Depo etiketi taşın tepesinde küçük bir taş levha: taşla birlikte küçülmez ki her boyutta okunsun; plan açıkken ve kesik sırasında gizlenir.
- Kurulum kullanıcı başına ve yönetici izni istemez. Kaldırma kullanıcının verisini (`.milestone-stone`) ve kopyalanan skill'i silmez.
- v1.0'da otomatik güncelleme yok: yeni sürüm GitHub Releases'ten elle indirilir. Kod imzalama ve yayımlama ayrıca konuşulacak.

## Durum

**v0.1 (2026-11-21):** Widget çalışıyor; headless Chromium'da test edildi. Gerçek Windows'ta henüz denenmedi.

**v0.2 (2026-11-24):** Bozuk/yarım JSON'a dayanıklılık, atomik yazma, içeriğe dayalı dış değişiklik algılama; yazılı şema; Skill v0. Widget ile skill'in birlikte çalışması gerçek Windows'ta henüz denenmedi.

**v0.3 (2026-11-24):** GitHub modu: `config.json` ile widget dosyayı bir GitHub deposundan birkaç dakikada bir çeker (`remote.js`, ETag ile hafif). Skill bulutta dosyayı commit'le günceller. Yerel mod aynen çalışıyor. Gerçek bir depoyla Windows'ta henüz denenmedi.

**v0.4 (2026-11-24):** Tepsi simgesi ve menüsü (göster/gizle, boyut ön ayarları ve Ctrl + tekerlek, her zaman üstte, Windows açılınca başlat, bildirim, kapat), taş simgesi, tamamlanma bildirimi, tek örnek kilidi, özel depo için token adımları. Windows'ta denendi (2026-11-26).

**v0.5 (2026-11-26):** Sürükle-bırak ve konum saklama, açılışta köşeye yeniden yerleşme, taş her açılışta görünür, küçük boyutta plan %100 açılır, seri ve sayaç, güçlü mühürleme anı ve ses. Windows'ta denendi.

**v0.6 (2026-12-09):** Mühürleme anı "Kesik": samuray taşı ikiye keser, yarılar altın dikişle birleşip sıradaki milestone'a geçer; destansı Web Audio sesi.

**v0.7 (2026-12-09):** Birden fazla proje: `config.json`'da izlenen depo listesi, her depo için ayrı yerel kopya, taş en son hareket eden projeyi gösterir, tepsiden Proje seçimi, taşın tepesinde depo etiketi, başka projede tamamlanan milestone için proje adlı bildirim, geçişte orada mühürlenen taş için kesik. Skill izlenen depoda bitirdiği maddeyi kendisi tikler. Windows'ta denendi (2026-12-09).

**v0.8 (2026-12-10):** Kurulum penceresi: GitHub ile cihaz koduyla bağlanma, token Windows'ta şifreli, depoları listeden seçme (tepsiden "Depoları seç…"), planı olmayan depo için GitHub'da boş plan ya da Claude'a çıkarttırma. `config.json` değişince taş yeniden başlamadan yeni listeyi izler. İngilizce arayüz ve tepsiden dil seçimi. Skill izlenmeyen depodaki planı taşa eklemeyi önerir (`stone.js watch`). Windows'ta denendi (2026-12-10).

**v1.0 (2026-12-13):** Windows kurulum dosyası (electron-builder, NSIS, tek kullanıcı), tepsiden "Claude skill'ini kur / güncelle", yerel modda genel başlangıç planı (Halüsinasyon planı artık şablon değil), kaldırırken otomatik başlatma kaydı silinir, sıkı CSP ve sandbox (PR #9), MIT lisansı. Windows'ta henüz denenmedi.

## Yol haritası (öncelik sırasıyla)

1. ~~**Windows'ta gerçek test**~~ (v0.4 ile yapıldı).
2. ~~**Skill v0**~~ (v0.2) ve ~~**GitHub'dan çekme**~~ (v0.3) yapıldı. İleride belki: taştaki tikleri de depoya yazmak (token'a yazma izni gerekir). Şimdilik taş depoya yazmaz, yerel tikler çekmede korunur.
3. ~~**Taşı sürükleyip konumlandırma**~~ (v0.5).
4. ~~**Windows açılışında otomatik başlatma**~~, tepsi, boyut ve bildirim (v0.4) yapıldı.
5. ~~**Mühürleme anı**~~, seri ve sayaç (v0.5) yapıldı; samuray kesiği ve yeni ses (v0.6).
6. ~~**Birden fazla proje**~~ (v0.7).
7. ~~**Kolay kurulum**~~ ve İngilizce (v0.8).
8. ~~**Paketleme ve skill kurulumu**~~ (v1.0). Sonra: kod imzalama, GitHub Releases'e yayımlama, otomatik güncelleme (electron-updater).
9. **Retro geçmişi**: mühürlenmiş taşların notlarını bir arada görmek.

## Claude Projesi için talimat önerisi

> Bu proje Milestone Taşı: Windows için bir Electron masaüstü widget'ı ve ona bağlanacak bir Claude skill'i. Kod ve tasarım kararları PROJE.md dosyasında. Yanıtları Türkçe ver. Değişiklik önerirken çalışan tam dosyayı ver, yama parçaları değil. Taş tasarımı özgün kalmalı, hiçbir oyun ya da filmdeki bir nesneyi kopyalamamalı. Ana projem (Türkiye Halüsinasyon Haritası) öncelikli; bu projede bir oturumu küçük ve bitirilebilir tut.