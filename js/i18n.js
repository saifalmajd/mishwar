// Arabic first, English one tap away
const STR = {
  ar: {
    title: 'مشوار', tag: 'جولة في شوارع غزة كما رُسمت على الخريطة. «مشوار»: رحلة بلا سبب.',
    roam: 'تجوّل حر', roamSub: 'بلا هدف. اعثر على أماكن غزة المشهورة.',
    taxi: 'وردية تاكسي', taxiSub: 'أقِلّ الركاب وأوصلهم.',
    keys: 'W A S D أو الأسهم للقيادة · مسافة: فرامل اليد · F قيادة آلية · J تاكسي · M خريطة · C كاميرا · T الوقت · E/Q رفع/خفض الترس · V أوتوماتيك · X الجودة · H منبّه · Esc قائمة',
    credit: 'الشوارع والمباني © مساهمو OpenStreetMap. ارتفاعات المباني وواجهاتها مخمَّنة حيث تسكت الخريطة.',
    cruise: 'قيادة آلية · F', job: 'مشوار تاكسي · J', time: 'الوقت', camera: 'الكاميرا', music: 'موسيقى', musicOff: 'موسيقى متوقفة', sound: 'الصوت', muted: 'صامت', lang: 'EN',
    placeOf: (n, m) => `مكان ${n} من ${m}`, pickUp: 'أقِلّ الراكب', dropAt: (n) => `أوصل إلى ${n}`,
    allFound: 'وجدت كل الأماكن. تجوّل كما تشاء.', passenger: 'راكب على متن السيارة', fareLate: 'الأجرة، متأخرًا قليلًا', fareTip: 'الأجرة والبقشيش',
    please: (n) => `«${n}، من فضلك.»`, inTime: (s) => `أوصلنا خلال ${s} ثانية لتنال بقشيشًا.`, earned: (m) => `المجموع حتى الآن: ${m}`,
    done: 'اكتملت الجولة', doneText: (t) => `${t} على الطريق. اضغط Esc للقائمة أو تابع القيادة.`,
    gfx: 'الرسوميات', gfxHigh: 'عالية: ظلال وتظليل محيطي.', gfxLow: 'خفيفة: أسرع، بلا تظليل محيطي.',
    kmh: 'كم/س', rev: 'رجوع', loading: 'نبني الشوارع…', mapHint: 'اضغط M للإغلاق، أو اضغط على مكان للانتقال إليه', go: 'انطلق', brake: 'فرامل',
    fare: 'أجرة', gear: 'ترس',
  },
  en: {
    title: 'mishwar', tag: 'a drive through Gaza, as the streets were drawn on the map. mishwar: a trip with no real reason.',
    roam: 'Free roam', roamSub: 'No goal. Find the famous places of Gaza.',
    taxi: 'Taxi shift', taxiSub: 'Pick people up, get them there.',
    keys: 'WASD or arrows drive · space handbrake · F cruise · J taxi · M map · C camera · T time of day · E/Q shift up/down · V auto gearbox · X graphics · H horn · Esc menu',
    credit: 'Streets and buildings © OpenStreetMap contributors. Heights and facades are invented where the map is silent.',
    cruise: 'cruise · F', job: 'taxi job · J', time: 'time', camera: 'camera', music: 'music', musicOff: 'music off', sound: 'sound', muted: 'muted', lang: 'عربي',
    placeOf: (n, m) => `place ${n} of ${m}`, pickUp: 'pick up', dropAt: (n) => `drop at ${n}`,
    allFound: 'all places found. just drive.', passenger: 'passenger aboard', fareLate: 'fare, a bit late', fareTip: 'fare and tip',
    please: (n) => `“${n}, please.”`, inTime: (s) => `Get there in ${s}s for a tip.`, earned: (m) => `Earned so far: ${m}`,
    done: 'drive complete', doneText: (t) => `${t} on the road. Press Esc for the menu, or keep driving.`,
    gfx: 'Graphics', gfxHigh: 'High: ambient occlusion on.', gfxLow: 'Light: faster, no ambient occlusion.',
    kmh: 'km/h', rev: 'reverse', loading: 'building the streets…', mapHint: 'Press M to close, or click a place to jump there', go: 'go', brake: 'brake',
    fare: 'fare', gear: 'gear',
  },
};

