import type { Aisle } from "./types";

/** The order you'd walk a supermarket in, and what each aisle is called on the list. */
export const AISLES: { id: Aisle; label: string }[] = [
  { id: "produce", label: "Fruit & veg" },
  { id: "bakery", label: "Bakery" },
  { id: "meat", label: "Meat & fish" },
  { id: "dairy", label: "Dairy & eggs" },
  { id: "pantry", label: "Pantry" },
  { id: "frozen", label: "Frozen" },
  { id: "drinks", label: "Drinks" },
  { id: "household", label: "Household" },
  { id: "other", label: "Other" },
];

/**
 * Words that place an item, checked against each word of its name (singular or plural). Written
 * for an Australian shop: capsicum, rocket, mince, Weet-Bix… Longer phrases are matched first, so
 * "ice cream" is frozen, not dairy, and "coconut milk" is pantry, not dairy.
 */
const WORDS: Record<Exclude<Aisle, "other">, string[]> = {
  frozen: ["ice cream", "frozen", "fish fingers", "ice", "gelato", "dumplings", "hash browns"],
  pantry: [
    "coconut milk", "peanut butter", "soy sauce", "fish sauce", "olive oil", "tomato sauce", "baking powder", "baked beans", "stock cubes",
    "rice", "pasta", "spaghetti", "noodles", "ramen", "flour", "sugar", "salt", "pepper", "oil", "vinegar", "sauce", "honey", "jam", "vegemite",
    "cereal", "oats", "muesli", "weet-bix", "weetbix", "coffee", "tea", "beans", "lentils", "chickpeas", "tuna", "tinned", "canned", "stock",
    "spice", "spices", "cumin", "paprika", "curry", "kimchi", "gochujang", "doenjang", "nuts", "almonds", "chips", "crackers", "biscuits",
    "chocolate", "snacks", "seaweed", "sesame", "mayo", "mayonnaise", "mustard", "ketchup", "passata", "yeast", "cocoa",
  ],
  produce: [
    "spring onion", "sweet potato", "bok choy", "apple", "banana", "orange", "lemon", "lime", "grapes", "berries", "strawberries", "blueberries",
    "raspberries", "mango", "avocado", "tomato", "potato", "onion", "garlic", "ginger", "carrot", "broccoli", "cauliflower", "capsicum",
    "zucchini", "eggplant", "cucumber", "lettuce", "spinach", "rocket", "kale", "cabbage", "celery", "mushroom", "corn", "pumpkin", "herbs",
    "coriander", "parsley", "basil", "mint", "chilli", "pear", "peach", "plum", "kiwi", "watermelon", "melon", "pineapple", "salad", "fruit",
    "veg", "vegetables", "beetroot", "leek", "asparagus", "radish", "shallots", "tofu",
  ],
  bakery: ["sourdough", "bread", "rolls", "bagels", "croissants", "muffins", "wraps", "tortillas", "pita", "buns", "loaf", "cake", "crumpets"],
  meat: [
    "chicken", "beef", "lamb", "pork", "mince", "steak", "sausages", "bacon", "ham", "salami", "fish", "salmon", "prawns", "tuna steak",
    "turkey", "chops", "schnitzel", "meat", "seafood", "barramundi",
  ],
  dairy: ["almond milk", "oat milk", "soy milk", "sour cream", "cream cheese", "milk", "cheese", "butter", "yoghurt", "yogurt", "cream", "eggs", "egg", "feta", "parmesan", "mozzarella", "custard"],
  drinks: ["sparkling water", "soft drink", "juice", "water", "soda", "cola", "beer", "wine", "kombucha", "lemonade", "cordial", "soju"],
  household: [
    "toilet paper", "paper towel", "dishwashing", "dish soap", "washing powder", "laundry", "detergent", "soap", "shampoo", "conditioner",
    "toothpaste", "toothbrush", "tissues", "bin bags", "garbage bags", "foil", "cling wrap", "baking paper", "sponges", "batteries",
    "light bulb", "deodorant", "razors", "cleaner", "bleach", "napkins", "cat food", "kitty litter", "litter",
  ],
};

