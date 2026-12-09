import type { KoreanProgress } from "./types";
import { dayKey, fromDayKey } from "./dates";

export type PartOfSpeech = "noun" | "verb" | "adjective" | "adverb" | "expression";

export interface KoreanWord {
  /** The word itself, which is also its id. */
  ko: string;
  /** Revised Romanisation, as it's pronounced. */
  rom: string;
  en: string;
  pos: PartOfSpeech;
  ex: { ko: string; en: string };
}

const POS: Record<string, PartOfSpeech> = { n: "noun", v: "verb", a: "adjective", adv: "adverb", x: "expression" };

/**
 * Everyday words for a lower-intermediate learner (around TOPIK I–II): home, food, getting
 * around, work and study, weather, feelings, and the set phrases you hear every day. Each comes
 * with a short polite-style (-아요/어요) sentence that uses it.
 */
// prettier-ignore
const ROWS: [string, string, string, string, string, string][] = [
  ["약속", "yaksok", "appointment, plans; promise", "n", "오늘 저녁에 친구랑 약속이 있어요.", "I have plans with a friend this evening."],
  ["계획", "gyehoek", "plan", "n", "주말 계획이 있어요?", "Do you have plans for the weekend?"],
  ["경험", "gyeongheom", "experience", "n", "외국에서 일한 경험이 있어요.", "I have experience working abroad."],
  ["기억", "gieok", "memory", "n", "그날은 아직도 기억이 나요.", "I still remember that day."],
  ["생각", "saenggak", "thought, idea", "n", "좋은 생각이 났어요!", "I've had a good idea!"],
  ["이유", "iyu", "reason", "n", "늦은 이유가 뭐예요?", "Why were you late?"],
  ["문제", "munje", "problem; question", "n", "이 문제는 너무 어려워요.", "This problem is too hard."],
  ["방법", "bangbeop", "way, method", "n", "더 쉬운 방법이 있어요.", "There's an easier way."],
  ["결정", "gyeoljeong", "decision", "n", "결정을 내리기가 어려워요.", "It's hard to make a decision."],
  ["준비", "junbi", "preparation", "n", "여행 준비는 다 했어요?", "Are you all ready for the trip?"],
  ["연락", "yeollak", "contact, getting in touch", "n", "도착하면 연락 주세요.", "Get in touch when you arrive."],
  ["소식", "sosik", "news (from someone)", "n", "좋은 소식이 있어요!", "I've got good news!"],
  ["이야기", "iyagi", "story, talk", "n", "재미있는 이야기를 들었어요.", "I heard an interesting story."],
  ["대화", "daehwa", "conversation", "n", "한국어로 대화하고 싶어요.", "I want to have conversations in Korean."],
  ["질문", "jilmun", "question", "n", "질문이 있으면 물어보세요.", "If you have a question, go ahead and ask."],
  ["대답", "daedap", "answer, reply", "n", "아직 대답을 못 들었어요.", "I haven't heard back yet."],
  ["부탁", "butak", "favour, request", "n", "부탁 하나 해도 돼요?", "Can I ask you a favour?"],
  ["도움", "doum", "help", "n", "도움이 필요하면 말해요.", "Tell me if you need help."],
  ["걱정", "geokjeong", "worry", "n", "걱정하지 마세요. 잘될 거예요.", "Don't worry. It'll be fine."],
  ["실수", "silsu", "mistake", "n", "실수해도 괜찮아요.", "It's okay to make mistakes."],
  ["습관", "seupgwan", "habit", "n", "아침에 운동하는 습관이 있어요.", "I'm in the habit of exercising in the morning."],
  ["취미", "chwimi", "hobby", "n", "제 취미는 요리예요.", "My hobby is cooking."],
  ["관심", "gwansim", "interest", "n", "요즘 사진에 관심이 생겼어요.", "I've got into photography lately."],
  ["목표", "mokpyo", "goal", "n", "올해 목표는 한국어 시험에 합격하는 거예요.", "This year's goal is to pass the Korean exam."],
  ["꿈", "kkum", "dream", "n", "어젯밤에 이상한 꿈을 꿨어요.", "I had a strange dream last night."],
  ["성격", "seonggyeok", "personality", "n", "제 동생은 성격이 밝아요.", "My younger sibling has a cheerful personality."],
  ["기분", "gibun", "mood, feeling", "n", "오늘 기분이 어때요?", "How are you feeling today?"],
  ["마음", "maeum", "heart, mind", "n", "마음이 따뜻한 사람이에요.", "They're a warm-hearted person."],
  ["사랑", "sarang", "love", "n", "사랑에 빠졌어요.", "I've fallen in love."],
  ["우정", "ujeong", "friendship", "n", "우리 우정은 변하지 않을 거예요.", "Our friendship won't change."],
  ["이웃", "iut", "neighbour", "n", "옆집 이웃이 정말 친절해요.", "The neighbour next door is really kind."],
  ["동료", "dongnyo", "colleague", "n", "회사 동료들과 점심을 먹었어요.", "I had lunch with colleagues from work."],
  ["손님", "sonnim", "guest, customer", "n", "오늘 저녁에 손님이 와요.", "We have guests coming this evening."],
  ["주인", "juin", "owner, host", "n", "이 가게 주인은 정말 친절해요.", "The owner of this shop is really friendly."],
  ["부모님", "bumonim", "parents", "n", "주말마다 부모님께 전화해요.", "I call my parents every weekend."],
  ["남편", "nampyeon", "husband", "n", "남편은 요리를 잘해요.", "My husband is a good cook."],
  ["아내", "anae", "wife", "n", "아내와 같이 산책했어요.", "I went for a walk with my wife."],
  ["아이", "ai", "child", "n", "아이들이 공원에서 놀고 있어요.", "The children are playing in the park."],
  ["어른", "eoreun", "adult, elder", "n", "어른한테는 존댓말을 써요.", "You use polite speech with elders."],
  ["동네", "dongne", "neighbourhood", "n", "우리 동네에는 맛있는 빵집이 있어요.", "There's a great bakery in my neighbourhood."],
  ["집안일", "jibannil", "housework", "n", "주말에 집안일을 했어요.", "I did the housework at the weekend."],
  ["청소", "cheongso", "cleaning", "n", "방 청소를 해야 해요.", "I need to clean my room."],
  ["빨래", "ppallae", "laundry", "n", "빨래가 다 말랐어요.", "The washing's all dry."],
  ["설거지", "seolgeoji", "washing up", "n", "설거지는 제가 할게요.", "I'll do the washing up."],
  ["쓰레기", "sseuregi", "rubbish", "n", "쓰레기를 버리고 올게요.", "I'll just take the rubbish out."],
  ["냉장고", "naengjanggo", "fridge", "n", "냉장고에 우유가 없어요.", "There's no milk in the fridge."],
  ["부엌", "bueok", "kitchen", "n", "부엌에서 좋은 냄새가 나요.", "Something smells good in the kitchen."],
  ["거실", "geosil", "living room", "n", "거실에서 영화를 봤어요.", "We watched a film in the living room."],
  ["침대", "chimdae", "bed", "n", "침대가 너무 편해요.", "The bed is so comfortable."],
  ["창문", "changmun", "window", "n", "창문 좀 열어 주세요.", "Please open the window."],
  ["열쇠", "yeolsoe", "key", "n", "열쇠를 어디에 뒀는지 모르겠어요.", "I don't know where I put the key."],
  ["이사", "isa", "moving house", "n", "다음 달에 이사를 가요.", "I'm moving house next month."],
  ["월세", "wolse", "monthly rent", "n", "이 동네는 월세가 비싸요.", "Rent is expensive in this neighbourhood."],
  ["이불", "ibul", "duvet, quilt", "n", "추워서 이불을 덮었어요.", "It was cold, so I pulled the quilt over me."],
  ["거울", "geoul", "mirror", "n", "거울을 보면서 연습했어요.", "I practised in front of the mirror."],
  ["서랍", "seorap", "drawer", "n", "서랍 안에 가위가 있어요.", "There are scissors in the drawer."],
  ["우산", "usan", "umbrella", "n", "비가 올 것 같으니까 우산을 챙기세요.", "It looks like rain, so take an umbrella."],
  ["지갑", "jigap", "wallet", "n", "지갑을 집에 두고 왔어요.", "I left my wallet at home."],
  ["휴대폰", "hyudaepon", "mobile phone", "n", "휴대폰 배터리가 다 됐어요.", "My phone battery's dead."],
  ["충전기", "chungjeongi", "charger", "n", "충전기 좀 빌려 줄 수 있어요?", "Could you lend me a charger?"],
  ["영수증", "yeongsujeung", "receipt", "n", "영수증 드릴까요?", "Would you like the receipt?"],
  ["계산", "gyesan", "the bill; calculation", "n", "계산은 제가 할게요.", "I'll get the bill."],
  ["가격", "gagyeok", "price", "n", "가격이 생각보다 싸요.", "It's cheaper than I thought."],
  ["할인", "harin", "discount", "n", "오늘은 모든 옷이 30% 할인이에요.", "Everything's 30% off today."],
  ["시장", "sijang", "market", "n", "시장에서 과일을 샀어요.", "I bought fruit at the market."],
  ["편의점", "pyeonuijeom", "convenience store", "n", "편의점에서 우유를 샀어요.", "I bought milk at the convenience store."],
  ["은행", "eunhaeng", "bank", "n", "은행은 4시에 문을 닫아요.", "The bank closes at four."],
  ["우체국", "ucheguk", "post office", "n", "우체국에서 소포를 보냈어요.", "I sent a parcel from the post office."],
  ["병원", "byeongwon", "hospital, clinic", "n", "감기 때문에 병원에 갔어요.", "I went to the doctor with a cold."],
  ["약국", "yakguk", "pharmacy", "n", "약국에서 감기약을 샀어요.", "I bought cold medicine at the pharmacy."],
  ["미용실", "miyongsil", "hair salon", "n", "미용실에서 머리를 잘랐어요.", "I got my hair cut at the salon."],
  ["도서관", "doseogwan", "library", "n", "도서관에서 책을 빌렸어요.", "I borrowed a book from the library."],
  ["박물관", "bangmulgwan", "museum", "n", "주말에 박물관에 갔어요.", "I went to a museum at the weekend."],
  ["공연", "gongyeon", "performance, show", "n", "공연이 8시에 시작해요.", "The show starts at eight."],
  ["경기", "gyeonggi", "match, game", "n", "어제 축구 경기를 봤어요?", "Did you watch the football yesterday?"],
  ["지하철", "jihacheol", "subway", "n", "지하철로 출근해요.", "I take the subway to work."],
  ["정류장", "jeongnyujang", "bus stop", "n", "버스 정류장이 어디에 있어요?", "Where's the bus stop?"],
  ["교통", "gyotong", "traffic, transport", "n", "출퇴근 시간에는 교통이 복잡해요.", "Traffic is heavy at rush hour."],
  ["길", "gil", "road, way", "n", "길을 잃어버렸어요.", "I've lost my way."],
  ["신호등", "sinhodeung", "traffic light", "n", "신호등이 초록색으로 바뀌었어요.", "The light turned green."],
  ["다음", "daeum", "next", "n", "다음 역에서 내려요.", "I get off at the next station."],
  ["비행기", "bihaenggi", "plane", "n", "비행기가 한 시간 늦게 출발했어요.", "The plane left an hour late."],
  ["공항", "gonghang", "airport", "n", "공항까지 얼마나 걸려요?", "How long does it take to get to the airport?"],
  ["여권", "yeogwon", "passport", "n", "여권을 잃어버리면 큰일이에요.", "Losing your passport would be a disaster."],
  ["여행", "yeohaeng", "travel, trip", "n", "여름에 제주도로 여행을 갈 거예요.", "I'm going on a trip to Jeju Island this summer."],
  ["숙소", "sukso", "accommodation", "n", "숙소는 바다 근처에 있어요.", "Our accommodation is near the sea."],
  ["예약", "yeyak", "booking, reservation", "n", "식당을 7시로 예약했어요.", "I booked the restaurant for seven."],
  ["관광", "gwangwang", "sightseeing", "n", "서울에서 하루 종일 관광했어요.", "I spent all day sightseeing in Seoul."],
  ["경치", "gyeongchi", "scenery, view", "n", "산 위에서 보는 경치가 정말 아름다워요.", "The view from the top of the mountain is beautiful."],
  ["사진", "sajin", "photo", "n", "사진 좀 찍어 주시겠어요?", "Would you take a photo for us?"],
  ["기념품", "ginyeompum", "souvenir", "n", "친구에게 줄 기념품을 샀어요.", "I bought a souvenir for a friend."],
  ["짐", "jim", "luggage", "n", "짐이 너무 무거워요.", "The luggage is too heavy."],
  ["출발", "chulbal", "departure", "n", "출발 시간이 언제예요?", "What time do we leave?"],
  ["도착", "dochak", "arrival", "n", "도착 시간을 알려 주세요.", "Let me know your arrival time."],
  ["기회", "gihoe", "chance, opportunity", "n", "한국에 갈 기회가 생겼어요.", "I've got a chance to go to Korea."],
  ["음식", "eumsik", "food", "n", "한국 음식 중에서 뭘 제일 좋아해요?", "What's your favourite Korean food?"],
  ["반찬", "banchan", "side dishes", "n", "반찬을 더 주실 수 있어요?", "Could we have more side dishes?"],
  ["국물", "gungmul", "soup, broth", "n", "국물이 진하고 맛있어요.", "The broth is rich and tasty."],
  ["간식", "gansik", "snack", "n", "오후에 간식으로 과일을 먹어요.", "I have fruit as an afternoon snack."],
  ["재료", "jaeryo", "ingredient", "n", "김치찌개 재료를 사러 갔어요.", "I went to buy ingredients for kimchi stew."],
  ["맛", "mat", "taste, flavour", "n", "이거 무슨 맛이에요?", "What flavour is this?"],
  ["냄새", "naemsae", "smell", "n", "빵 굽는 냄새가 좋아요.", "Baking bread smells lovely."],
  ["배달", "baedal", "delivery", "n", "오늘은 치킨을 배달시켜 먹을까요?", "Shall we order fried chicken in tonight?"],
  ["외식", "oesik", "eating out", "n", "이번 주말에 외식할래요?", "Shall we eat out this weekend?"],
  ["요리", "yori", "cooking; dish", "n", "요리하는 걸 좋아해요.", "I like cooking."],
  ["그릇", "geureut", "bowl, dish", "n", "그릇을 식탁에 놓아 주세요.", "Please put the bowls on the table."],
  ["숟가락", "sutgarak", "spoon", "n", "숟가락 하나 더 주세요.", "One more spoon, please."],
  ["젓가락", "jeotgarak", "chopsticks", "n", "젓가락질이 아직 어려워요.", "Using chopsticks is still hard for me."],
  ["쌀", "ssal", "rice (uncooked)", "n", "쌀이 거의 다 떨어졌어요.", "We're nearly out of rice."],
  ["고기", "gogi", "meat", "n", "고기를 너무 많이 먹었어요.", "I ate too much meat."],
  ["생선", "saengseon", "fish (to eat)", "n", "저녁에 생선을 구워 먹었어요.", "We grilled fish for dinner."],
  ["채소", "chaeso", "vegetables", "n", "채소를 많이 먹으려고 해요.", "I'm trying to eat lots of vegetables."],
  ["과일", "gwail", "fruit", "n", "여름 과일 중에 수박을 제일 좋아해요.", "Of the summer fruits, I like watermelon best."],
  ["달걀", "dalgyal", "egg", "n", "아침에 달걀 두 개를 먹었어요.", "I had two eggs for breakfast."],
  ["두부", "dubu", "tofu", "n", "된장찌개에 두부를 넣었어요.", "I put tofu in the soybean paste stew."],
  ["라면", "ramyeon", "instant noodles", "n", "늦게 집에 와서 라면을 끓였어요.", "I got home late and made instant noodles."],
  ["떡", "tteok", "rice cake", "n", "설날에는 떡국을 먹어요.", "We eat rice cake soup at Lunar New Year."],
  ["김치", "gimchi", "kimchi", "n", "할머니가 김치를 담가 주셨어요.", "Grandma made kimchi for us."],
  ["양념", "yangnyeom", "seasoning, marinade", "n", "양념이 좀 매워요.", "The seasoning is a bit spicy."],
  ["소금", "sogeum", "salt", "n", "소금을 조금만 넣으세요.", "Add just a little salt."],
  ["설탕", "seoltang", "sugar", "n", "커피에 설탕을 넣어요?", "Do you take sugar in your coffee?"],
  ["차", "cha", "tea; car", "n", "따뜻한 차 한 잔 마실래요?", "Would you like a cup of hot tea?"],
  ["음료수", "eumnyosu", "drink", "n", "음료수는 뭐로 하시겠어요?", "What would you like to drink?"],
  ["맥주", "maekju", "beer", "n", "퇴근 후에 맥주 한잔 어때요?", "How about a beer after work?"],
  ["회의", "hoeui", "meeting", "n", "오후 세 시에 회의가 있어요.", "There's a meeting at three this afternoon."],
  ["출근", "chulgeun", "going to work", "n", "보통 9시까지 출근해요.", "I usually get to work by nine."],
  ["퇴근", "toegeun", "leaving work", "n", "오늘은 일찍 퇴근했어요.", "I left work early today."],
  ["회사", "hoesa", "company, office", "n", "회사가 집에서 가까워요.", "My office is close to home."],
  ["직장", "jikjang", "workplace, job", "n", "새 직장에 적응하고 있어요.", "I'm settling into my new job."],
  ["월급", "wolgeup", "monthly pay", "n", "월급날이 기다려져요.", "I'm looking forward to payday."],
  ["휴가", "hyuga", "holiday, leave", "n", "다음 주에 휴가를 내요.", "I'm taking leave next week."],
  ["일정", "iljeong", "schedule", "n", "이번 주 일정이 너무 바빠요.", "This week's schedule is really busy."],
  ["마감", "magam", "deadline", "n", "마감이 내일이라서 바빠요.", "I'm busy because the deadline is tomorrow."],
  ["서류", "seoryu", "documents, paperwork", "n", "서류를 이메일로 보내 드릴게요.", "I'll email you the documents."],
  ["발표", "balpyo", "presentation", "n", "내일 회의에서 발표를 해요.", "I'm presenting at tomorrow's meeting."],
  ["숙제", "sukje", "homework", "n", "숙제를 다 끝냈어요.", "I've finished all my homework."],
  ["시험", "siheom", "exam", "n", "다음 달에 한국어 시험을 봐요.", "I'm sitting a Korean exam next month."],
  ["수업", "sueop", "class, lesson", "n", "수업이 몇 시에 끝나요?", "What time does class finish?"],
  ["단어", "daneo", "word", "n", "매일 새 단어를 다섯 개씩 외워요.", "I memorise five new words every day."],
  ["문장", "munjang", "sentence", "n", "이 문장을 소리 내서 읽어 보세요.", "Try reading this sentence aloud."],
  ["발음", "bareum", "pronunciation", "n", "발음이 정말 좋아졌어요.", "Your pronunciation has really improved."],
  ["뜻", "tteut", "meaning", "n", "이 단어는 무슨 뜻이에요?", "What does this word mean?"],
  ["연습", "yeonseup", "practice", "n", "매일 조금씩 연습하면 늘어요.", "If you practise a little every day, you'll improve."],
  ["실력", "sillyeok", "skill, ability", "n", "한국어 실력이 많이 늘었어요.", "Your Korean has improved a lot."],
  ["졸업", "joreop", "graduation", "n", "내년 2월에 졸업해요.", "I graduate next February."],
  ["경우", "gyeongu", "case, situation (if)", "n", "비가 오는 경우에는 집에 있을 거예요.", "If it rains, I'll stay home."],
  ["사실", "sasil", "fact; actually", "n", "사실은 저도 잘 몰라요.", "Actually, I don't really know either."],
  ["전공", "jeongong", "major (at university)", "n", "전공이 뭐예요?", "What's your major?"],
  ["경제", "gyeongje", "economy", "n", "요즘 경제가 어려워요.", "The economy is tough these days."],
  ["뉴스", "nyuseu", "news", "n", "아침마다 뉴스를 들어요.", "I listen to the news every morning."],
  ["건강", "geongang", "health", "n", "건강이 제일 중요해요.", "Health is the most important thing."],
  ["감기", "gamgi", "a cold", "n", "감기에 걸려서 목이 아파요.", "I've caught a cold and my throat hurts."],
  ["열", "yeol", "fever", "n", "열이 나서 학교에 못 갔어요.", "I had a fever so I couldn't go to school."],
  ["약", "yak", "medicine", "n", "식사 후에 약을 드세요.", "Take the medicine after meals."],
  ["머리", "meori", "head; hair", "n", "머리가 아파요.", "I have a headache."],
  ["목", "mok", "neck; throat", "n", "목이 말라요. 물 좀 주세요.", "I'm thirsty. Some water, please."],
  ["허리", "heori", "lower back, waist", "n", "오래 앉아 있어서 허리가 아파요.", "My back hurts from sitting too long."],
  ["다리", "dari", "leg; bridge", "n", "많이 걸어서 다리가 아파요.", "My legs hurt from walking so much."],
  ["손", "son", "hand", "n", "밥 먹기 전에 손을 씻으세요.", "Wash your hands before eating."],
  ["눈", "nun", "eye; snow", "n", "눈이 피곤해요.", "My eyes are tired."],
  ["운동", "undong", "exercise", "n", "일주일에 세 번 운동해요.", "I exercise three times a week."],
  ["산책", "sanchaek", "walk, stroll", "n", "저녁 먹고 산책할까요?", "Shall we go for a walk after dinner?"],
  ["잠", "jam", "sleep", "n", "어젯밤에 잠을 못 잤어요.", "I couldn't sleep last night."],
  ["스트레스", "seuteureseu", "stress", "n", "운동하면 스트레스가 풀려요.", "Exercise relieves stress."],
  ["요즘", "yojeum", "these days", "n", "요즘 어떻게 지내요?", "How have you been lately?"],
  ["평일", "pyeongil", "weekday", "n", "평일에는 바빠서 주말에 만나요.", "I'm busy on weekdays, so let's meet at the weekend."],
  ["주말", "jumal", "weekend", "n", "주말에 뭐 했어요?", "What did you do at the weekend?"],
  ["새벽", "saebyeok", "early morning, dawn", "n", "새벽 다섯 시에 일어났어요.", "I got up at five in the morning."],
  ["오전", "ojeon", "morning, a.m.", "n", "오전에는 집에 있을 거예요.", "I'll be home in the morning."],
  ["오후", "ohu", "afternoon, p.m.", "n", "오후 두 시에 만나요.", "Let's meet at two in the afternoon."],
  ["저녁", "jeonyeok", "evening; dinner", "n", "저녁 먹었어요?", "Have you had dinner?"],
  ["밤", "bam", "night", "n", "밤에 커피를 마시면 잠이 안 와요.", "If I drink coffee at night, I can't sleep."],
  ["작년", "jangnyeon", "last year", "n", "작년에 한국에 처음 갔어요.", "I went to Korea for the first time last year."],
  ["내년", "naenyeon", "next year", "n", "내년에는 꼭 일본에 가고 싶어요.", "I really want to go to Japan next year."],
  ["생일", "saengil", "birthday", "n", "생일 축하해요!", "Happy birthday!"],
  ["느낌", "neukkim", "feeling, impression", "n", "느낌이 좋아요.", "I've got a good feeling about it."],
  ["명절", "myeongjeol", "traditional holiday", "n", "명절에는 가족들이 다 모여요.", "The whole family gets together on the holidays."],
  ["설날", "seollal", "Lunar New Year", "n", "설날에 할머니 댁에 가요.", "We go to Grandma's at Lunar New Year."],
  ["추석", "chuseok", "Chuseok, the harvest festival", "n", "추석에 송편을 만들었어요.", "We made songpyeon at Chuseok."],
  ["시간", "sigan", "time; hour", "n", "시간이 너무 빨리 가요.", "Time goes by so fast."],
  ["동안", "dongan", "during, for (a while)", "n", "방학 동안 한국어를 공부했어요.", "I studied Korean over the holidays."],
  ["마지막", "majimak", "last", "n", "오늘이 이번 달 마지막 날이에요.", "Today is the last day of the month."],
  ["처음", "cheoeum", "the first time, the beginning", "n", "김치를 처음 먹어 봤어요.", "I tried kimchi for the first time."],
  ["날씨", "nalssi", "weather", "n", "오늘 날씨가 정말 좋네요.", "The weather's really nice today."],
  ["기온", "gion", "temperature (air)", "n", "오늘 기온이 30도까지 올라가요.", "It's going up to 30 degrees today."],
  ["습도", "seupdo", "humidity", "n", "습도가 높아서 더 덥게 느껴져요.", "It feels hotter because it's humid."],
  ["바람", "baram", "wind", "n", "바람이 많이 불어요.", "It's very windy."],
  ["구름", "gureum", "cloud", "n", "하늘에 구름 한 점 없어요.", "There's not a cloud in the sky."],
  ["하늘", "haneul", "sky", "n", "오늘은 하늘이 정말 파래요.", "The sky is really blue today."],
  ["소나기", "sonagi", "rain shower", "n", "갑자기 소나기가 내렸어요.", "There was a sudden shower."],
  ["정도", "jeongdo", "about, around; degree", "n", "30분 정도 걸려요.", "It takes about 30 minutes."],
  ["상황", "sanghwang", "situation", "n", "지금 상황이 좀 복잡해요.", "The situation is a bit complicated right now."],
  ["햇빛", "haetbit", "sunlight", "n", "햇빛이 너무 강해서 모자를 썼어요.", "The sun was so strong I wore a hat."],
  ["계절", "gyejeol", "season", "n", "어느 계절을 제일 좋아해요?", "Which season do you like best?"],
  ["봄", "bom", "spring", "n", "봄에는 벚꽃이 피어요.", "Cherry blossoms bloom in spring."],
  ["여름", "yeoreum", "summer", "n", "여름에는 바다에 자주 가요.", "I often go to the beach in summer."],
  ["가을", "gaeul", "autumn", "n", "가을 하늘은 높고 맑아요.", "The autumn sky is high and clear."],
  ["겨울", "gyeoul", "winter", "n", "겨울에는 따뜻한 국물이 생각나요.", "In winter I crave hot soup."],
  ["바다", "bada", "sea", "n", "바다를 보면 마음이 편해져요.", "Looking at the sea puts my mind at ease."],
  ["산", "san", "mountain", "n", "주말마다 산에 올라가요.", "I go up the mountain every weekend."],
  ["강", "gang", "river", "n", "강을 따라 자전거를 탔어요.", "We rode bikes along the river."],
  ["꽃", "kkot", "flower", "n", "꽃이 활짝 피었어요.", "The flowers are in full bloom."],
  ["나무", "namu", "tree", "n", "집 앞에 큰 나무가 있어요.", "There's a big tree in front of the house."],
  ["별", "byeol", "star", "n", "시골에서는 별이 잘 보여요.", "You can see the stars well in the countryside."],
  ["달", "dal", "moon; month", "n", "오늘 밤 달이 정말 밝아요.", "The moon's really bright tonight."],
  ["환경", "hwangyeong", "environment", "n", "환경을 위해서 장바구니를 써요.", "I use a shopping bag for the environment's sake."],
  ["고양이", "goyangi", "cat", "n", "고양이가 소파에서 자고 있어요.", "The cat is asleep on the sofa."],
  ["강아지", "gangaji", "puppy, dog", "n", "강아지랑 공원에서 놀았어요.", "I played in the park with the puppy."],
  ["눈치", "nunchi", "tact, reading the room", "n", "그 사람은 눈치가 빨라요.", "They're quick to read the room."],
  ["정", "jeong", "affection, attachment", "n", "이 동네에 정이 들었어요.", "I've grown attached to this neighbourhood."],
  ["기다리다", "gidarida", "to wait", "v", "잠깐만 기다려 주세요.", "Please wait a moment."],
  ["찾다", "chatda", "to look for, find", "v", "열쇠를 찾고 있어요.", "I'm looking for my keys."],
  ["잊어버리다", "ijeobeorida", "to forget", "v", "비밀번호를 잊어버렸어요.", "I've forgotten my password."],
  ["잃어버리다", "ireobeorida", "to lose", "v", "지하철에서 우산을 잃어버렸어요.", "I lost my umbrella on the subway."],
  ["빌리다", "billida", "to borrow", "v", "펜 좀 빌려도 돼요?", "Can I borrow a pen?"],
  ["빌려주다", "billyeojuda", "to lend", "v", "친구한테 책을 빌려줬어요.", "I lent a book to a friend."],
  ["고르다", "goreuda", "to choose", "v", "선물을 고르는 게 어려워요.", "Choosing a present is hard."],
  ["바꾸다", "bakkuda", "to change, exchange", "v", "사이즈를 바꾸고 싶어요.", "I'd like to change the size."],
  ["바뀌다", "bakkwida", "to change, be changed", "v", "계획이 갑자기 바뀌었어요.", "The plans changed suddenly."],
  ["고치다", "gochida", "to fix", "v", "자전거를 고쳤어요.", "I fixed the bike."],
  ["고장 나다", "gojang nada", "to break down", "v", "세탁기가 고장 났어요.", "The washing machine has broken down."],
  ["끝나다", "kkeunnada", "to end, finish", "v", "영화가 몇 시에 끝나요?", "What time does the film finish?"],
  ["시작하다", "sijakada", "to start", "v", "다음 주부터 요가를 시작해요.", "I'm starting yoga next week."],
  ["계속하다", "gyesokada", "to keep going, continue", "v", "포기하지 말고 계속하세요.", "Don't give up — keep going."],
  ["그만두다", "geumanduda", "to quit", "v", "회사를 그만두고 여행을 떠났어요.", "I quit my job and went travelling."],
  ["포기하다", "pogihada", "to give up", "v", "어려워도 포기하지 마세요.", "Don't give up, even if it's hard."],
  ["노력하다", "noryeokada", "to make an effort", "v", "매일 노력하고 있어요.", "I'm making an effort every day."],
  ["도와주다", "dowajuda", "to help", "v", "이사하는 걸 도와줘서 고마워요.", "Thanks for helping me move."],
  ["부탁하다", "butakada", "to ask a favour", "v", "친구에게 고양이를 부탁했어요.", "I asked a friend to look after the cat."],
  ["약속하다", "yaksokada", "to promise", "v", "다시는 늦지 않겠다고 약속했어요.", "I promised never to be late again."],
  ["초대하다", "chodaehada", "to invite", "v", "친구들을 집들이에 초대했어요.", "I invited friends to my housewarming."],
  ["만나다", "mannada", "to meet", "v", "몇 시에 만날까요?", "What time shall we meet?"],
  ["헤어지다", "heeojida", "to part; break up", "v", "역 앞에서 친구와 헤어졌어요.", "I said goodbye to my friend outside the station."],
  ["결혼하다", "gyeolhonhada", "to get married", "v", "언니가 다음 달에 결혼해요.", "My older sister is getting married next month."],
  ["이해하다", "ihaehada", "to understand", "v", "무슨 말인지 이해했어요.", "I understood what you meant."],
  ["설명하다", "seolmyeonghada", "to explain", "v", "다시 한번 설명해 주시겠어요?", "Could you explain it once more?"],
  ["물어보다", "mureoboda", "to ask", "v", "길을 물어봤어요.", "I asked for directions."],
  ["알려 주다", "allyeo juda", "to let someone know", "v", "결과가 나오면 알려 주세요.", "Let me know when the results are out."],
  ["전하다", "jeonhada", "to pass on", "v", "부모님께 안부 전해 주세요.", "Please give my regards to your parents."],
  ["보내다", "bonaeda", "to send; to spend (time)", "v", "주말을 가족과 함께 보냈어요.", "I spent the weekend with family."],
  ["받다", "batda", "to receive", "v", "생일 선물을 많이 받았어요.", "I got lots of birthday presents."],
  ["갈아타다", "garatada", "to change (trains, buses)", "v", "다음 역에서 2호선으로 갈아타세요.", "Change to Line 2 at the next station."],
  ["내리다", "naerida", "to get off; to fall (rain, snow)", "v", "다음 정류장에서 내려요.", "I'm getting off at the next stop."],
  ["타다", "tada", "to ride, take (transport)", "v", "버스를 타고 출근해요.", "I take the bus to work."],
  ["걷다", "geotda", "to walk", "v", "날씨가 좋아서 걸어서 왔어요.", "The weather was nice, so I walked here."],
  ["뛰다", "ttwida", "to run", "v", "늦어서 역까지 뛰었어요.", "I was late, so I ran to the station."],
  ["건너다", "geonneoda", "to cross", "v", "길을 건널 때 조심하세요.", "Be careful when crossing the road."],
  ["도착하다", "dochakada", "to arrive", "v", "기차가 제시간에 도착했어요.", "The train arrived on time."],
  ["떠나다", "tteonada", "to leave, depart", "v", "내일 아침에 서울을 떠나요.", "I leave Seoul tomorrow morning."],
  ["돌아오다", "doraoda", "to come back", "v", "언제 돌아와요?", "When are you coming back?"],
  ["들르다", "deulleuda", "to drop by", "v", "집에 가는 길에 편의점에 들렀어요.", "I dropped into a convenience store on the way home."],
  ["지내다", "jinaeda", "to get on, be (doing)", "v", "그동안 잘 지냈어요?", "Have you been well?"],
  ["쉬다", "swida", "to rest", "v", "오늘은 집에서 푹 쉬고 싶어요.", "I want a good rest at home today."],
  ["일어나다", "ireonada", "to get up", "v", "보통 일곱 시에 일어나요.", "I usually get up at seven."],
  ["씻다", "ssitda", "to wash", "v", "집에 오자마자 손을 씻어요.", "I wash my hands as soon as I get home."],
  ["입다", "ipda", "to wear (clothes)", "v", "오늘은 따뜻하게 입으세요.", "Dress warmly today."],
  ["벗다", "beotda", "to take off (clothes, shoes)", "v", "집 안에서는 신발을 벗어요.", "We take our shoes off inside."],
  ["신다", "sinda", "to wear (shoes, socks)", "v", "새 운동화를 신었어요.", "I wore my new trainers."],
  ["쓰다", "sseuda", "to write; to use", "v", "일기를 한국어로 써요.", "I write my diary in Korean."],
  ["끓이다", "kkeurida", "to boil", "v", "물을 끓여서 차를 마셨어요.", "I boiled some water and had tea."],
  ["굽다", "gupda", "to bake, grill", "v", "주말에 빵을 구웠어요.", "I baked bread at the weekend."],
  ["볶다", "bokda", "to stir-fry", "v", "김치랑 밥을 볶았어요.", "I stir-fried rice with kimchi."],
  ["썰다", "sseolda", "to slice", "v", "양파를 얇게 써세요.", "Slice the onion thinly."],
  ["넣다", "neota", "to put in", "v", "찌개에 두부를 넣으세요.", "Put the tofu in the stew."],
  ["섞다", "seokda", "to mix", "v", "재료를 잘 섞어 주세요.", "Mix the ingredients well."],
  ["맛보다", "matboda", "to taste", "v", "간이 맞는지 맛봐 주세요.", "Taste it to see if the seasoning's right."],
  ["주문하다", "jumunhada", "to order", "v", "커피 두 잔 주문했어요.", "I ordered two coffees."],
  ["팔다", "palda", "to sell", "v", "이 가게는 중고 책을 팔아요.", "This shop sells second-hand books."],
  ["고민하다", "gominhada", "to mull over", "v", "뭘 먹을지 고민하고 있어요.", "I'm trying to decide what to eat."],
  ["정하다", "jeonghada", "to decide, set", "v", "만날 장소를 정했어요?", "Have you decided where to meet?"],
  ["바라다", "barada", "to hope, wish", "v", "모든 일이 잘되기를 바라요.", "I hope everything goes well."],
  ["믿다", "mitda", "to believe, trust", "v", "저는 당신을 믿어요.", "I believe in you."],
  ["느끼다", "neukkida", "to feel", "v", "봄이 온 걸 느껴요.", "I can feel that spring has come."],
  ["웃다", "utda", "to laugh, smile", "v", "아이가 웃는 모습이 귀여워요.", "The child looks so sweet when they smile."],
  ["울다", "ulda", "to cry", "v", "영화가 너무 슬퍼서 울었어요.", "The film was so sad I cried."],
  ["놀라다", "nollada", "to be surprised", "v", "갑자기 소리가 나서 놀랐어요.", "A sudden noise startled me."],
  ["화나다", "hwanada", "to get angry", "v", "친구가 약속을 잊어버려서 화났어요.", "I got cross because my friend forgot our plans."],
  ["싸우다", "ssauda", "to fight, argue", "v", "어제 동생이랑 싸웠어요.", "I argued with my younger sibling yesterday."],
  ["사과하다", "sagwahada", "to apologise", "v", "먼저 사과하는 게 좋아요.", "It's best to apologise first."],
  ["확인하다", "hwaginhada", "to check, confirm", "v", "메일을 확인해 주세요.", "Please check your email."],
  ["축하하다", "chukahada", "to congratulate", "v", "졸업을 축하해요!", "Congratulations on your graduation!"],
  ["감사하다", "gamsahada", "to be thankful", "v", "도와주셔서 정말 감사합니다.", "Thank you so much for helping."],
  ["익숙해지다", "iksukaejida", "to get used to", "v", "새 동네에 익숙해졌어요.", "I've got used to the new neighbourhood."],
  ["배우다", "baeuda", "to learn", "v", "요즘 기타를 배우고 있어요.", "I'm learning the guitar these days."],
  ["가르치다", "gareuchida", "to teach", "v", "친구에게 영어를 가르쳐 줘요.", "I teach my friend English."],
  ["외우다", "oeuda", "to memorise", "v", "단어를 외우는 게 힘들어요.", "Memorising words is hard."],
  ["복습하다", "bokseupada", "to review (lessons)", "v", "자기 전에 오늘 배운 걸 복습해요.", "Before bed I go over what I learned today."],
  ["챙기다", "chaenggida", "to remember to bring; look after", "v", "여권 챙겼어요?", "Have you got your passport?"],
  ["모으다", "moeuda", "to collect, save up", "v", "여행 가려고 돈을 모으고 있어요.", "I'm saving up for a trip."],
  ["아끼다", "akkida", "to save, use sparingly", "v", "물을 아껴 씁시다.", "Let's save water."],
  ["버리다", "beorida", "to throw away", "v", "오래된 옷을 버렸어요.", "I threw out some old clothes."],
  ["정리하다", "jeongnihada", "to tidy, organise", "v", "책상을 정리했어요.", "I tidied my desk."],
  ["닦다", "dakda", "to wipe; to brush (teeth)", "v", "자기 전에 이를 닦아요.", "I brush my teeth before bed."],
  ["켜다", "kyeoda", "to turn on", "v", "불 좀 켜 주세요.", "Please turn on the light."],
  ["끄다", "kkeuda", "to turn off", "v", "나갈 때 에어컨을 끄세요.", "Turn off the air conditioner when you go out."],
  ["열다", "yeolda", "to open", "v", "가게가 열 시에 문을 열어요.", "The shop opens at ten."],
  ["닫다", "datda", "to close", "v", "추우니까 창문을 닫을게요.", "It's cold, so I'll shut the window."],
  ["잠그다", "jamgeuda", "to lock", "v", "문 잠갔어요?", "Did you lock the door?"],
  ["떨어지다", "tteoreojida", "to fall; to run out", "v", "커피가 다 떨어졌어요.", "We've run out of coffee."],
  ["남다", "namda", "to be left over", "v", "케이크가 조금 남았어요.", "There's a little cake left."],
  ["늘다", "neulda", "to increase, improve", "v", "요리 실력이 많이 늘었어요.", "My cooking has really improved."],
  ["줄이다", "jurida", "to reduce, cut down", "v", "커피를 하루 한 잔으로 줄였어요.", "I've cut down to one coffee a day."],
  ["들다", "deulda", "to take (time, money); to lift", "v", "이 일은 시간이 많이 들어요.", "This job takes a lot of time."],
  ["걸리다", "geollida", "to take (time); to catch (a cold)", "v", "집에서 회사까지 30분 걸려요.", "It takes 30 minutes from home to the office."],
  ["잘되다", "jaldoeda", "to go well", "v", "일이 잘돼서 다행이에요.", "I'm glad it went well."],
  ["생기다", "saenggida", "to come about, open up", "v", "집 근처에 새 카페가 생겼어요.", "A new cafe has opened near my place."],
  ["어울리다", "eoullida", "to suit, go well with", "v", "그 색깔이 정말 잘 어울려요.", "That colour really suits you."],
  ["바쁘다", "bappeuda", "busy", "a", "이번 주는 너무 바빠요.", "This week is so busy."],
  ["한가하다", "hangahada", "free, not busy", "a", "주말에는 좀 한가해요.", "I'm a bit freer at the weekend."],
  ["피곤하다", "pigonhada", "tired", "a", "오늘 정말 피곤해요.", "I'm really tired today."],
  ["졸리다", "jollida", "sleepy", "a", "점심 먹고 나면 졸려요.", "I get sleepy after lunch."],
  ["배고프다", "baegopeuda", "hungry", "a", "배고픈데 뭐 먹으러 갈까요?", "I'm hungry — shall we go and eat?"],
  ["배부르다", "baebureuda", "full (after eating)", "a", "너무 많이 먹어서 배불러요.", "I ate too much; I'm stuffed."],
  ["맛있다", "masitda", "delicious", "a", "이 집 떡볶이가 정말 맛있어요.", "The tteokbokki here is really good."],
  ["맵다", "maepda", "spicy", "a", "이거 많이 매워요?", "Is this very spicy?"],
  ["짜다", "jjada", "salty", "a", "국이 좀 짜요.", "The soup's a bit salty."],
  ["달다", "dalda", "sweet", "a", "이 케이크는 너무 달지 않아서 좋아요.", "I like this cake because it's not too sweet."],
  ["시원하다", "siwonhada", "cool, refreshing", "a", "바람이 시원해요.", "The breeze is nice and cool."],
  ["따뜻하다", "ttatteutada", "warm", "a", "오늘은 날씨가 따뜻해요.", "It's warm today."],
  ["덥다", "deopda", "hot (weather)", "a", "오늘 너무 더워요.", "It's so hot today."],
  ["춥다", "chupda", "cold (weather)", "a", "밖이 많이 추워요.", "It's really cold outside."],
  ["습하다", "seupada", "humid", "a", "여름에는 정말 습해요.", "Summers are really humid."],
  ["맑다", "makda", "clear, fine", "a", "내일은 하늘이 맑을 거예요.", "The sky will be clear tomorrow."],
  ["흐리다", "heurida", "cloudy, overcast", "a", "날씨가 흐려서 비가 올 것 같아요.", "It's overcast; looks like rain."],
  ["깨끗하다", "kkaekkeutada", "clean", "a", "방이 깨끗해요.", "The room is clean."],
  ["더럽다", "deoreopda", "dirty", "a", "신발이 너무 더러워요.", "My shoes are really dirty."],
  ["조용하다", "joyonghada", "quiet", "a", "이 카페는 조용해서 공부하기 좋아요.", "This cafe is quiet, so it's good for studying."],
  ["시끄럽다", "sikkeureopda", "noisy", "a", "밖이 좀 시끄러워요.", "It's a bit noisy outside."],
  ["복잡하다", "bokjapada", "complicated; crowded", "a", "지하철이 너무 복잡해요.", "The subway is so crowded."],
  ["편하다", "pyeonhada", "comfortable", "a", "이 신발은 정말 편해요.", "These shoes are really comfortable."],
  ["불편하다", "bulpyeonhada", "uncomfortable, inconvenient", "a", "의자가 좀 불편해요.", "The chair's a bit uncomfortable."],
  ["편리하다", "pyeollihada", "convenient", "a", "집 근처에 지하철역이 있어서 편리해요.", "It's handy having a subway station near home."],
  ["가깝다", "gakkapda", "close, near", "a", "학교가 집에서 가까워요.", "School is close to home."],
  ["멀다", "meolda", "far", "a", "공항이 여기서 멀어요?", "Is the airport far from here?"],
  ["넓다", "neolda", "spacious, wide", "a", "새 집은 거실이 넓어요.", "The new place has a spacious living room."],
  ["좁다", "jopda", "narrow, cramped", "a", "방이 좀 좁아요.", "The room's a bit cramped."],
  ["무겁다", "mugeopda", "heavy", "a", "가방이 무거워요.", "My bag is heavy."],
  ["가볍다", "gabyeopda", "light (in weight)", "a", "이 노트북은 정말 가벼워요.", "This laptop is really light."],
  ["쉽다", "swipda", "easy", "a", "생각보다 쉬웠어요.", "It was easier than I thought."],
  ["어렵다", "eoryeopda", "difficult", "a", "한국어 문법이 좀 어려워요.", "Korean grammar is a bit hard."],
  ["재미있다", "jaemiitda", "fun, interesting", "a", "그 드라마 정말 재미있어요.", "That drama is really good."],
  ["심심하다", "simsimhada", "bored", "a", "할 일이 없어서 심심해요.", "I'm bored with nothing to do."],
  ["기쁘다", "gippeuda", "glad, happy", "a", "다시 만나서 정말 기뻐요.", "I'm so happy to see you again."],
  ["슬프다", "seulpeuda", "sad", "a", "그 노래는 좀 슬퍼요.", "That song's a bit sad."],
  ["행복하다", "haengbokada", "happy", "a", "가족과 함께 있으면 행복해요.", "I'm happy when I'm with my family."],
  ["외롭다", "oeropda", "lonely", "a", "혼자 살면 가끔 외로워요.", "Living alone gets lonely sometimes."],
  ["부럽다", "bureopda", "envious", "a", "여행 간다니 부러워요.", "I'm jealous you're going on a trip."],
  ["부끄럽다", "bukkeureopda", "shy, embarrassed", "a", "사람들 앞에서 말하는 게 부끄러워요.", "Speaking in front of people embarrasses me."],
  ["귀찮다", "gwichanta", "bothersome; can't be bothered", "a", "오늘은 요리하기 귀찮아요.", "I can't be bothered to cook today."],
  ["아쉽다", "aswipda", "a shame, sorry to miss", "a", "벌써 헤어져야 해서 아쉬워요.", "It's a shame we have to say goodbye already."],
  ["답답하다", "dapdapada", "stuffy; frustrating", "a", "방이 답답해서 창문을 열었어요.", "The room was stuffy, so I opened the window."],
  ["친절하다", "chinjeolhada", "kind, friendly", "a", "직원들이 정말 친절해요.", "The staff are really friendly."],
  ["착하다", "chakada", "good-natured", "a", "제 친구는 정말 착해요.", "My friend is really kind-hearted."],
  ["똑똑하다", "ttokttokada", "smart, clever", "a", "그 아이는 정말 똑똑해요.", "That child is really clever."],
  ["부지런하다", "bujireonhada", "hard-working, diligent", "a", "아침 일찍 일어나다니 부지런하네요.", "Up so early — you're keen!"],
  ["게으르다", "geeureuda", "lazy", "a", "주말에는 좀 게을러져요.", "I get a bit lazy at weekends."],
  ["중요하다", "jungyohada", "important", "a", "이건 정말 중요한 일이에요.", "This is really important."],
  ["필요하다", "piryohada", "needed, necessary", "a", "뭐가 더 필요해요?", "What else do you need?"],
  ["비슷하다", "biseutada", "similar", "a", "우리는 취미가 비슷해요.", "We have similar hobbies."],
  ["다르다", "dareuda", "different", "a", "생각했던 것과 달라요.", "It's different from what I expected."],
  ["똑같다", "ttokgatda", "exactly the same", "a", "언니와 저는 목소리가 똑같아요.", "My sister and I sound exactly the same."],
  ["젊다", "jeomda", "young", "a", "할머니는 나이보다 젊어 보이세요.", "Grandma looks younger than her age."],
  ["늦다", "neutda", "late", "a", "늦어서 죄송해요.", "Sorry I'm late."],
  ["이르다", "ireuda", "early", "a", "아직 포기하기는 일러요.", "It's too early to give up."],
  ["위험하다", "wiheomhada", "dangerous", "a", "밤에 혼자 다니는 건 위험해요.", "Going around alone at night is dangerous."],
  ["안전하다", "anjeonhada", "safe", "a", "이 동네는 안전해요.", "This neighbourhood is safe."],
  ["유명하다", "yumyeonghada", "famous", "a", "이 식당은 비빔밥으로 유명해요.", "This restaurant is famous for its bibimbap."],
  ["신기하다", "singihada", "amazing, fascinating", "a", "처음 봤는데 정말 신기해요.", "I've never seen one before — it's fascinating."],
  ["괜찮다", "gwaenchanta", "okay, fine", "a", "괜찮아요, 걱정하지 마세요.", "It's fine, don't worry."],
  ["벌써", "beolsseo", "already", "adv", "벌써 열두 시예요?", "Is it twelve already?"],
  ["아직", "ajik", "still, yet", "adv", "아직 점심을 못 먹었어요.", "I still haven't had lunch."],
  ["갑자기", "gapjagi", "suddenly", "adv", "갑자기 비가 왔어요.", "It suddenly started raining."],
  ["자주", "jaju", "often", "adv", "이 카페에 자주 와요.", "I come to this cafe often."],
  ["가끔", "gakkeum", "sometimes", "adv", "가끔 혼자 영화를 봐요.", "Sometimes I go to the cinema alone."],
  ["항상", "hangsang", "always", "adv", "항상 웃는 얼굴이에요.", "They always have a smile on their face."],
  ["별로", "byeollo", "not particularly", "adv", "별로 배고프지 않아요.", "I'm not really hungry."],
  ["전혀", "jeonhyeo", "not at all", "adv", "그 사람을 전혀 몰라요.", "I don't know that person at all."],
  ["꼭", "kkok", "definitely, without fail", "adv", "다음에 꼭 같이 가요.", "Let's definitely go together next time."],
  ["아마", "ama", "probably", "adv", "아마 내일 비가 올 거예요.", "It'll probably rain tomorrow."],
  ["정말", "jeongmal", "really", "adv", "정말 고마워요.", "Thank you so much."],
  ["너무", "neomu", "too; so", "adv", "너무 맛있어요!", "It's so good!"],
  ["조금", "jogeum", "a little", "adv", "한국어를 조금 할 수 있어요.", "I can speak a little Korean."],
  ["천천히", "cheoncheonhi", "slowly", "adv", "천천히 말해 주세요.", "Please speak slowly."],
  ["빨리", "ppalli", "quickly", "adv", "빨리 와요! 영화 시작해요.", "Come quickly! The film's starting."],
  ["일찍", "iljjik", "early", "adv", "오늘은 일찍 자야겠어요.", "I should go to bed early tonight."],
  ["늦게", "neutge", "late", "adv", "어제 늦게 잤어요.", "I went to bed late last night."],
  ["같이", "gachi", "together", "adv", "같이 저녁 먹을래요?", "Do you want to have dinner together?"],
  ["혼자", "honja", "alone", "adv", "혼자 여행하는 걸 좋아해요.", "I like travelling alone."],
  ["직접", "jikjeop", "in person, yourself", "adv", "이 케이크는 제가 직접 만들었어요.", "I made this cake myself."],
  ["특히", "teuki", "especially", "adv", "과일을 좋아하는데 특히 딸기를 좋아해요.", "I like fruit, especially strawberries."],
  ["대부분", "daebubun", "mostly, most", "n", "주말에는 대부분 집에 있어요.", "I'm mostly at home at weekends."],
  ["거의", "geoui", "almost", "adv", "숙제를 거의 다 했어요.", "I've almost finished my homework."],
  ["다시", "dasi", "again", "adv", "다시 한번 말해 주세요.", "Please say that again."],
  ["먼저", "meonjeo", "first, ahead", "adv", "먼저 가세요. 저는 조금 이따가 갈게요.", "Go on ahead. I'll come a bit later."],
  ["금방", "geumbang", "soon, in a moment", "adv", "금방 돌아올게요.", "I'll be right back."],
  ["잠깐", "jamkkan", "for a moment", "adv", "잠깐 얘기할 수 있어요?", "Can we talk for a moment?"],
  ["푹", "puk", "deeply, soundly", "adv", "어젯밤에 푹 잤어요.", "I slept soundly last night."],
  ["열심히", "yeolsimhi", "hard, diligently", "adv", "시험 때문에 열심히 공부하고 있어요.", "I'm studying hard for the exam."],
  ["계속", "gyesok", "continuously", "adv", "비가 계속 와요.", "It keeps raining."],
  ["드디어", "deudieo", "finally", "adv", "드디어 금요일이에요!", "It's finally Friday!"],
  ["혹시", "hoksi", "by any chance", "adv", "혹시 이 근처에 약국 있어요?", "Is there a pharmacy near here, by any chance?"],
  ["아무래도", "amuraedo", "it looks like, after all", "adv", "아무래도 오늘은 못 갈 것 같아요.", "It looks like I can't make it today after all."],
  ["아까", "akka", "a moment ago, earlier", "adv", "아까 전화했는데 안 받았어요.", "I called earlier but you didn't pick up."],
  ["나중에", "najunge", "later", "adv", "나중에 다시 전화할게요.", "I'll call you back later."],
  ["수고하셨습니다", "sugohasyeotseumnida", "thanks for your hard work", "x", "오늘도 수고하셨습니다.", "Thanks for all your work today."],
  ["잘 먹겠습니다", "jal meokgetseumnida", "thank you for the meal (before eating)", "x", "맛있겠다! 잘 먹겠습니다.", "Looks delicious! Thank you for the meal."],
  ["잘 먹었습니다", "jal meogeotseumnida", "thank you for the meal (after eating)", "x", "정말 맛있었어요. 잘 먹었습니다.", "That was delicious. Thank you for the meal."],
  ["오랜만이에요", "oraenmanieyo", "long time no see", "x", "와, 정말 오랜만이에요!", "Wow, it's been ages!"],
  ["다녀오겠습니다", "danyeoogetseumnida", "I'm off (leaving home)", "x", "엄마, 학교 다녀오겠습니다!", "Mum, I'm off to school!"],
  ["다녀왔습니다", "danyeowatseumnida", "I'm home", "x", "다녀왔습니다! 오늘 정말 피곤했어요.", "I'm home! Today was exhausting."],
  ["화이팅", "hwaiting", "you can do it!", "x", "내일 시험 화이팅!", "Good luck with tomorrow's exam!"],
  ["그러게요", "geureogeyo", "I know, right", "x", "“오늘 정말 덥네요.” “그러게요.”", "“It's really hot today.” “I know, right?”"],
  ["어쩔 수 없다", "eojjeol su eopda", "it can't be helped", "x", "비가 오니까 어쩔 수 없죠.", "It's raining, so it can't be helped."],
  ["신경 쓰다", "singyeong sseuda", "to look out for, care about", "x", "신경 써 줘서 고마워요.", "Thanks for looking out for me."],
  ["마음에 들다", "maeume deulda", "to like, be to your liking", "x", "새 집이 정말 마음에 들어요.", "I really like the new place."],
  ["시간이 나다", "sigani nada", "to have free time", "x", "시간이 나면 같이 커피 마셔요.", "Let's have coffee when you've got time."],
  ["덕분에", "deokbune", "thanks to (you)", "x", "덕분에 잘 끝났어요.", "Thanks to you, it went well."],
  ["그냥", "geunyang", "just, simply; for no reason", "adv", "그냥 집에서 쉬고 싶어요.", "I just want to rest at home."],
  ["제일", "jeil", "the most, best", "adv", "한국 음식 중에서 뭐가 제일 좋아요?", "What's your favourite Korean food?"],
  ["사용하다", "sayonghada", "to use", "v", "이 앱을 매일 사용해요.", "I use this app every day."],
  ["알아보다", "araboda", "to look into, find out", "v", "비행기 표를 알아보고 있어요.", "I'm looking into plane tickets."],
  ["때문에", "ttaemune", "because of", "x", "비 때문에 경기가 취소됐어요.", "The match was rained off."]
];

