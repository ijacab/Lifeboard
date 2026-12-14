import { CATALOGUE, type Owned } from "./catalogue";
import type { RoomId } from "./types";

/** A Korean word for something in the flat: Hangul, Revised Romanisation, and the English. */
export interface FlatWord {
  ko: string;
  roman: string;
  en: string;
}

const w = (ko: string, roman: string, en: string): FlatWord => ({ ko, roman, en });

/**
 * A word for every catalogue item and every room, keyed by id. Everyday names, as you'd say them
 * in a furniture shop; the English is what a quiz asks for, so it stays short.
 */
const ITEMS: Record<string, FlatWord> = {
  // rooms (the study comes with the flat)
  "room-study": w("서재", "seojae", "study"),
  "room-bedroom": w("침실", "chimsil", "bedroom"),
  "room-hearth": w("거실", "geosil", "living room"),
  "room-kitchen": w("부엌", "bueok", "kitchen"),
  "room-attic": w("테라스", "teraseu", "terrace"),
  // bedroom
  bed: w("침대", "chimdae", "bed"),
  nightstands: w("협탁", "hyeoptak", "nightstand"),
  "bedside-lamp": w("스탠드", "seutaendeu", "bedside lamp"),
  "bud-vase": w("꽃병", "kkotbyeong", "flower vase"),
  "bedroom-rug": w("러그", "reogeu", "rug"),
  fern: w("고사리", "gosari", "fern"),
  wardrobe: w("옷장", "otjang", "wardrobe"),
  "foot-bench": w("침대 벤치", "chimdae benchi", "bed bench"),
  // living room
  "floor-cushions": w("방석", "bangseok", "floor cushion"),
  "low-table": w("찻상", "chatsang", "low tea table"),
  "paper-lamp": w("한지 등", "hanji deung", "paper lamp"),
  sofa: w("소파", "sopa", "sofa"),
  "living-rug": w("카펫", "kapet", "carpet"),
  monstera: w("몬스테라", "monseutera", "monstera"),
  sideboard: w("수납장", "sunapjang", "sideboard"),
  // study
  "plain-desk": w("책상", "chaeksang", "desk"),
  "desk-chair": w("의자", "uija", "chair"),
  "reading-nook": w("독서 공간", "dokseo gongan", "reading nook"),
  "study-rug": w("매트", "maeteu", "mat"),
  bookcase: w("책장", "chaekjang", "bookcase"),
  "rubber-plant": w("고무나무", "gomunamu", "rubber plant"),
  "lounge-chair": w("안락의자", "allagija", "armchair"),
  // kitchen
  "folding-table": w("접이식 테이블", "jeobisik teibeul", "folding table"),
  pendant: w("펜던트 조명", "pendeonteu jomyeong", "pendant light"),
  runner: w("주방 매트", "jubang maeteu", "kitchen mat"),
  "snake-plant": w("산세베리아", "sanseberia", "snake plant"),
  dining: w("식탁", "siktak", "dining table"),
  "table-things": w("찻잔", "chatjan", "tea cup"),
  curtain: w("커튼", "keoteun", "curtain"),
  // terrace
  "watering-can": w("물뿌리개", "mulppurigae", "watering can"),
  "terrace-bench": w("벤치", "benchi", "bench"),
  bamboo: w("대나무", "daenamu", "bamboo"),
  "stone-lantern": w("석등", "seokdeung", "stone lantern"),
  "gravel-garden": w("자갈 정원", "jagal jeongwon", "gravel garden"),
};

/** Things the rooms always have, and the room each belongs to: it counts once that room is built. */
export const FIXED: { id: string; room: RoomId; word: FlatWord }[] = [
  { id: "pinboard", room: "study", word: w("코르크 게시판", "koreukeu gesipan", "cork board") },
  { id: "door", room: "study", word: w("문", "mun", "door") },
  { id: "fridge", room: "kitchen", word: w("냉장고", "naengjanggo", "fridge") },
  { id: "counter", room: "kitchen", word: w("싱크대", "singkeudae", "kitchen counter") },
  { id: "window", room: "kitchen", word: w("창문", "changmun", "window") },
  { id: "clock", room: "hearth", word: w("시계", "sigye", "clock") },
  { id: "stairs", room: "hearth", word: w("계단", "gyedan", "stairs") },
  { id: "thermometer", room: "attic", word: w("온도계", "ondogye", "thermometer") },
  { id: "laundry", room: "attic", word: w("빨래 건조대", "ppallae geonjodae", "drying rack") },
  { id: "aircon", room: "attic", word: w("에어컨", "eeokeon", "air conditioner") },
  // the cat lives wherever it likes: the flat always has it
  { id: "cat", room: "study", word: w("고양이", "goyangi", "cat") },
];

/** Every word, by id: catalogue items, rooms and the fixed things. */
export const FLAT_WORDS: Record<string, FlatWord> = { ...ITEMS, ...Object.fromEntries(FIXED.map((f) => [f.id, f.word])) };

export function flatWord(id: string): FlatWord | undefined {
  return FLAT_WORDS[id];
}

/** The ids in `FLAT_WORDS` that a flat with these things has: what it owns, its rooms, and what those rooms always have. */
export function ownedWordIds(owned: Owned): string[] {
  const built = (room: RoomId) => room === "study" || (owned[`room-${room}`] ?? 0) > 0;
  const ids = ["room-study"];
  for (const u of CATALOGUE) if ((owned[u.id] ?? 0) > 0 && ITEMS[u.id]) ids.push(u.id);
  for (const f of FIXED) if (built(f.room)) ids.push(f.id);
  return ids;
}
