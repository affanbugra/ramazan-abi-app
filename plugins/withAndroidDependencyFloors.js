// Android'de bazı kütüphanelerin ESKİ sürümlere düşmesini engeller (alt sınır, sabitleme değil).
// Gradle aynı kütüphane için istenen en yüksek sürümü seçer: başka bir paket daha yenisini isterse
// o kullanılır; burada yazan sürüm sadece "en az bu" demektir.
//
// Neden: AdMob (react-native-google-mobile-ads) WorkManager 2.7.0 (2021) + Room 2.2.5 getiriyordu;
// Android 16 / 16 KB sayfa boyutlu cihazda açılışta "Failed to create an instance of
// androidx.work.impl.WorkDatabase" ile çöktü (Play ön inceleme kontrolü, 1.3.0 build 11).
//
// Yeni bir alt sınır gerekirse sadece FLOORS listesine ekle. Sürümleri yükseltmeden önce
// `npm run check:aab -- <dosya.aab>` ile paketi kontrol et.
const { withAppBuildGradle } = require('expo/config-plugins');

const FLOORS = [
  'androidx.work:work-runtime:2.11.2',
  'androidx.work:work-runtime-ktx:2.11.2',
];

const MARKER = '// withAndroidDependencyFloors';

module.exports = function withAndroidDependencyFloors(config) {
  return withAppBuildGradle(config, (c) => {
    if (c.modResults.contents.includes(MARKER)) return c;
    const kts = c.modResults.language === 'kt';
    // constraints: kütüphane pakette varsa en az bu sürüm olur; yoksa hiçbir şey eklenmez
    const lines = FLOORS.map((d) => (kts ? `        implementation("${d}")` : `        implementation "${d}"`));
    c.modResults.contents += `\n${MARKER}\ndependencies {\n    constraints {\n${lines.join('\n')}\n    }\n}\n`;
    return c;
  });
};