/**
 * How common each word is, after the National Institute of Korean Language's learner word grades:
 * tier 1 is the everyday core (grade A and the commonest of B), tier 3 the less frequent or more
 * specialised (grade C and seasonal words). Words in neither list are tier 2.
 */
// prettier-ignore
const TIER_1 = new Set([
  "약속", "계획", "생각", "이유", "문제", "방법", "준비", "연락", "이야기", "질문", "부탁", "도움", "걱정", "기분", "마음", "사랑", "부모님", "아이", "동네", "청소", "빨래", "설거지", "쓰레기",
  "냉장고", "침대", "창문", "우산", "지갑", "휴대폰", "가격", "시장", "편의점", "은행", "병원", "약국", "지하철", "길", "비행기", "공항", "여행", "예약", "사진", "짐", "음식", "반찬", "간식", "맛",
  "배달", "요리", "고기", "채소", "과일", "김치", "차", "음료수", "회의", "출근", "퇴근", "회사", "휴가", "일정", "숙제", "시험", "수업", "단어", "뜻", "연습", "뉴스", "건강", "감기", "약", "머리",
  "손", "눈", "운동", "산책", "잠", "스트레스", "요즘", "주말", "오전", "오후", "저녁", "밤", "생일", "시간", "동안", "처음", "마지막", "날씨", "바람", "하늘", "계절", "여름", "겨울", "사실",
  "상황", "다음", "기회", "경우", "느낌", "정도", "기다리다", "찾다", "잊어버리다", "잃어버리다", "빌리다", "고르다", "바꾸다", "끝나다", "시작하다", "도와주다", "만나다", "이해하다", "물어보다", "보내다", "받다",
  "내리다", "타다", "걷다", "도착하다", "돌아오다", "쉬다", "일어나다", "씻다", "입다", "쓰다", "넣다", "주문하다", "느끼다", "웃다", "울다", "배우다", "버리다", "켜다", "끄다", "열다", "닫다", "들다",
  "걸리다", "생기다", "확인하다", "사용하다", "알아보다", "정하다", "바쁘다", "피곤하다", "배고프다", "배부르다", "맛있다", "맵다", "덥다", "춥다", "깨끗하다", "조용하다", "편하다", "가깝다", "멀다", "쉽다",
  "어렵다", "재미있다", "기쁘다", "슬프다", "중요하다", "필요하다", "다르다", "늦다", "괜찮다", "비슷하다", "벌써", "아직", "갑자기", "자주", "가끔", "항상", "별로", "전혀", "꼭", "아마", "정말", "너무",
  "조금", "천천히", "빨리", "같이", "혼자", "다시", "먼저", "잠깐", "나중에", "그냥", "제일", "열심히", "아까", "계속", "수고하셨습니다", "잘 먹겠습니다", "오랜만이에요", "마음에 들다", "때문에",
]);
// prettier-ignore
const TIER_3 = new Set([
  "우정", "신호등", "경치", "기념품", "양념", "전공", "경제", "명절", "설날", "추석", "기온", "습도", "소나기", "햇빛", "강", "별", "환경", "눈치", "정", "서랍", "전하다", "갈아타다", "건너다",
  "들르다", "신다", "굽다", "볶다", "썰다", "섞다", "맛보다", "바라다", "익숙해지다", "복습하다", "아끼다", "잠그다", "늘다", "줄이다", "잘되다", "한가하다", "습하다", "외롭다", "부럽다", "부끄럽다", "아쉽다",
  "답답하다", "착하다", "똑똑하다", "부지런하다", "게으르다", "이르다", "신기하다", "푹", "아무래도", "그러게요", "어쩔 수 없다", "신경 쓰다", "시간이 나다",
]);