const singular = (w: string) => (w.endsWith("ies") ? w.slice(0, -3) + "y" : w.endsWith("oes") ? w.slice(0, -2) : w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

const RULES: { phrase: string[]; aisle: Aisle }[] = (Object.keys(WORDS) as (keyof typeof WORDS)[])
  .flatMap((aisle) => WORDS[aisle].map((p) => ({ phrase: p.split(" ").map(singular), aisle })))
  // longest phrase wins; on a tie, the order above (frozen, pantry before the plain staples)
  .sort((a, b) => b.phrase.length - a.phrase.length);

/** Which aisle an item belongs in, by its words; "other" when nothing matches. */
export function aisleFor(name: string): Aisle {
  const words = name
    .toLowerCase()
    .replace(/[^a-z\- ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map(singular);
  for (const r of RULES) {
    for (let i = 0; i + r.phrase.length <= words.length; i++) {
      if (r.phrase.every((p, k) => words[i + k] === p)) return r.aisle;
    }
  }
  return "other";
}

const NUMBER_WORDS: Record<string, string> = { a: "1", an: "1", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", twelve: "12", dozen: "12", "a dozen": "12", "half a dozen": "6" };
const UNIT = "(?:kg|g|grams?|kilos?|l|litres?|liters?|ml|packs?|packets?|bottles?|cans?|tins?|bags?|boxes?|bunch(?:es)?|loa(?:f|ves)|dozen|tubs?|jars?|cartons?|blocks?)";

/**
 * Split what was typed into a name and a quantity: "2 milk", "milk x2", "eggs ×12", "500 g mince",
 * "a dozen eggs", "2 litres of milk". The quantity is kept as written (tidied), not converted.
 */
export function parseItem(text: string): { name: string; qty?: string } {
  let t = text.trim().replace(/\s+/g, " ");
  if (!t) return { name: "" };
  let m = t.match(/^(.*?)\s*[x×*]\s*(\d+(?:\.\d+)?)$/i); // "milk x2"
  if (m && m[1]) return { name: tidy(m[1]), qty: m[2] };
  m = t.match(/^(.*?)\s*\((\d+(?:\.\d+)?\s*[a-z]*)\)$/i); // "eggs (12)"
  if (m && m[1]) return { name: tidy(m[1]), qty: m[2].replace(/\s+/g, " ") };
  m = t.match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(${UNIT})?\\s+(?:of\\s+)?(.+)$`, "i")); // "2 milk", "500 g mince", "2 litres of milk"
  if (m) return { name: tidy(m[3]), qty: m[2] ? `${m[1]} ${unitWord(m[2], m[1])}` : m[1] };
  m = t.match(/^(half a dozen|a dozen|dozen|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(.+)$/i);
  if (m) {
    const n = NUMBER_WORDS[m[1].toLowerCase()];
    t = m[2];
    const u = t.match(new RegExp(`^(${UNIT})\\s+(?:of\\s+)?(.+)$`, "i"));
    if (u) return { name: tidy(u[2]), qty: `${n} ${unitWord(u[1], n)}` };
    return n === "1" ? { name: tidy(t) } : { name: tidy(t), qty: n };
  }
  return { name: tidy(t) };
}

function unitWord(u: string, n: string): string {
  const l = u.toLowerCase();
  const short: Record<string, string> = { gram: "g", grams: "g", kilo: "kg", kilos: "kg", litre: "L", litres: "L", liter: "L", liters: "L", l: "L" };
  if (short[l]) return short[l];
  if (n !== "1") return l;
  const one: Record<string, string> = { bunches: "bunch", boxes: "box", loaves: "loaf" };
  return one[l] ?? (l.endsWith("s") ? l.slice(0, -1) : l);
}

function tidy(name: string): string {
  return name.trim().replace(/^(some|more)\s+/i, "");
}

/**
 * Several items in one go, the way you'd say or type them: "milk, eggs and bread",
 * "2 milk; bananas". Each comes back parsed.
 */
export function splitItems(text: string): { name: string; qty?: string }[] {
  return text
    .split(/\s*(?:,|;|\n|\band\b|&|\+)\s*/i)
    .map((p) => parseItem(p))
    .filter((p) => p.name.length > 0);
}
