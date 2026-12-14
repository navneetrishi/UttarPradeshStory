// Works out what a story is about from its headline (Hindi or English), so a story without its own
// photo gets a picture of its subject rather than its city. Earlier entries win.
// `q` is the English photo search used on Pexels.
// w(english, hindi): Hindi words must start a word. Longer ones may continue (हादस matches हादसा, हादसे);
// short ones (under 4 letters) must end there too, so आग (fire) doesn't match आगरा.
const DEV = '\\u0900-\\u097F';
function w(en, hi) {
  const h = hi.split('|').filter(Boolean).map((x) => (x.length >= 4 ? x : x + `(?![${DEV}])`)).join('|');
  const hiRx = new RegExp(`(?<![${DEV}])(?:${h})`);
  return { test: (t) => en.test(t) || hiRx.test(t) };
}

const TOPICS = [
  { id: 'fire', q: 'firefighters fire', words: w(/\b(fire|blaze|burnt|gutted)\b/i, 'आग|जलकर|झुलस') },
  { id: 'accident', q: 'road accident police car', words: w(/\b(accident|collision|crash|overturn)\w*/i, 'हादस|दुर्घटना|टक्कर') },
  { id: 'crime', q: 'police investigation crime scene', words: w(/\b(murder|killed|robbery|loot|theft|kidnap\w*|dacoit\w*|shot dead|stabbed)\b/i, 'हत्या|लूट|चोरी|अपहरण|गोली मार') },
  { id: 'police', q: 'indian police officers', words: w(/\b(police|cops?|arrest\w*|fir|sho|encounter|stf|ats)\b/i, 'पुलिस|गिरफ्त|मुठभेड़|थाने|दरोगा') },
  { id: 'court', q: 'courtroom justice gavel', words: w(/\b(court|judge|bail|verdict|hc|supreme court|high court|petition)\b/i, 'कोर्ट|अदालत|न्यायालय|जमानत|फैसला') },
  { id: 'election', q: 'india election voting', words: w(/\b(election|poll|polls|voter|voting|ballot|bypoll)\w*/i, 'चुनाव|मतदान|वोट') },
  { id: 'politics', q: 'indian parliament government', words: w(/\b(cm|chief minister|minister|cabinet|assembly|bjp|samajwadi|congress|bsp|yogi|akhilesh|mla|mp)\b/i, 'मुख्यमंत्री|मंत्री|कैबिनेट|विधानसभा|भाजपा|सपा|बसपा|कांग्रेस|योगी|अखिलेश|विधायक|सांसद') },
  { id: 'exam', q: 'students writing exam', words: w(/\b(exam|board exam|result|topper|admit card|neet|jee|upsc|uppsc)\b/i, 'परीक्षा|रिजल्ट|परिणाम|टॉपर|प्रवेश पत्र') },
  { id: 'school', q: 'indian school children classroom', words: w(/\b(school|student|teacher|college|university|campus|education)\w*/i, 'स्कूल|विद्यालय|छात्र|शिक्षक|कॉलेज|विश्वविद्यालय|शिक्षा') },
  { id: 'health', q: 'hospital doctor patient', words: w(/\b(hospital|doctor|aiims|patient|health|medical|surgery|dengue|vaccine|disease)\w*/i, 'अस्पताल|डॉक्टर|मरीज|स्वास्थ्य|इलाज|बीमारी|डेंगू') },
  { id: 'rail', q: 'indian railway train station', words: w(/\b(train|railway|rail|station|vande bharat|express train)\w*/i, 'ट्रेन|रेलवे|रेल|स्टेशन|वंदे भारत') },
  { id: 'metro', q: 'metro train city', words: w(/\bmetro\b/i, 'मेट्रो') },
  { id: 'air', q: 'airport airplane', words: w(/\b(airport|flight|airline|aviation)\w*/i, 'एयरपोर्ट|हवाई|उड़ान|विमान') },
  { id: 'road', q: 'highway traffic india', words: w(/\b(expressway|highway|traffic|road|flyover|bridge|jam)\b/i, 'एक्सप्रेसवे|हाईवे|सड़क|जाम|पुल|फ्लाईओवर') },
  { id: 'fog', q: 'foggy winter morning', words: w(/\b(fog|foggy|cold wave|cold|winter|chill|frost)\b/i, 'कोहरा|कोहरे|ठंड|शीतलहर|सर्दी|गलन') },
  { id: 'rain', q: 'monsoon rain flood', words: w(/\b(rain|flood|monsoon|waterlogging|storm)\w*/i, 'बारिश|बाढ़|जलभराव|आंधी|तूफान') },
  { id: 'farm', q: 'indian farmer field crops', words: w(/\b(farmer|farm|crop|wheat|paddy|sugarcane|harvest|kisan|mandi|fertili[sz]er)\w*/i, 'किसान|फसल|गेहूं|धान|गन्ना|खेत|खेती|मंडी|खाद') },
  { id: 'cricket', q: 'cricket match stadium', words: w(/\b(cricket|ipl|t20|odi|test match|batter|bowler)\b/i, 'क्रिकेट|आईपीएल') },
  { id: 'sport', q: 'athlete sports medal', words: w(/\b(medal|games|athlete|wrestl\w*|boxing|hockey|football|kabaddi|olympic|championship|tournament)\b/i, 'पदक|खिलाड़ी|कुश्ती|हॉकी|फुटबॉल|कबड्डी|चैंपियनशिप|टूर्नामेंट') },
  { id: 'faith', q: 'hindu temple festival lights', words: w(/\b(temple|mandir|aarti|diwali|deepawali|deepotsav|kumbh|magh mela|ram|pilgrim\w*|devotee\w*|festival|holi|eid|mosque)\b/i, 'मंदिर|आरती|दीपावली|दीपोत्सव|कुंभ|माघ मेला|श्रद्धालु|त्योहार|होली|ईद|मस्जिद') },
  { id: 'industry', q: 'factory workers manufacturing', words: w(/\b(factory|industry|industrial|investment|msme|manufactur\w*|plant|jobs|employment|defence corridor)\b/i, 'उद्योग|निवेश|फैक्ट्री|रोजगार|नौकरी|कारखान') },
  { id: 'tech', q: 'technology startup drone', words: w(/\b(startup|drone|ai|tech|digital|data centre|data center|software|robot\w*)\b/i, 'स्टार्टअप|ड्रोन|तकनीक|डिजिटल|डेटा सेंटर') },
  { id: 'power', q: 'electricity power lines', words: w(/\b(electricity|power cut|power supply|solar|discom)\b/i, 'बिजली|सोलर') },
  { id: 'water', q: 'river ganga india', words: w(/\b(river|ganga|ganges|yamuna|gomti|pond|lake|drinking water)\b/i, 'नदी|गंगा|यमुना|गोमती|तालाब|पेयजल') },
  { id: 'wildlife', q: 'tiger forest wildlife', words: w(/\b(tiger|leopard|wildlife|forest|elephant|dudhwa|sanctuary)\b/i, 'बाघ|तेंदुआ|जंगल|वन्यजीव|हाथी|दुधवा') },
  { id: 'women', q: 'indian women group', words: w(/\b(women|woman|self-help group|girls?)\b/i, 'महिला|बेटी|बेटियां|स्वयं सहायता') },
  { id: 'market', q: 'indian market bazaar', words: w(/\b(market|shop|trader\w*|price|business|bazaar|gst)\b/i, 'बाजार|दुकान|व्यापारी|कारोबार|दाम') },
  { id: 'city', q: 'india city street', words: w(/\b(municipal|nagar nigam|smart city|development|project|scheme|yojana)\b/i, 'नगर निगम|विकास|परियोजना|योजना') },
];

function topicOf(title) {
  for (const t of TOPICS) if (t.words.test(title)) return t;
  return null;
}

module.exports = { TOPICS, topicOf };