export type Tier = 1 | 2 | 3;
export const tierOf = (ko: string): Tier => (TIER_1.has(ko) ? 1 : TIER_3.has(ko) ? 3 : 2);

export const WORDS: KoreanWord[] = ROWS.map(([ko, rom, en, pos, exKo, exEn]) => ({ ko, rom, en, pos: POS[pos], ex: { ko: exKo, en: exEn } }));
const BY_ID = new Map(WORDS.map((w) => [w.ko, w]));

export const wordById = (id: string): KoreanWord | undefined => BY_ID.get(id);

/** A small, fast, seeded generator (mulberry32), so a year's order is the same on every device. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const orders = new Map<number, KoreanWord[]>();
/**
 * One pass through the list: the commonest words first, then the middling, then the rarer, each
 * tier shuffled (differently each pass) so it doesn't read like a textbook.
 */
function passOrder(pass: number): KoreanWord[] {
  let o = orders.get(pass);
  if (!o) {
    const r = rng(pass * 7919 + 17);
    const shuffle = (ws: KoreanWord[]) => {
      for (let i = ws.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [ws[i], ws[j]] = [ws[j], ws[i]];
      }
      return ws;
    };
    o = ([1, 2, 3] as const).flatMap((t) => shuffle(WORDS.filter((w) => tierOf(w.ko) === t)));
    orders.set(pass, o);
  }
  return o;
}

