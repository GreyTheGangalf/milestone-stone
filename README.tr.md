# Milestone Taşı (v1.0)

[English](README.md)

Masaüstünün sağ alt köşesinde duran küçük bir taş. Ortasındaki yuvarlakta aktif milestone'un numarası yazar.

## Kurulum (Windows)

1. [Son sürümden](https://github.com/GreyTheGangalf/milestone-stone/releases/latest) `Milestone-Stone-Setup-x.y.z.exe` dosyasını indir.
2. Çalıştır. Yalnızca senin Windows kullanıcın için kurulur (yönetici izni istemez) ve taşı başlatır. Başlat menüsünde **Milestone Stone** olarak durur.
3. Kurulum dosyası henüz imzalı değil, bu yüzden Windows SmartScreen "Windows bilgisayarınızı korudu" diyebilir. **Ek bilgi**'ye, sonra **Yine de çalıştır**'a bas.

Kaynaktan çalıştırmak istersen: Node.js'in LTS sürümünü kur (https://nodejs.org), bu klasörde bir terminal aç ve:

```
npm install
npm start
```

İlk açılışta küçük bir **kurulum penceresi** çıkar: **GitHub ile bağlan**'a bas, açılan GitHub sayfasına panodaki kodu yapıştırıp onayla, sonra taşın izleyeceği depoları listeden tikle ve **Kaydet**. Hiçbir dosyayı elle düzenlemen gerekmez. GitHub kullanmak istemiyorsan **Şimdilik GitHub olmadan kullan** de; taş yerel dosyayla çalışır, pencereyi sonra tepsiden açabilirsin.

The stone also speaks English: it follows the Windows language, and the tray menu has **Dil / Language**.




## Kullanım

- **Taşa tıkla:** taş büyür, arkası döner ve milestone planı görünür. Plan taş ne kadar küçük olursa olsun en az %100 boyutta açılır, yazılar okunur kalır.
- **Taşı basılı tutup sürükle:** taşı ekranda istediğin yere bırak. Yeri hatırlanır. Tepsi menüsündeki **Köşeye geri al** ile sağ alt köşeye döner. Taş bir kenara çok yakınsa plan açılırken ekrana sığsın diye bir anlığına içeri kayar, kapanınca yerine döner.
- **+ / −:** maddeyi tamamlandı ya da tamamlanmadı olarak işaretler. Yuvarlağın etrafındaki halka ilerledikçe dolar.
- **‹ ›:** diğer taşlara bakmanı sağlar.
- **Duraklat / Devam et:** taşı duraklatır. Duraklatılan taş grileşir.
- Bütün maddeler + olunca **geriye bakış** kutusu ve **Mühürle** düğmesi çıkar. Mühürleme anında taşın yanında bir samuray belirir, tek bir çapraz çekişle taşı ikiye keser, yarılar kesik boyunca ayrılır; kılıç kınına girince yarılar altın bir dikişle birleşir ve taş sıradaki milestone'a geçer (parlama, ışık dalgaları, kıvılcımlar). Davul, çelik çınlaması, taş çatlaması, kın tıkı ve geniş bir akorla biten ses Web Audio ile üretilir. Skill ya da GitHub taşı mühürlerse de aynısı olur.
- Planın altındaki satır ilerlemeni sayar: kaç gün üst üste ilerlediğin (en az bir maddeyi tamamladığın günler), toplam kaç iş tamamladığın ve kaç taş mühürlediğin. Bugün henüz ilerleme olmaması seriyi bozmaz; gün bitene kadar dünkü seri sayılır.
- Aktif taşta 5 gün boyunca ilerleme olmazsa halka yavaşça nabız gibi atmaya başlar.
- **Depo etiketi:** GitHub modunda taşın tepesindeki küçük levha taşın hangi depoyu gösterdiğini yazar (açık planın başında `sahip/ad` olarak da görünür).
- **↺:** taşı geri çevirir. **taşı gizle:** taşı ekrandan kaldırır, uygulama tepside çalışmaya devam eder. Uygulama bir sonraki açılışta taşı yine gösterir.

## Tepsi menüsü

Taş açıkken görev çubuğunda, saatin yanındaki gizli simgeler (^) arasında taş simgesi durur. Simgeye sol tıklayınca taş öne gelir. Sağ tıklayınca menü açılır:

- **Taşı göster / gizle**
- **Proje** (yalnızca GitHub modunda): **Otomatik: en son hareket eden** seçiliyken taş, planı en son değişen depoyu gösterir (Claude bir maddeyi tiklediğinde ya da sen taşta tiklediğinde). Listeden bir depo seçersen taş o depoda kalır; her deponun yanında aktif milestone'u ve yüzdesi yazar.
- **Depoları seç…** (bağlı değilsen **GitHub ile bağlan…**): kurulum penceresini açar. Depo ekleyip çıkarırsın, taş yeniden başlamadan yeni listeyi izler.
- **Boyut:** Küçük (%75), Orta (%100), Büyük (%130). İnce ayar için farenin imleci taşın üstündeyken **Ctrl + fare tekerleği** (%50 ile %200 arası, %5 adımlarla).
- **Köşeye geri al:** sürüklenmiş taşı sağ alt köşeye döndürür.
- **Her zaman üstte tut:** kapalıyken (varsayılan) taş masaüstünde durur ve açtığın pencerelerin arkasında kalır. Görmek istediğinde simgeye tıkla.
- **Windows açılınca başlat**
- **Dil / Language:** Sistem dili, Türkçe ya da English. Tepsi, taş, bildirimler ve kurulum penceresi hemen değişir.
- **Tamamlanınca bildirim gönder:** taş bir milestone'un bütün maddelerinin tamamlandığını dışarıdan öğrendiğinde (skill, GitHub ya da dosyayı elle düzenleme) motive edici bir Windows bildirimi gönderir. Bildirime tıklayınca taş açılır ve mühürlemeye hazır olur. Taşın üstünde kendin tiklediğinde bildirim gelmez, çünkü Mühürle düğmesi zaten çıkar.
- **Mühürlerken ses çal:** mühürleme sesini açar ya da kapatır.
- **Dene → Bildirim / Mühürleme anı:** ikisini de gerçek bir milestone'u bitirmeden görmek için.
- **Claude skill'ini kur** (kuruluysa **güncelle**): skill'i Claude Code'un klasörüne kopyalar ve klasörü açar (aşağıya bak).
- **GitHub'dan şimdi çek** (yalnızca GitHub modunda, bütün depolar)
- **GitHub bağlantısını kes** (bağlıysan): bu bilgisayardaki token'ı siler. GitHub'daki izni tamamen kaldırmak için GitHub'da **Settings → Applications → Authorized OAuth Apps** sayfasından "Milestone Stone"u kaldır.
- **Taşı kapat:** uygulamadan çıkar.

Bu ayarlar ve taşın yeri `%USERPROFILE%\.milestone-stone\prefs.json` dosyasında saklanır. Seri için ilerleme yapılan günler `activity.json` dosyasında tutulur. `milestones.json` içindeki eski `settings.alwaysOnTop` ayarı artık kullanılmıyor.

`npm start` ile çalışırken **Windows açılınca başlat**, bu klasördeki Electron'u başlatır; klasörü taşırsan seçeneği kapatıp yeniden aç. Kurulumla gelen taşta böyle bir şey gerekmez.

**Kaldırmak için:** **Ayarlar → Uygulamalar → Yüklü uygulamalar → Milestone Stone → Kaldır**. Bu, **Windows açılınca başlat** kaydını da siler. Planların ve ayarların (`%USERPROFILE%\.milestone-stone\`) silinmez; istersen o klasörü de sil.

**Bildirim gelmiyorsa:** Windows ayarlarında bildirimlerin ve "Rahatsız etmeyin" modunun durumuna bak. `npm start` ile çalışırken bildirim yine de gelmezse `node_modules\electron\dist\electron.exe` dosyasına sağ tıklayıp "Başlat'a sabitle" de; Windows bazı sürümlerde bildirim için Başlat menüsünde bir kayıt istiyor.

## Veri

Durum şu dosyada tutulur: `%USERPROFILE%\.milestone-stone\milestones.json`

İlk açılışta bu klasördeki `milestones.json` dosyası oraya kopyalanır. Dosyayı elle düzenleyebilirsin; taş değişikliği birkaç saniye içinde görür. Dosyanın biçimi [SCHEMA.md](SCHEMA.md) dosyasında.

Dosya bozulursa ya da yarım kaydedilirse taş çökmez, son geçerli hali göstermeye devam eder. Açılışta bozuk bulunan dosya `milestones.json.corrupt-<zaman>` adıyla kenara alınır ve `milestones.json.bak` yedeğinden devam edilir.

Ayarlar (`settings`):
- `staleDays`: halkanın kaç gün ilerleme olmayınca nabız atmaya başlayacağı.

Pencereyle ilgili ayarlar (boyut, üstte tutma) tepsi menüsünde.

## GitHub modu (birden fazla proje)

Her projenin kendi deposunda kendi `milestones.json` dosyası durur. Claude işi bitirince o depodaki dosyayı commit'le günceller, taş da izlediği depoları birkaç dakikada bir çeker. Taş en son hareket eden projeyi gösterir; tepsiden başka bir projeye geçebilirsin.

### Kolay yol: kurulum penceresi (v0.8)

1. Tepsiden **GitHub ile bağlan…** (ilk açılışta pencere kendiliğinden çıkar).
2. Depoların herkese açıksa "Özel depolarımı da göster" kutusunu boş bırak: taş hiçbir izin istemez, yalnızca herkese açık depoları okur. Özel depoların varsa kutuyu işaretle; GitHub, OAuth uygulamalarına özel depoları okumak için yalnızca tam depo erişimi (`repo`) sunuyor. Taş bu izinle de GitHub'a hiçbir şey yazmaz.
3. **GitHub ile bağlan**'a bas. Kod panoya kopyalanır ve `github.com/login/device` açılır. Kodu yapıştır, onayla. Pencere kendiliğinden depo listesine geçer.
4. İzlenecek depoları tikle. Yanlarında "plan var" ya da "plan yok" yazar. Planı olmayan bir depo için iki düğme çıkar:
   - **Boş planı GitHub'da oluştur:** GitHub'ın yeni dosya sayfası, içinde boş bir `milestones.json` ile açılır; yalnızca "Commit" demen yeter.
   - **Claude'a söyleyeceğini kopyala:** Claude'a yapıştıracağın cümleyi panoya koyar (PROJE.md'den plan çıkarıp commit'lemesi için).
5. **Kaydet ve taşa gönder.** Taş birkaç saniye içinde depoları çekmeye başlar.

Token `%USERPROFILE%\.milestone-stone\auth.json` içinde Windows'un kendi şifrelemesiyle (yalnızca senin Windows hesabın açabilir) saklanır. Bağlıyken GitHub saatte 5000 istek izin verir, yani depo sayısı sınırı pratikte kalkar.

Planı henüz çekilmemiş ya da hiç olmayan bir depoda taş, deponun adını taşıyan küçük bir "Başlangıç" planı gösterir; gerçek plan gelince onun yerini alır.

### GitHub uygulaması (bir kerelik, geliştirici için)

"GitHub ile bağlan" düğmesi bir GitHub OAuth App'e ihtiyaç duyar. Bunu taşı dağıtan kişi bir kez yapar; kullanıcılar yapmaz.

1. GitHub'da **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. **Application name:** `Milestone Stone`. **Homepage URL:** depo adresi (örneğin `https://github.com/GreyTheGangalf/milestone-stone`). **Authorization callback URL:** aynı adres (cihaz akışında kullanılmaz ama alan zorunlu).
3. **Enable Device Flow** kutusunu işaretle ve **Register application**.
4. Açılan sayfadaki **Client ID**'yi kopyala. Client secret oluşturma; gerekmiyor.
5. Client ID'yi `github-auth.js` içindeki `DEFAULT_CLIENT_ID` değerine yaz. Client ID gizli değildir, depoya girebilir. Denemek için kod değiştirmeden `config.json` içine `"oauthClientId": "..."` yazabilir ya da `setx MILESTONE_STONE_CLIENT_ID "..."` kullanabilirsin.

### Elle kurulum (eski yol, hâlâ çalışır)

1. `config.example.json` dosyasını `%USERPROFILE%\.milestone-stone\config.json` olarak kopyala:

```
copy config.example.json %USERPROFILE%\.milestone-stone\config.json
```

2. `repos` listesine izlemek istediğin depoları `sahip/ad` olarak yaz. Yalnızca bu listedeki depolar taşa gelir; artık bakmadığın bir depoyu listeden çıkarman yeter. Dosya depoda başka bir yerdeyse ya da başka daldaysa depoyu nesne olarak yaz: `{ "repo": "sahip/ad", "path": "docs/milestones.json", "branch": "dev" }`. `intervalMinutes` kaç dakikada bir bakılacağı (en az 1, varsayılan 5), bütün depolar için.
3. Depolardan biri özelse (private) bir token gerekir, aşağıya bak.
4. Taşı yeniden başlat.

Her deponun planının yerel kopyası `%USERPROFILE%\.milestone-stone\repos\` klasöründe (`sahip__ad.json`) durur. Ağ yoksa taş bu kopyaları gösterir.

v0.3'ün tek depolu `config.json` biçimi (`"github": { "repo": ... }`) de çalışmaya devam eder. v0.7'ye geçerken eski `milestones.json` dosyası listedeki ilk deponun kopyası olur, böylece taşta attığın tikler kaybolmaz.

Kimliği belirtilmemiş (token'sız) istekler için GitHub saatte 60 istek sınırı koyar. 5 dakikada bir bakan taş depo başına saatte 12 istek yapar, yani token'sız en fazla 4 depo rahat sığar. Daha fazlası için bir token ekle ya da `intervalMinutes` değerini büyüt.

### Özel (private) depo, elle token ile

Kurulum penceresiyle bağlandıysan bu adım gerekmez. Yalnızca okuma izni olan bir token'ı elle vermek istersen:

1. GitHub'da **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Repository access:** "Only select repositories" seç ve izlediğin depoları işaretle.
3. **Permissions → Repository permissions → Contents:** "Read-only". Başka izin verme.
4. Bir son kullanma tarihi seç ve token'ı oluştur.
5. Token'ı `config.json` içindeki `token` alanına yapıştır (bütün depolar için geçerli; tek bir depoya ayrı token gerekiyorsa o deponun nesnesine `"token"` yaz). İstersen dosyaya yazmak yerine ortam değişkeni olarak ver (cmd'de bir kez, sonra taşı yeniden başlat):

```
setx MILESTONE_STONE_GITHUB_TOKEN "github_pat_..."
```

Token yanlışsa ya da süresi dolduysa taş son geçerli hali göstermeye devam eder ve nedenini terminale yazar (401: token yanlış ya da süresi dolmuş; 404: depo, yol ya da dal yanlış veya token o depoyu göremiyor). Token yalnızca senin bilgisayarında durur; `config.json` dosyasını bir depoya koyma.

Ağ yoksa ya da GitHub hata verirse taş son geçerli hali göstermeye devam eder. Depodaki dosya şemaya uymuyorsa uygulanmaz. Taş GitHub'a hiçbir şey yazmaz. Taşa attığın + tikleri hiçbir zaman silinmez: depodan yeni bir plan gelse de, taşı yeniden başlatsan da, başka projeye geçip dönsen de tikli maddeler tikli kalır (her deponun kendi kopyasında, milestone id'si ve madde metniyle eşleşir). Depoda tiklenen maddeler de taşa gelir. Yerelde bir tiki geri alırsan ama depoda tikliyse, depodaki tik geri gelir.

`config.json` dosyasını silersen ya da `"source"` değerini `"local"` yaparsan taş yerel dosya moduna (`milestones.json`) döner.

## Claude skill'i

`skills/milestone-stone` klasörü bir Claude skill'i. Claude ile konuşurken "M0 bitti", "M1'de Wikidata sorgusu tamam" ya da "PROJE.md'den milestone planı çıkar" dediğinde dosyayı günceller; taş kendini yeniler. GitHub modunda Claude, izlenen bir depoda bir maddeyi gerçekten bitirdiğinde o maddeyi kendisi tikler (commit'le) ve sana hangisini tiklediğini söyler; taşta geri alabilirsin. Mühürlemeyi hiçbir zaman sormadan yapmaz. `node skills\milestone-stone\scripts\stone.js repos` taşın izlediği depoları listeler. Claude izlenmeyen bir depoda plan bulursa taşa eklemeyi bir kez sorar; "evet" dersen `stone.js watch sahip/ad` ile ekler ve çalışan taş birkaç saniyede görür.

Kurmak için tepsi menüsünden **Claude skill'ini kur**'u seç. Skill `%USERPROFILE%\.claude\skills\milestone-stone` klasörüne kopyalanır (Claude Code orada bulur) ve klasör açılır. claude.ai'da kullanmak için bu klasöre sağ tıklayıp **Gönder → Sıkıştırılmış (zip) klasör** de ve zip'i **Customize → Skills** sayfasından (https://claude.ai/customize/skills) yükle. Taşı güncelledikten sonra **Claude skill'ini güncelle** yeni sürümü kopyalar.

Kaynaktan çalışıyorsan aynı kopyalama:

```
xcopy /E /I skills\milestone-stone %USERPROFILE%\.claude\skills\milestone-stone
```


Skill dosyayı `scripts/stone.js` ile doğrulayıp atomik yazar, bu yüzden Node yüklü olmalı.

## Test ve paketleme

```
npm test
```

Kurulum dosyasını üretmek için (Windows'ta):

```
npm install
npm run dist
```

Dosya `dist\Milestone-Stone-Setup-<sürüm>.exe` olarak çıkar; sürüm `package.json`'dan gelir.

## Kod imzalama politikası (Code signing policy)

Ücretsiz kod imzalama [SignPath.io](https://signpath.io) tarafından, sertifika [SignPath Foundation](https://signpath.org) tarafından sağlanır. Başvuru sürüyor; 1.0.0'a kadarki sürümler henüz imzalı değil. Kimin derlediği, gözden geçirdiği ve onayladığı ile gizlilik politikası [CODE_SIGNING.md](CODE_SIGNING.md) dosyasında.

## Lisans

MIT. Ayrıntı için [LICENSE](LICENSE).