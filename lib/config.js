// Feed sources and word lists. Edit this file to add or remove sources.
const gn = (q, extra = '') =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}${extra}&hl=en-IN&gl=IN&ceid=IN:en`;
const gnHi = (q) => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=hi&gl=IN&ceid=IN:hi`;

module.exports = {
  // Every feed here is read as UP news; stories from other states are dropped.
  // Publisher feeds come first because they carry photos; Google News searches add coverage.
  upFeeds: [
    // City feeds: { url, district } tags their stories with that district.
    { url: 'https://www.hindustantimes.com/feeds/rss/cities/lucknow-news/rssfeed.xml', district: 'Lucknow' },
    { url: 'https://www.hindustantimes.com/feeds/rss/cities/noida-news/rssfeed.xml', district: 'Noida' },
    'https://www.thehindu.com/news/national/other-states/feeder/default.rss',
    gn('"Uttar Pradesh" when:1d'),
    gn('(Lucknow OR Kanpur OR Varanasi OR Prayagraj OR Agra OR Gorakhpur OR Meerut OR Ayodhya OR Noida OR Ghaziabad) when:1d'),
    gn('(Bareilly OR Aligarh OR Moradabad OR Jhansi OR Saharanpur OR Mathura OR Mirzapur OR Azamgarh OR Bahraich OR Muzaffarnagar) when:2d'),
  ],
  // Top national headlines.
  nationalFeeds: [
    'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms',
    'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml',
    'https://news.google.com/rss/headlines/section/topic/NATION?hl=en-IN&gl=IN&ceid=IN:en',
  ],
  // Searches that tend to surface good news from UP. Items still pass the positive filter.
  positiveFeeds: [
    gn('"Uttar Pradesh" (wins OR award OR honoured OR inspiring OR "first ever" OR success OR record OR initiative OR self-help) when:7d'),
    gn('(UP OR Uttar Pradesh) (village OR farmers OR students OR women) (success OR wins OR boost OR transforms) when:7d'),
  ],
  // Feeds for the Hindi edition (/api/news?lang=hi).
  hi: {
    upFeeds: [
      'https://www.amarujala.com/rss/uttar-pradesh.xml',
      gnHi('"उत्तर प्रदेश" when:1d'),
      gnHi('(लखनऊ OR कानपुर OR वाराणसी OR प्रयागराज OR आगरा OR गोरखपुर OR मेरठ OR अयोध्या OR नोएडा OR गाजियाबाद) when:1d'),
      gnHi('(बरेली OR अलीगढ़ OR मुरादाबाद OR झांसी OR सहारनपुर OR मथुरा OR मिर्जापुर OR आजमगढ़ OR बहराइच OR मुजफ्फरनगर) when:2d'),
    ],
    nationalFeeds: ['https://news.google.com/rss/headlines/section/topic/NATION?hl=hi&gl=IN&ceid=IN:hi'],
    positiveFeeds: [gnHi('"उत्तर प्रदेश" (सम्मान OR पुरस्कार OR प्रेरणा OR उपलब्धि OR सफलता OR पदक) when:7d')],
  },
  // Hindi words match whole words; a trailing * matches any ending (गिरफ्त* matches गिरफ्तार, गिरफ्तारी).
  positiveWordsHi: ['सम्मान*', 'पुरस्कार*', 'अवॉर्ड', 'जीत*', 'सफल*', 'रिकॉर्ड', 'प्रेरणा*', 'प्रेरक', 'उपलब्धि*', 'स्वर्ण', 'पदक', 'टॉप', 'टॉपर', 'उद्घाटन', 'लोकार्पण', 'शुरुआत', 'मदद', 'बचाया', 'नवाचार', 'स्टार्टअप', 'आत्मनिर्भर', 'स्वच्छ*', 'पहली बार', 'गौरव', 'मिसाल'],
  negativeWordsHi: ['हत्या*', 'मौत', 'मृत*', 'शव', 'दुष्कर्म*', 'हादस*', 'दुर्घटना*', 'गिरफ्त*', 'आग', 'हमल*', 'घायल', 'चोरी', 'लूट*', 'धोखाधड़ी', 'ठगी', 'आत्महत्या', 'केस', 'मुकदम*', 'अपराध*', 'बवाल', 'विवाद', 'झड़प', 'फायरिंग', 'गोली', 'जेल', 'कोर्ट', 'भाजपा', 'सपा', 'बसपा', 'कांग्रेस', 'चुनाव*', 'पाकिस्तान*', 'विरोध*', 'बाढ़', 'लापता'],
  // Stories whose title matches any of these are dropped everywhere: price tickers, horoscopes and listicles.
  skipTitles: [
    /\b(gold|silver|petrol|diesel|cng|lpg)\s+(rate|price)s?\b/i,
    /\b(rate|price)s?\s+today\b/i,
    /\b(horoscope|rashifal|panchang|lottery|shubh muhurat)\b/i,
    /\bweather today\b/i,
    /\b(live updates|live blog)\b/i,
    /(सोने|चांदी|सोना|गोल्ड|सिल्वर|पेट्रोल|डीजल)[^।]{0,12}(भाव|रेट|दाम|कीमत)/,
    /(राशिफल|पंचांग|शुभ मुहूर्त|लॉटरी|आज का मौसम|लाइव अपडेट)/,
  ],
  // Sources whose items are dropped (exact source name, case ignored).
  skipSources: ['Gallinews', 'JustShowBiz', 'Kotak Neo'],
  // A word matches as a whole word, plus endings s, es, ed, ing. A trailing * matches any ending.
  positiveWords: [
    'win', 'won', 'award', 'honour', 'honor', 'inspir*', 'success*', 'record', 'first ever', 'first-ever',
    'gold', 'medal', 'topper', 'top', 'achiev*', 'empower*', 'self-help', 'reviv*', 'restor*', 'clean*',
    'save', 'rescue', 'help', 'donat*', 'volunteer*', 'transform*', 'boost', 'launch', 'inaugurat*', 'open',
    'scholarship', 'startup', 'innovat*', 'gi tag', 'celebrat*',
  ],
  // Any of these keeps a story out of the good news section.
  negativeWords: [
    'kill*', 'dead', 'death*', 'die', 'died', 'murder*', 'rape*', 'assault*', 'accident*', 'crash*', 'arrest*',
    'fire', 'blaze', 'clash*', 'riot*', 'attack*', 'shot', 'loot*', 'fraud*', 'scam*', 'suicide*', 'body',
    'injur*', 'violen*', 'protest*', 'flood*', 'collaps*', 'missing', 'abduct*', 'kidnap*', 'theft', 'robbery',
    'encounter*', 'case', 'fir', 'probe', 'raid', 'jail*', 'court', 'bail', 'accused', 'victim*', 'tension',
    // Keep politics and conflict out of good news.
    'pak', 'pakistan', 'war', 'sindoor', 'manifesto', 'poll', 'election*', 'bjp', 'congress', 'samajwadi', 'bsp',
    'opposition', 'slam*', 'attack*', 'rate today',
  ],
};