/** Whole days from `start` to `d`, by the calendar (daylight saving doesn't matter). */
function daysSince(start: string, d: Date): number {
  const a = fromDayKey(start);
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
}

/** Where the words began if nobody said: only for old saves and tests. */
const DEFAULT_START = "2026-01-01";

/**
 * Today's word: the next in this pass's order (commonest first, counted from the day you began),
 * stepping past any you've marked as known. The same date always gives the same word (until you
 * mark it known).
 */
export function wordOfDay(date: Date, marks: KoreanProgress["marks"] = {}, start = DEFAULT_START): KoreanWord {
  const n = daysSince(start, date);
  const pass = Math.floor(n / WORDS.length);
  const order = passOrder(pass);
  const at = n - pass * WORDS.length;
  for (let k = 0; k < order.length; k++) {
    const w = order[(at + k) % order.length];
    if (marks[w.ko] !== "known") return w;
  }
  return order[at];
}

/** The words of the last `days` days (never before you began), newest first, without repeats; today's included. */
export function recentWords(today: Date, days: number, marks: KoreanProgress["marks"] = {}, start = DEFAULT_START): { date: string; word: KoreanWord }[] {
  const out: { date: string; word: KoreanWord }[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < days; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    if (daysSince(start, d) < 0) break;
    const w = wordOfDay(d, marks, start);
    if (seen.has(w.ko)) continue;
    seen.add(w.ko);
    out.push({ date: dayKey(d), word: w });
  }
  return out;
}

/**
 * Cards to review: words from the past weeks that aren't marked known, lowest Leitner box first
 * (box 1 is the shakiest), today's word left out because it's still new.
 */
export function reviewDeck(today: Date, progress: KoreanProgress, size = 10): KoreanWord[] {
  return recentWords(today, 60, {}, progress.start)
    .slice(1)
    .map((r) => r.word)
    .filter((w) => progress.marks[w.ko] !== "known")
    .sort((a, b) => (progress.box[a.ko] ?? 1) - (progress.box[b.ko] ?? 1))
    .slice(0, size);
}