Object.assign(STR.ar, {
  // chrome
  cityName: 'غزة', pause: 'إيقاف مؤقت', resume: 'متابعة', restart: 'إعادة الجولة', toMenu: 'القائمة الرئيسية', settings: 'الإعدادات', howto: 'كيف ألعب', close: 'إغلاق', back: 'رجوع', next: 'التالي', skip: 'تخطَّ', done: 'اكتملت الجولة', finish: 'هيا نقود', startNow: 'ابدأ',
  mapBtn: 'الخريطة', horn: 'منبّه', mapShort: 'خريطة', unit_m: 'م',
  paused: 'متوقفة مؤقتًا', pausedSub: '',
  // menu
  modeRoam: 'تجوّل حر', modeRoamSub: 'قُد بلا هدف واكتشف المدينة بهدوء.',
  modeTaxi: 'وردية تاكسي', modeTaxiSub: 'أقِلّ الركاب إلى وجهاتهم واكسب الأجرة والبقشيش.',
  modeScenic: 'رحلات سياحية', modeScenicSub: 'ثلاث رحلات مرسومة: البحر، البلدة القديمة، الليل.',
  modePlaces: 'أماكن مشهورة', modePlacesSub: 'معالم غزة المشهورة. انتقل إلى أي منها.',
  scenicPick: 'اختر رحلة', placesPick: 'اختر مكانًا', placesProgress: (a, b) => `وجدتَ ${a} من ${b}`, foundMark: 'تمّ', goThere: 'اذهب إلى هناك',
  tagline: 'جولة في شوارع غزة', menuHint: 'اختر طريقة اللعب',
  // gearbox labels
  manual: 'يدوي', auto: 'أوتوماتيك',
  // settings
  setTitle: 'الإعدادات', setReset: 'استعادة الإعدادات الافتراضية', setSaved: 'تُحفَظ التغييرات تلقائيًا على هذا الجهاز.',
  tabGeneral: 'عام', tabGfx: 'الرسوميات', tabSound: 'الصوت', tabControls: 'التحكم', tabHud: 'الشاشة', tabWorld: 'العالم', tabAbout: 'حول',
  lblLang: 'اللغة', lblUnits: 'وحدة السرعة', unitKmh: 'كم/س', unitMph: 'ميل/س',
  lblTutorial: 'الدرس التعليمي', descTutorial: 'أعد جولة التعلّم: التوجيه والترس والكاميرا والخريطة.', btnTutorial: 'ابدأ الدرس',
  lblWelcome: 'بطاقة الترحيب', btnWelcome: 'عرض',
  lblGfx: 'جودة الرسوميات', descGfx: 'الأعلى أجمل لكن أثقل. الجوال يبدأ بمنخفضة.', gfx0: 'منخفضة', gfx1: 'متوسطة', gfx2: 'عالية', gfx3: 'فائقة',
  lblShadows: 'الظلال', descShadows: 'ظلال الشمس على الشوارع والسيارات.', lblAO: 'التظليل المحيطي', descAO: 'يُعتّم الزوايا والتقاءات الجدران. أثقل على الجهاز.',
  lblMaster: 'الصوت العام', lblEngine: 'المحرك', lblFx: 'المؤثرات والأجواء', lblMusic: 'الموسيقى', descMusic: 'تُشغَّل بزر الموسيقى أو N.',
  lblGearbox: 'ناقل الحركة الافتراضي', descGearbox: 'يدوي: E للرفع وQ للخفض. أوتوماتيك: تتبدل الأتراس وحدها. V يبدّل أثناء القيادة.',
  lblSteer: 'حساسية التوجيه', descSteer: 'أعلى: المقود أسرع استجابة.', lblShake: 'اهتزاز الكاميرا', descShake: 'اهتزاز خفيف عند السرعات العالية.',
  lblKeys: 'إظهار مفاتيح التحكم', descKeys: 'شريط صغير بالمفاتيح أسفل الشاشة. يختفي بعد 20 ثانية من القيادة.', moreBtn: 'المزيد', infoHint: 'اضغط I للمزيد', infoHintT: 'المس للمزيد',
  lblMinimap: 'الخريطة المصغّرة', lblSpeedo: 'شكل العدّاد', speedoDial: 'قرص', speedoDigital: 'رقمي',
  lblTraffic: 'كثافة السيارات', lblPeds: 'كثافة المشاة', descPedsReload: 'تسري عند البدء من جديد.', lblTime: 'وقت اليوم', time0: 'نهار', time1: 'غروب', time2: 'ليل', descTime: 'الوقت عند بدء التجوّل والتاكسي.',
  lblCredits: 'مصادر البيانات', creditsFull: 'الشوارع والمباني والحدائق والمياه © مساهمو OpenStreetMap، ومرخّصة برخصة ODbL. ارتفاعات المباني وواجهاتها مخمَّنة حيث تسكت الخريطة.',
  creditsLink: 'حقوق OpenStreetMap', lblAbout: 'عن اللعبة', aboutText: 'مشوار: لعبة قيادة هادئة في شوارع غزة. بلا حسابات ولا تتبّع؛ كل شيء يُحفظ على جهازك.',
  on: 'يعمل', off: 'متوقف', on2: 'مفعّل', off2: 'معطّل',
  // welcome
  welTitle: 'غزة، مدينة على البحر', welSub: 'مدينة على البحر، عمرها آلاف السنين.',
  fact1T: 'من أقدم مدن العالم', fact1: 'سكنها الناس أكثر من ثلاثة آلاف عام على ساحل المتوسط، ومرّت بها قوافل الطريق بين مصر والشام.',
  fact2T: 'قلب البلدة القديمة', fact2: 'يقف المسجد العمري الكبير بين أسواق وأزقّة ضيّقة تحمل حكايات المدينة.',
  fact3T: 'بحرٌ في آخر الشارع', fact3: 'من ميناء الصيادين يبدأ الصباح: قوارب صغيرة وسمك طازج ورائحة ملح تصل إلى أول الأزقة.',
  welStart: 'ابدأ الجولة التعليمية', welSkip: 'تخطَّ وادخل القائمة',
  // tutorial
  tutStep: (a, b) => `${a} من ${b}`, tutDone: 'أحسنت', tutSkip: 'تخطَّ الدرس', tutBack: 'السابق', tutNext: 'التالي', tutFinish: 'أنهِ الدرس',
  tut1T: 'التوجيه', tut1: 'اضغط A وD أو سهمي اليمين واليسار لتدوير المقود.', tut1T_: 'المس سهمي اليمين واليسار أسفل الشاشة لتدوير المقود.',
  tut2T: 'التسارع والفرامل', tut2: 'W للتسارع وS للفرامل والرجوع، والمسافة لفرامل اليد. بلغ 25 كم/س ثم اضغط S.', tut2T_: 'اضغط «انطلق» للتسارع و«فرامل» للإيقاف. بلغ 25 كم/س ثم فرمل.',
  tut3T: 'ناقل الحركة والعدّاد', tut3: 'السيارة يدوية: E يرفع الترس وQ يخفضه. أضواء الدوران حول العدّاد تحمرّ عند الحدّ الأعلى، وقتها ارفع الترس. V للأوتوماتيك.', tut3T_: 'اضغط سهم الأعلى لرفع الترس وسهم الأسفل لخفضه. تحمرّ أضواء الدوران حول العدّاد عند الحدّ الأعلى، وقتها ارفع الترس.',
  tut4T: 'الكاميرا والمنبّه', tut4: 'C يغيّر زاوية الكاميرا، وH للمنبّه. جرّب الاثنين.', tut4T_: 'اضغط زر الكاميرا بالأعلى وزر المنبّه بالأسفل. جرّب الاثنين.',
  tut5T: 'المشاوير والرحلات', tut5: 'J يبدأ مشوار تاكسي، وF قيادة آلية. من القائمة اختر رحلة سياحية أو ابحث عن الأماكن المشهورة.', tut5T_: 'زرّا التاكسي والقيادة الآلية بالأعلى. من القائمة اختر رحلة سياحية أو ابحث عن الأماكن المشهورة.',
  tut6T: 'الخريطة', tut6: 'M تفتح الخريطة الكبيرة، واضغط على أي مكان للانتقال إليه.', tut6T_: 'المس الخريطة المصغّرة لفتح الخريطة الكبيرة، ثم المس أي مكان للانتقال إليه.',
  tutReady: 'أنت جاهز',
  // hints
  hintRedline: 'الدوران عالٍ. ارفع الترس بـ E.', hintRedlineT: 'الدوران عالٍ. اضغط سهم الأعلى لرفع الترس.',
  hintLug: 'المحرك يختنق. اخفض الترس بـ Q.', hintLugT: 'المحرك يختنق. اضغط سهم الأسفل لخفض الترس.',
  hintStuck: 'عالق؟ اضغط R لإعادة السيارة إلى الطريق.', hintStuckT: 'عالق؟ افتح القائمة ثم «إعادة الجولة».',
  hintMap: 'اضغط M لفتح الخريطة والانتقال إلى أي مكان.', hintMapT: 'المس الخريطة المصغّرة لفتحها.',
  // pedestrians / strikes
  strikes: 'المخالفات', warnPeds: 'انتبه للمشاة', warnPeds2: 'مخالفة أخرى', warnPedsSub: (a, b) => `المخالفة ${a} من ${b}. خفّف السرعة وابتعد عن الأرصفة.`, warnLast: (a, b) => `المخالفة ${a} من ${b}. مخالفة واحدة أخرى وتُخرَج من اللعبة.`,
  removedTitle: 'تم إخراجك من اللعبة', removedMsg: 'الحفاظ على أرواح الناس أولاً.', removedSub: (n) => `صدمتَ المشاة ${n} مرات. في الشارع، لكل إنسان أهلٌ ينتظرونه.`,
  removedMenu: 'العودة إلى القائمة', removedAgain: 'جولة جديدة',
  gearboxTitle: 'ناقل الحركة',
  dir0: 'شمال', dir1: 'شمال شرق', dir2: 'شرق', dir3: 'جنوب شرق', dir4: 'جنوب', dir5: 'جنوب غرب', dir6: 'غرب', dir7: 'شمال غرب',
});

