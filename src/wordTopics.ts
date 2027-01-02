/**
 * What words and phrases are about, in the order of the page. An entry names its topics in `topics`, the clearest first.
 * `keywords` are for the search. A new topic is one more line here, and its id in the entries. An id is never changed. A tone says something else, see tones.ts.
 */
export const WORD_TOPICS = [
  { id: 'people', name: 'People and character', keywords: 'person character looks люди характер зовнішність' },
  { id: 'family', name: 'Family and friends', keywords: 'friend love сімʼя родина друзі кохання' },
  { id: 'feelings', name: 'Feelings', keywords: 'emotions moods почуття емоції настрій' },
  { id: 'talking', name: 'Talking and messages', keywords: 'conversation speaking calls розмова спілкування повідомлення' },
  { id: 'opinions', name: 'Ideas and opinions', keywords: 'thinking arguments думки ідеї погляди' },
  { id: 'home', name: 'Home', keywords: 'house furniture housework дім будинок меблі побут' },
  { id: 'food', name: 'Food and drink', keywords: 'cooking eating meals їжа напої кухня' },
  { id: 'clothes', name: 'Clothes', keywords: 'clothing shoes одяг взуття' },
  { id: 'health', name: 'Body and health', keywords: 'illness medicine тіло здоровʼя хвороби медицина' },
  { id: 'work', name: 'Work and business', keywords: 'job career office робота бізнес карʼєра' },
  { id: 'study', name: 'School and study', keywords: 'education exams university школа навчання освіта' },
  { id: 'money', name: 'Money and shopping', keywords: 'bank prices shops гроші покупки магазини' },
  { id: 'travel', name: 'Travel and transport', keywords: 'trips vehicles cars подорожі транспорт поїздки' },
  { id: 'city', name: 'City and places', keywords: 'town streets buildings місто вулиці місця' },
  { id: 'nature', name: 'Nature and weather', keywords: 'animals plants природа погода тварини рослини' },
  { id: 'freetime', name: 'Free time and sports', keywords: 'hobbies games sport дозвілля спорт хобі ігри' },
  { id: 'culture', name: 'Books, movies, art', keywords: 'films music reading книги фільми мистецтво музика культура' },
  { id: 'society', name: 'News and society', keywords: 'politics law crime новини суспільство політика закон' },
  { id: 'technology', name: 'Technology and science', keywords: 'computers phones internet технології наука компʼютери телефон інтернет' },
  { id: 'time', name: 'Time and numbers', keywords: 'days months clock час числа дні місяці' },
] as const;

export type WordTopicId = (typeof WORD_TOPICS)[number]['id'];

/** More would make a topic long and vague. */
export const MAX_TOPICS = 3;

export type WordTopic = (typeof WORD_TOPICS)[number];

export const findWordTopic = (id: string | null | undefined) => WORD_TOPICS.find(topic => topic.id === id);

export const isWordTopicId = (value: unknown): value is WordTopicId => WORD_TOPICS.some(({ id }) => id === value);
