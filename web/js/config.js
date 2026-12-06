/* 产品常量：与具体用户无关的配置。个人信息（预算、另一半的色盘）都在用户状态里。 */

// 打分值与 v6 / 后端保持一致：superlike | like | meh | nope
export const VOTES = [
  { key: "nope", arrow: "ArrowLeft", dir: "l" },
  { key: "meh", arrow: "ArrowDown", dir: "d" },
  { key: "like", arrow: "ArrowRight", dir: "r" },
  { key: "superlike", arrow: "ArrowUp", dir: "u" },
];
export const REWARD = { superlike: 1, like: 0.7, meh: 0.1, dislike: -0.5, nope: -0.9 };
export const LIKED = new Set(["like", "superlike"]);

// 原因标签 → 影响哪个属性维度的权重
export const REASONS = ["collar", "fabric", "color", "fit", "price", "vibe"];

export const SLOTS = [
  { k: "outer", cats: ["overshirt", "jacket", "coat", "blazer"] },
  { k: "knit", cats: ["knit_polo", "sweater", "cardigan", "sweatshirt"] },
  { k: "tops", cats: ["tee", "shirt", "top", "blouse"] },
  { k: "bottoms", cats: ["trousers", "jeans", "shorts", "skirt"] },
  { k: "dress", cats: ["dress"] },
];
export function slotOf(cat) {
  for (const s of SLOTS) if (s.cats.includes(cat)) return s.k;
  return "other";
}

export const LINES = ["men", "women"];

// 预算按欧元算；其他币种粗略换算
export const BUDGETS = [
  { k: "b100", max: 100 },
  { k: "b200", max: 200 },
  { k: "b400", max: 400 },
  { k: "any", max: Infinity },
];
const TO_EUR = { EUR: 1, GBP: 1.17, USD: 0.92, CAD: 0.66, DKK: 0.134, SEK: 0.088, NOK: 0.085, CNY: 0.13 };
export const toEur = (n, cur) => (n == null ? null : n * (TO_EUR[cur] || 1));

// 另一半常穿色可选项
export const PARTNER_COLORS = ["black", "white", "cream", "beige", "grey", "navy", "blue", "brown", "olive", "green", "burgundy", "pink"];

// 颜色家族 → 同框关系
const FAMILY = {
  black: "dark", navy: "dark", white: "light", cream: "light", beige: "light", grey: "mid",
  brown: "warm", olive: "warm", burgundy: "warm", blue: "cool", green: "cool",
  red: "bright", pink: "bright", yellow: "bright", multi: "bright",
};
export function relation(mine, partner) {
  if (!mine || !partner || !partner.length || !FAMILY[mine]) return null;
  if (partner.includes(mine)) return "same";
  const fm = FAMILY[mine];
  const fams = partner.map((c) => FAMILY[c]);
  if (fm === "light" || fm === "mid") return fams.some((f) => f === "light" || f === "mid") ? "echo" : "neutral";
  if (fm === "dark") return fams.includes("dark") ? "echo" : "anchor";
  if (fm === "warm") return fams.some((f) => f === "dark" || f === "mid" || f === "light") ? "complement" : "clash";
  if (fm === "cool") return fams.includes("warm") ? "complement" : "echo";
  return fams.includes("bright") ? "clash" : "accent";
}

/* 风格原型：按「喜欢里格外多的属性」打分，取最高的那个作为风格卡的名字。
 * 权重是属性 → 重要度；男女装通用。 */
export const ARCHETYPES = [
  {
    id: "parisian",
    w: { "category:knit_polo": 1, "category:cardigan": 1, "category:shirt": 0.5, "category:blouse": 0.6, "category:skirt": 0.3,
      "collar:polo": 1, "collar:point": 0.6, "collar:shawl": 0.8, "color:navy": 0.8, "color:brown": 0.8, "color:cream": 0.6,
      "fabric:wool": 0.8, "pattern:stripe": 0.4 },
  },
  {
    id: "nordic",
    w: { "color:black": 1, "color:grey": 0.8, "color:white": 0.8, "collar:crew": 0.8, "collar:mock": 0.6, "pattern:solid": 0.5,
      "fit:regular": 0.4, "category:sweater": 0.6, "category:coat": 0.6 },
  },
  {
    id: "workwear",
    w: { "category:overshirt": 1, "category:jacket": 1, "category:jeans": 0.8, "fabric:denim": 1, "fabric:cotton": 0.3,
      "color:olive": 1, "color:brown": 0.6, "color:navy": 0.3, "pattern:check": 0.8, "pattern:texture": 0.4 },
  },
  {
    id: "relaxed",
    w: { "fit:relaxed": 1, "fit:oversized": 1, "category:tee": 0.8, "category:shirt": 0.5, "category:sweatshirt": 0.6,
      "category:trousers": 0.4, "category:dress": 0.4, "color:cream": 0.6, "color:beige": 0.8, "color:blue": 0.6,
      "fabric:cotton": 0.6, "fabric:linen": 0.8 },
  },
  {
    id: "quietlux",
    w: { "fabric:cashmere": 1.2, "fabric:wool": 0.6, "category:coat": 0.8, "category:blazer": 0.6, "category:knit_polo": 0.4,
      "color:cream": 0.8, "color:beige": 1, "color:navy": 0.4, "collar:turtle": 0.6, "collar:polo": 0.4 },
  },
  {
    id: "tailored",
    w: { "category:blazer": 1, "category:trousers": 0.8, "category:shirt": 0.6, "category:blouse": 0.4, "fit:slim": 0.8,
      "fit:regular": 0.5, "color:navy": 0.6, "color:black": 0.6, "color:grey": 0.6, "collar:point": 0.4 },
  },
  {
    id: "playful",
    w: { "color:red": 0.8, "color:yellow": 0.8, "color:pink": 0.8, "color:green": 0.6, "color:multi": 1, "pattern:print": 1,
      "pattern:stripe": 0.6 },
  },
];

export const DAILY = 10; // 每日推荐件数
export const SEED_COUNT = 20; // 引导滑卡张数
