// Teksty wyciągnięte z kodu, które nie wymagają tłumaczenia (identyfikatory, ścieżki, imiona, znaczniki SVG).
export const IGNORE = new Set<string>([
  '_blank',
  'samouczek:{0}', // klucz na liście `once` (Klejnoty za krok samouczka)
  // przycięcie połówek skorupki jaja (CSS clip-path)
  'polygon(0 0, 100% 0, 100% {0}, {1}, 0 {2})', 'polygon(0 {0}, {1}, 100% {2}, 100% 100%, 0 100%)',
  'POST', 'Basic {0}', 'Bearer {0}', 'application/json', 'AppSigning', 'AdMob', 'NativePurchases', 'AppSettings',
  'data/users/{0}/save', 'ev_{0}', 'pet', 'skill', 'mount', 'Qa', '2-digit', 'crit hurt', 'spark r{0}', '--dx', '--dy', '--bottom-h',
  '(prefers-reduced-motion: reduce)', '(display-mode: standalone)', 'audio/{0}', 'ceny Google Play', 'USUŃ', 'USUN',
  '938097614064-ku6cvjo4fao8fvav0u8cs0elfsstih86.apps.googleusercontent.com', 'ca-app-pub-3940256099942544/5224354917',
  'Android API {0}', 'Google: {0} {1}', '{0}&nbsp;{1}', 'chat_{0}_{1}', 'global:{0}', 'sekrety/dev.txt', 'PRIVATE KEY',
  'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 'DELETE', 'chip-pop {0}', '[okno {0}] {1}', 'translate({0}px, {1}px) scale({2})',
  'translate(calc(-50% + {0}px), calc(-50% - 52px)) scale(1.3)', 'translate(calc(-50% + {0}px), calc(-50% - 26px)) scale(1)',
  'translate(calc(-50% + {0}px), calc(-50% + {1}px)) scale(0.5)', 'wyślij to samo z "confirm":true', 'oferta {0}',
]);
