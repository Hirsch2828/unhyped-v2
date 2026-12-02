// "Follow the part you care about": a few angles per company. Stories that mention a chosen
// angle rank higher in the feed, the brief and "Since you last checked". Plain keyword match,
// no AI cost. Any ticker without its own list gets the general angles.
import { T } from './i18n.js';

const A = (id, en, he, words) => ({ id, en, he, words });
const GENERAL = [
  A('earnings', 'Earnings', 'דוחות', ['earnings', 'revenue', 'guidance', 'quarter', 'profit', 'margin', 'eps']),
  A('regulation', 'Regulation & legal', 'רגולציה ומשפט', ['regulator', 'sec ', 'ftc', 'doj', 'lawsuit', 'antitrust', 'probe', 'investigation', 'court', 'fine']),
  A('products', 'Products', 'מוצרים', ['launch', 'unveil', 'new product', 'release', 'rollout']),
  A('deals', 'Deals', 'עסקאות', ['acquisition', 'acquire', 'merger', 'deal', 'partnership', 'stake', 'buyback']),
];
const BY_TICKER = {
  TSLA: [
    A('fsd', 'FSD & robotaxi', 'FSD ורובוטקסי', ['fsd', 'full self-driving', 'self-driving', 'robotaxi', 'autonomy', 'autonomous', 'cybercab']),
    A('optimus', 'Optimus', 'אופטימוס', ['optimus', 'humanoid', 'robot']),
    A('deliveries', 'Deliveries & demand', 'מסירות וביקוש', ['deliveries', 'delivery', 'sales', 'demand', 'registrations', 'price cut', 'model y', 'model 3']),
    A('energy', 'Energy', 'אנרגיה', ['megapack', 'powerwall', 'energy storage', 'battery']),
    A('musk', 'Musk', 'מאסק', ['musk', 'pay package', 'spacex', 'xai']),
  ],
  NVDA: [
    A('demand', 'Chip demand', 'ביקוש לשבבים', ['demand', 'data center', 'datacenter', 'blackwell', 'rubin', 'gpu', 'orders', 'hyperscaler', 'capex']),
    A('export', 'Export rules & China', 'מגבלות יצוא וסין', ['export', 'china', 'chinese', 'h20', 'license', 'tariff', 'commerce department']),
    A('supply', 'Supply chain', 'שרשרת אספקה', ['tsmc', 'supply', 'packaging', 'cowos', 'hbm', 'shortage']),
    A('rivals', 'Competition', 'מתחרים', ['amd', 'intel', 'custom chip', 'asic', 'tpu', 'broadcom', 'competition']),
  ],
  AAPL: [
    A('iphone', 'iPhone', 'אייפון', ['iphone', 'smartphone']),
    A('ai', 'Apple AI', 'AI של אפל', ['apple intelligence', 'siri', ' ai ', 'gemini', 'openai']),
    A('services', 'Services & App Store', 'שירותים ו-App Store', ['services', 'app store', 'subscription', 'apple tv', 'icloud']),
    A('china', 'China & tariffs', 'סין ומכסים', ['china', 'chinese', 'tariff', 'india', 'foxconn']),
  ],
  MSFT: [
    A('azure', 'Azure & cloud', 'Azure וענן', ['azure', 'cloud', 'data center', 'datacenter', 'capex']),
    A('ai', 'Copilot & OpenAI', 'Copilot ו-OpenAI', ['copilot', 'openai', ' ai ']),
  ],
  GOOGL: [
    A('search', 'Search & ads', 'חיפוש ופרסום', ['search', 'ads', 'advertising', 'youtube']),
    A('ai', 'Gemini & AI', 'Gemini ו-AI', ['gemini', 'deepmind', ' ai ', 'tpu']),
    A('cloud', 'Google Cloud', 'Google Cloud', ['cloud', 'data center', 'datacenter']),
    A('antitrust', 'Antitrust', 'הגבלים עסקיים', ['antitrust', 'doj', 'monopoly', 'court', 'ruling']),
  ],
  AMZN: [
    A('aws', 'AWS', 'AWS', ['aws', 'cloud', 'data center', 'datacenter', 'trainium']),
    A('retail', 'Retail & Prime', 'קמעונאות ו-Prime', ['retail', 'prime', 'e-commerce', 'ecommerce', 'holiday', 'shopping']),
  ],
  META: [
    A('ads', 'Ads', 'פרסום', ['ads', 'advertising', 'ad revenue']),
    A('ai', 'Meta AI & capex', 'AI והשקעות', ['llama', 'meta ai', 'superintelligence', 'capex', 'data center', 'datacenter']),
    A('reality', 'Glasses & VR', 'משקפיים ו-VR', ['glasses', 'ray-ban', 'quest', 'reality labs', 'metaverse', 'vr']),
  ],
};

export const anglesFor = (ticker) => BY_TICKER[ticker] || GENERAL;
export const angleName = (a) => T(a.en, a.he);

// The first chosen angle this story is about, or null
export function storyAngle(story, ticker, chosen) {
  if (!chosen || !chosen.length) return null;
  const text = ` ${story.headline && story.headline.en || ''} ${story.bottom_line || ''} `.toLowerCase();
  for (const a of anglesFor(ticker)) if (chosen.includes(a.id) && a.words.some(w => text.includes(w))) return a;
  return null;
}

// Ranking: a story on your angle counts as 3 points more important (bars still show the real score)
export const rankScore = (s) => (s.importance || 0) + (s._angle ? 3 : 0);
