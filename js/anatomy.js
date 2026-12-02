// Company anatomy: a short, hand-written reference per company. Written once and checked by hand,
// not by the AI on every run. Revenue shares are approximate and dated, so readers know how fresh they are.
// Each part has key words, so a story can link back to the part it is about.
import { T } from './i18n.js';

const ANATOMY = {
  TSLA: {
    one: T('Makes electric cars, and is betting its future on self-driving, robots and energy storage.',
      'מייצרת מכוניות חשמליות, ומהמרת על העתיד שלה בנהיגה אוטונומית, רובוטים ואגירת אנרגיה.'),
    asOf: T('Revenue split: full year 2024, approximate', 'חלוקת ההכנסות: שנת 2024, בקירוב'),
    parts: [
      { id: 'cars', share: 79, name: T('Cars', 'רכבים'),
        what: T('Selling and leasing Model 3, Model Y, Cybertruck and more. Most of the money, and most of the profit swings.',
          'מכירה והחכרה של Model 3, Model Y, סייברטראק ועוד. רוב הכסף, ורוב התנודות ברווח.'),
        words: ['deliveries', 'delivery', 'model y', 'model 3', 'cybertruck', 'price cut', 'sales', 'demand', 'car', 'vehicle', 'ev '] },
      { id: 'energy', share: 10, name: T('Energy storage', 'אגירת אנרגיה'),
        what: T('Megapack batteries for power grids and Powerwall for homes. Small, but growing fast with better margins.',
          'סוללות Megapack לרשת החשמל ו-Powerwall לבתים. קטן, אבל צומח מהר ועם שוליים טובים יותר.'),
        words: ['megapack', 'powerwall', 'energy storage', 'battery storage', 'solar'] },
      { id: 'services', share: 11, name: T('Services & other', 'שירותים ואחר'),
        what: T('Charging (Superchargers), insurance, repairs, used cars and software like FSD subscriptions.',
          'טעינה (Supercharger), ביטוח, תיקונים, רכבים משומשים ותוכנה כמו מנוי FSD.'),
        words: ['supercharger', 'charging', 'insurance', 'subscription'] },
      { id: 'bets', share: 0, name: T('Future bets', 'הימורים לעתיד'),
        what: T('FSD, robotaxi and the Optimus robot. Almost no revenue yet, but a big part of why the stock is valued so high.',
          'FSD, רובוטקסי והרובוט Optimus. כמעט בלי הכנסות עדיין, אבל חלק גדול מהסיבה שהמניה מתומחרת כל כך גבוה.'),
        words: ['fsd', 'self-driving', 'robotaxi', 'autonomy', 'autonomous', 'optimus', 'humanoid', 'robot', 'cybercab'] },
    ],
    metrics: [
      [T('Deliveries', 'מסירות'), T('Cars handed to customers each quarter. Out a few days after the quarter ends.', 'כמה רכבים נמסרו ללקוחות ברבעון. מתפרסם כמה ימים אחרי סוף הרבעון.')],
      [T('Auto gross margin', 'שולי רווח גולמי ברכב'), T('How much Tesla keeps from each car after making it. Price cuts push it down.', 'כמה טסלה מרוויחה מכל רכב אחרי עלות הייצור. הורדות מחיר מורידות אותו.')],
      [T('Energy deployed', 'אגירה שהותקנה'), T('Storage installed in the quarter (GWh). Shows if the energy business keeps growing.', 'כמה אגירה הותקנה ברבעון (GWh). מראה אם עסקי האנרגיה ממשיכים לצמוח.')],
      [T('FSD and robotaxi progress', 'התקדמות FSD ורובוטקסי'), T('New cities, safety data and approvals. This is what the future story rests on.', 'ערים חדשות, נתוני בטיחות ואישורים. על זה נשען הסיפור העתידי.')],
      [T('Free cash flow', 'תזרים מזומנים חופשי'), T('Cash left after spending on factories and AI. Tells you if growth pays for itself.', 'המזומן שנשאר אחרי השקעה במפעלים וב-AI. מראה אם הצמיחה מממנת את עצמה.')],
    ],
    events: [
      [T('Quarterly deliveries', 'מסירות רבעוניות'), T('Usually the first days of Jan, Apr, Jul and Oct.', 'בדרך כלל בימים הראשונים של ינואר, אפריל, יולי ואוקטובר.')],
      [T('Earnings', 'דוחות'), T('Usually 3 to 4 weeks after each quarter ends.', 'בדרך כלל 3 עד 4 שבועות אחרי סוף כל רבעון.')],
      [T('Annual shareholder meeting', 'אסיפת בעלי המניות השנתית'), T('Votes, plus product and AI updates from management.', 'הצבעות, ועדכונים על מוצרים ו-AI מההנהלה.')],
    ],
  },
  NVDA: {
    one: T('Designs the chips (GPUs) and systems that most AI is trained and run on. It does not make the chips itself; TSMC does.',
      'מתכננת את השבבים (GPU) והמערכות שעליהם מאמנים ומריצים את רוב ה-AI. היא לא מייצרת אותם בעצמה, TSMC מייצרת.'),
    asOf: T('Revenue split: fiscal 2025 (year to Jan 2025), approximate', 'חלוקת ההכנסות: שנת כספים 2025 (עד ינואר 2025), בקירוב'),
    parts: [
      { id: 'datacenter', share: 88, name: T('Data center', 'דאטה סנטר'),
        what: T('AI chips and full server systems sold to cloud giants (Microsoft, Amazon, Google, Meta), AI labs and governments. Almost all the growth.',
          'שבבי AI ומערכות שרתים מלאות שנמכרים לענקיות הענן (מיקרוסופט, אמזון, גוגל, מטא), למעבדות AI ולממשלות. כמעט כל הצמיחה.'),
        words: ['data center', 'datacenter', 'blackwell', 'rubin', 'hopper', 'gpu', 'hyperscaler', 'capex', 'ai chip', 'orders', 'export', 'china', 'h20'] },
      { id: 'gaming', share: 9, name: T('Gaming', 'גיימינג'),
        what: T('GeForce graphics cards for PCs and chips for consoles. Where Nvidia started.',
          'כרטיסי מסך GeForce למחשבים ושבבים לקונסולות. מכאן Nvidia התחילה.'),
        words: ['gaming', 'geforce', 'rtx', 'console', 'nintendo'] },
      { id: 'pro', share: 1, name: T('Pro visualization', 'ויזואליזציה מקצועית'),
        what: T('Workstation chips for designers, engineers and studios.', 'שבבים לתחנות עבודה של מעצבים, מהנדסים ואולפנים.'),
        words: ['workstation', 'omniverse', 'professional visualization'] },
      { id: 'auto', share: 1, name: T('Automotive & robotics', 'רכב ורובוטיקה'),
        what: T('Chips and software for self-driving cars and robots. Small today, a long-term bet.', 'שבבים ותוכנה לרכבים אוטונומיים ולרובוטים. קטן היום, הימור לטווח ארוך.'),
        words: ['automotive', 'self-driving', 'drive thor', 'robotics', 'robot', 'humanoid'] },
    ],
    metrics: [
      [T('Data center revenue', 'הכנסות דאטה סנטר'), T('The number the market watches most each quarter.', 'המספר שהשוק הכי מסתכל עליו בכל רבעון.')],
      [T('Next-quarter guidance', 'תחזית לרבעון הבא'), T('What Nvidia expects next. The stock often moves on this more than on the results.', 'מה Nvidia צופה לרבעון הבא. המניה זזה על זה לעיתים יותר מאשר על התוצאות.')],
      [T('Gross margin', 'שולי רווח גולמי'), T('Around 70% or more means pricing power is holding.', 'סביב 70% ומעלה אומר שכוח התמחור מחזיק.')],
      [T('Big customers’ AI spending', 'הוצאות AI של הלקוחות הגדולים'), T('Capex plans of Microsoft, Amazon, Google and Meta. Their budgets are Nvidia’s sales.', 'תוכניות ההשקעה של מיקרוסופט, אמזון, גוגל ומטא. התקציבים שלהם הם המכירות של Nvidia.')],
      [T('China and export rules', 'סין ומגבלות יצוא'), T('US limits on selling AI chips to China can add or remove billions.', 'מגבלות ארה״ב על מכירת שבבי AI לסין יכולות להוסיף או להוריד מיליארדים.')],
    ],
    events: [
      [T('Earnings', 'דוחות'), T('Usually late Feb, May, Aug and Nov.', 'בדרך כלל בסוף פברואר, מאי, אוגוסט ונובמבר.')],
      [T('GTC conference', 'כנס GTC'), T('Usually in March. New chips and roadmap.', 'בדרך כלל במרץ. שבבים חדשים ומפת דרכים.')],
      [T('Big Tech earnings', 'דוחות הענקיות'), T('When Microsoft, Amazon, Google and Meta report, their AI spending plans move Nvidia too.', 'כשמיקרוסופט, אמזון, גוגל ומטא מדווחות, תוכניות ה-AI שלהן מזיזות גם את Nvidia.')],
    ],
  },
};

export const anatomyFor = (ticker) => ANATOMY[ticker] || null;

// Which part of the company a story is about (first match), or null
export function storyPart(ticker, text) {
  const a = ANATOMY[ticker];
  if (!a) return null;
  const s = ` ${String(text || '').toLowerCase()} `;
  return a.parts.find(p => p.words.some(w => s.includes(w))) || null;
}
