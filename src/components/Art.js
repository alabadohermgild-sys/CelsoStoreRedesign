// Original pack illustrations, one silhouette per kind of goods. No brand artwork.
const KINDS = [
  [/beer|vinegar|soy|ketchup|sauce 550|cola|sprite|royal|green tea|water|shampoo(?!.*sachet)/i, 'bottle'],
  [/zesto|evaporated|cream 2/i, 'carton'],
  [/cup noodles/i, 'cup'],
  [/sardines|beef|tuna|tomato sauce/i, 'can'],
  [/sachet|mix|detergent/i, 'sachet'],
  [/toothpaste/i, 'tube'],
  [/soap|cheese singles|crackers 250/i, 'box'],
  [/rice/i, 'sack'],
];
const BY_CATEGORY = { beverages: 'bottle', snacks: 'pouch', canned: 'can', noodles: 'pouch', condiments: 'bottle', toiletries: 'box', dairy: 'carton', rice: 'sack' };
const HUES = ['#c2412d', '#1d6b43', '#d98e04', '#2f5fa8', '#7a3b69', '#0f766e', '#a8551f', '#4d5d1e'];

const SHAPES = {
  bottle: { body: 'M50 8h20v18l9 16v70a8 8 0 0 1-8 8H49a8 8 0 0 1-8-8V42l9-16z', cap: [49, 3, 22, 10], label: [41, 58, 38, 34] },
  can: { body: 'M28 34h64v76q0 8-32 8t-32-8z', lid: [60, 34, 32, 8], label: [28, 52, 64, 46] },
  pouch: { body: 'M30 18h60l-5 8 7 86-4 8H32l-4-8 7-86z', label: [36, 48, 48, 40] },
  sachet: { body: 'M34 22l5-5 5 5 5-5 5 5 6-5 6 5 5-5 5 5 5-5 5 5v92H34z', label: [40, 46, 40, 40] },
  box: { body: 'M24 46h72v68H24z', top: 'M24 46l10-14h72l-10 14z', side: 'M96 46l10-14v68l-10 14z', label: [32, 58, 56, 40] },
  carton: { body: 'M36 40h48v80H36z', top: 'M36 40l10-22h28l10 22z', cap: [52, 11, 16, 8], label: [36, 56, 48, 42] },
  cup: { body: 'M28 42h64l-9 76H37z', lid: [60, 42, 35, 7], label: [34, 60, 52, 34] },
  tube: { body: 'M44 16h32l6 86H38z', cap: [48, 102, 24, 16], label: [42, 40, 36, 42] },
  sack: { body: 'M38 30q-6 4-8 18l-7 60q0 12 14 12h46q14 0 14-12l-7-60q-2-14-8-18l6-14q-28 8-56 0z', label: [36, 56, 48, 42] },
};

export default function Art({ product }) {
  if (product.imageVersion) {
    return <img className="art art-photo" src={`/api/catalog?image=${product.id}&v=${product.imageVersion}`} alt="" loading="lazy" />;
  }
  const kind = KINDS.find(([re]) => re.test(product.name))?.[1] || BY_CATEGORY[product.category] || 'box';
  const s = SHAPES[kind];
  const hue = HUES[(product.id * 5) % HUES.length];
  const size = product.name.match(/[\d.]+\s?(?:kg|g|mL|L)\b/i)?.[0];
  const [lx, ly, lw, lh] = s.label;
  return (
    <svg className="art" viewBox="0 0 120 128" aria-hidden="true" focusable="false">
      <ellipse cx="60" cy="121" rx="40" ry="4" fill="#14201a" opacity=".12" />
      {s.top && <path d={s.top} fill={hue} opacity=".75" />}
      {s.side && <path d={s.side} fill={hue} opacity=".55" />}
      <path d={s.body} fill={hue} />
      {s.lid && <ellipse cx={s.lid[0]} cy={s.lid[1]} rx={s.lid[2]} ry={s.lid[3]} fill="#cfd5d1" />}
      {s.cap && <rect x={s.cap[0]} y={s.cap[1]} width={s.cap[2]} height={s.cap[3]} rx="2" fill="#14201a" opacity=".8" />}
      <rect x={lx} y={ly} width={lw} height={lh} rx="3" fill="#fffdf6" />
      <circle cx={lx + lw / 2} cy={ly + lh * 0.36} r={Math.min(lw, lh) * 0.2} fill="#f6b40e" />
      <rect x={lx + 6} y={ly + lh * 0.66} width={lw - 12} height="3" rx="1.5" fill={hue} />
      {size && <text x={lx + lw / 2} y={ly + lh - 3} textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#14201a">{size}</text>}
    </svg>
  );
}
