const mulberry32 = (a) => {
  return function() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
};

function getContrast(bg) {
  const r = parseInt(bg.slice(1, 3), 16);
  const g = parseInt(bg.slice(3, 5), 16);
  const b = parseInt(bg.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.5 ? '#000000' : '#FFFFFF';
}

export function makeSigns(THREE) {
  const rng = mulberry32(0x2F6B);
  const ARABIC_FONT_STACK = "'Noto Naskh Arabic','Geeza Pro','Segoe UI',Tahoma,Arial,sans-serif";
  const ENGLISH_FONT_STACK = "Arial, Helvetica, sans-serif";

  const SHOP_DATA = [
    { ar: "مخبز الأمل", en: "Bakery" },
    { ar: "صيدلية الشفاء", en: "Pharmacy" },
    { ar: "سوبرماركت البركة", en: "Supermarket" },
    { ar: "حلويات السلطان", en: "Sweets" },
    { ar: "مطعم الشاطئ", en: "Seaside Restaurant" },
    { ar: "مكتبة النور", en: "Bookshop" },
    { ar: "ملابس الأناقة", en: "Clothing" },
    { ar: "فلافل وفول", en: "Falafel" },
    { ar: "كهربائيات الأمين", en: "Electronics" },
    { ar: "قهوة الميناء", en: "Coffee" },
    { ar: "أسماك الصيّاد", en: "Fish" },
    { ar: "خضار وفواكه", en: "Vegetables and Fruit" },
    { ar: "حلاق الحي", en: "Barber" },
    { ar: "صيانة سيارات", en: "Car Repair" }
  ];

  const BG_COLORS = [
    "#8B0000",
    "#006400",
    "#000080",
    "#FFD700",
    "#FFFFFF",
    "#FFA500",
    "#008080",
    "#8B4513"
  ];

  const signs = [];

  for (let i = 0; i < SHOP_DATA.length; i++) {
    const { ar, en } = SHOP_DATA[i];
    const bg = BG_COLORS[i % BG_COLORS.length];
    const border = getContrast(bg);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);

    ctx.fillStyle = border;
    ctx.fillRect(0, 0, 512, 6);
    ctx.fillRect(0, 122, 512, 6);
    ctx.fillRect(0, 0, 6, 128);
    ctx.fillRect(506, 0, 6, 128);

    let fontSize = 44;
    const maxWidth = 480;
    ctx.font = `bold ${fontSize}px ${ARABIC_FONT_STACK}`;
    while (fontSize > 8 && ctx.measureText(ar).width > maxWidth) {
      fontSize--;
      ctx.font = `bold ${fontSize}px ${ARABIC_FONT_STACK}`;
    }
    ctx.font = `bold ${fontSize}px ${ARABIC_FONT_STACK}`;

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const textColor = getContrast(bg);
    ctx.fillStyle = textColor;
    ctx.fillText(ar, 256, 42);

    const useIcon = rng() < 0.5;

    if (useIcon) {
      const shapes = ['circle', 'square', 'triangle', 'diamond'];
      const shape = shapes[Math.floor(rng() * shapes.length)];
      ctx.fillStyle = textColor;

      if (shape === 'circle') {
        ctx.beginPath();
        ctx.arc(256, 88, 16, 0, Math.PI * 2);
        ctx.fill();
      } else if (shape === 'square') {
        ctx.fillRect(246, 78, 20, 20);
      } else if (shape === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(256, 72);
        ctx.lineTo(246, 96);
        ctx.lineTo(266, 96);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(256, 72);
        ctx.lineTo(266, 88);
        ctx.lineTo(256, 104);
        ctx.lineTo(246, 88);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 18px ${ENGLISH_FONT_STACK}`;
      ctx.fillStyle = textColor;
      ctx.fillText(en, 256, 88);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    signs.push({ name: ar, texture, aspect: 4 });
  }

  return signs;
}