Object.assign(STR.en, {
  cityName: 'Gaza', pause: 'Pause', resume: 'Resume', restart: 'Restart drive', toMenu: 'Main menu', settings: 'Settings', howto: 'How to play', close: 'Close', back: 'Back', next: 'Next', skip: 'Skip', done: 'drive complete', finish: "Let's drive", startNow: 'Start',
  mapBtn: 'Map', horn: 'Horn', mapShort: 'map', unit_m: 'm',
  paused: 'Paused', pausedSub: '',
  modeRoam: 'Free roam', modeRoamSub: 'Drive with no goal and discover the city.',
  modeTaxi: 'Taxi shift', modeTaxiSub: 'Pick passengers up, get them there, earn fares and tips.',
  modeScenic: 'Scenic drives', modeScenicSub: 'Three planned routes: the sea, the old city, the night.',
  modePlaces: 'Famous places', modePlacesSub: 'The famous landmarks of Gaza. Jump to any of them.',
  scenicPick: 'Choose a drive', placesPick: 'Choose a place', placesProgress: (a, b) => `${a} of ${b} found`, foundMark: 'found', goThere: 'Drive there',
  tagline: 'a drive through Gaza', menuHint: 'Choose how to play',
  manual: 'manual', auto: 'automatic',
  setTitle: 'Settings', setReset: 'Restore defaults', setSaved: 'Changes are saved automatically on this device.',
  tabGeneral: 'General', tabGfx: 'Graphics', tabSound: 'Sound', tabControls: 'Controls', tabHud: 'Display', tabWorld: 'World', tabAbout: 'About',
  lblLang: 'Language', lblUnits: 'Speed unit', unitKmh: 'km/h', unitMph: 'mph',
  lblTutorial: 'Tutorial', descTutorial: 'Replay the lesson: steering, gears, camera and map.', btnTutorial: 'Start lesson',
  lblWelcome: 'Welcome card', btnWelcome: 'Show',
  lblGfx: 'Graphics quality', descGfx: 'Higher looks better but costs more. Phones start on low.', gfx0: 'Low', gfx1: 'Medium', gfx2: 'High', gfx3: 'Ultra',
  lblShadows: 'Shadows', descShadows: 'Sun shadows on streets and cars.', lblAO: 'Ambient occlusion', descAO: 'Darkens corners and wall joints. Heavier on the GPU.',
  lblMaster: 'Master volume', lblEngine: 'Engine', lblFx: 'Effects and ambience', lblMusic: 'Music', descMusic: 'Switched on with the music button or N.',
  lblGearbox: 'Default gearbox', descGearbox: 'Manual: E up, Q down. Automatic: gears change by themselves. V switches while driving.',
  lblSteer: 'Steering sensitivity', descSteer: 'Higher: the wheel reacts faster.', lblShake: 'Camera shake', descShake: 'A light rumble at high speed.',
  lblKeys: 'Show control keys', descKeys: 'A small key legend at the bottom of the screen. It hides after 20 seconds of driving.', moreBtn: 'More', infoHint: 'Press I for more', infoHintT: 'Tap for more',
  lblMinimap: 'Minimap', lblSpeedo: 'Speedometer style', speedoDial: 'Dial', speedoDigital: 'Digital',
  lblTraffic: 'Traffic density', lblPeds: 'Pedestrian density', descPedsReload: 'Takes effect on the next start.', lblTime: 'Time of day', time0: 'Day', time1: 'Sunset', time2: 'Night', descTime: 'Used when free roam and taxi begin.',
  lblCredits: 'Data credits', creditsFull: 'Streets, buildings, parks and water © OpenStreetMap contributors, licensed under the ODbL. Building heights and facades are invented where the map is silent.',
  creditsLink: 'OpenStreetMap copyright', lblAbout: 'About', aboutText: 'mishwar is a calm driving game on the streets of Gaza. No accounts, no tracking; everything is saved on your device.',
  on: 'on', off: 'off', on2: 'On', off2: 'Off',
  welTitle: 'Gaza, a city on the sea', welSub: 'A city on the sea, thousands of years old.',
  fact1T: 'One of the oldest cities', fact1: 'People have lived here for more than three thousand years on the Mediterranean coast, on the caravan road between Egypt and the Levant.',
  fact2T: 'The heart of the old city', fact2: 'The Great Omari Mosque stands among narrow markets and lanes that carry the stories of the city.',
  fact3T: 'A sea at the end of the street', fact3: 'Mornings begin at the fishing port: small boats, fresh fish, and a smell of salt that reaches the first alleys.',
  welStart: 'Start the tutorial', welSkip: 'Skip to the menu',
  tutStep: (a, b) => `${a} of ${b}`, tutDone: 'Nice', tutSkip: 'Skip tutorial', tutBack: 'Back', tutNext: 'Next', tutFinish: 'Finish',
  tut1T: 'Steering', tut1: 'Press A and D or the arrow keys to turn the wheel.', tut1T_: 'Touch the left and right arrows at the bottom of the screen to steer.',
  tut2T: 'Throttle and brake', tut2: 'W accelerates, S brakes and reverses, space is the handbrake. Reach 25 km/h, then press S.', tut2T_: 'Hold "go" to accelerate and "brake" to stop. Reach 25 km/h, then brake.',
  tut3T: 'Gearbox and dial', tut3: 'The car is manual: E shifts up, Q shifts down. The rev lights around the dial turn red near the limit; shift up then. V switches to automatic.', tut3T_: 'Touch the up arrow to shift up and the down arrow to shift down. The rev lights around the dial turn red near the limit; shift up then.',
  tut4T: 'Camera and horn', tut4: 'C changes the camera angle, H is the horn. Try both.', tut4T_: 'Touch the camera button at the top and the horn button at the bottom. Try both.',
  tut5T: 'Jobs and drives', tut5: 'J starts a taxi job, F is cruise control. From the menu pick a scenic drive, or hunt for the famous places.', tut5T_: 'The taxi and cruise buttons are at the top. From the menu pick a scenic drive, or hunt for the famous places.',
  tut6T: 'The map', tut6: 'M opens the big map. Click anywhere on it to jump there.', tut6T_: 'Touch the minimap to open the big map, then touch anywhere to jump there.',
  tutReady: "You're ready",
  hintRedline: 'Revs are high. Shift up with E.', hintRedlineT: 'Revs are high. Tap the up arrow to shift up.',
  hintLug: 'The engine is lugging. Shift down with Q.', hintLugT: 'The engine is lugging. Tap the down arrow to shift down.',
  hintStuck: 'Stuck? Press R to put the car back on the road.', hintStuckT: 'Stuck? Open the menu and choose "Restart drive".',
  hintMap: 'Press M to open the map and jump anywhere.', hintMapT: 'Touch the minimap to open it.',
  strikes: 'Violations', warnPeds: 'Watch for pedestrians', warnPeds2: 'Another violation', warnPedsSub: (a, b) => `Violation ${a} of ${b}. Slow down and keep away from the pavements.`, warnLast: (a, b) => `Violation ${a} of ${b}. One more and you are removed from the game.`,
  removedTitle: 'You have been removed from the game', removedMsg: "Protecting people's lives comes first.", removedSub: (n) => `You struck pedestrians ${n} times. On the street, everyone has a family waiting for them.`,
  removedMenu: 'Back to the menu', removedAgain: 'New drive',
  gearboxTitle: 'Gearbox',
  dir0: 'N', dir1: 'NE', dir2: 'E', dir3: 'SE', dir4: 'S', dir5: 'SW', dir6: 'W', dir7: 'NW',
});

export let lang = (() => { try { return localStorage.getItem('mishwar.lang') || 'ar'; } catch { return 'ar'; } })();
export const t = (k, ...a) => { const v = STR[lang][k] ?? STR.en[k] ?? k; return typeof v === 'function' ? v(...a) : v; };
export const has = (k) => k in STR[lang] || k in STR.en;
export const pick = (o) => (lang === 'ar' && o.ar ? { ...o, ...o.ar } : o);
// western digits in both languages: one number format across the dial, the HUD and the menus
export const digits = (s) => String(s);
export function setLang(l) {
  lang = l;
  try { localStorage.setItem('mishwar.lang', l); } catch {}
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-ttl]')) { el.title = t(el.dataset.ttl); el.setAttribute('aria-label', el.title); }
}
