// All 75 districts of Uttar Pradesh, grouped by their 18 divisions.
// Extra names (old names, big towns) after the district point to that district.
const DIVISIONS = {
  Agra: ['Agra', 'Firozabad', 'Mainpuri', 'Mathura|Vrindavan'],
  Aligarh: ['Aligarh', 'Etah', 'Hathras', 'Kasganj'],
  Ayodhya: ['Ayodhya|Faizabad', 'Ambedkar Nagar', 'Amethi', 'Barabanki', 'Sultanpur'],
  Azamgarh: ['Azamgarh', 'Ballia', 'Mau'],
  Bareilly: ['Bareilly', 'Budaun|Badaun', 'Pilibhit', 'Shahjahanpur'],
  Basti: ['Basti', 'Sant Kabir Nagar', 'Siddharthnagar|Siddharth Nagar'],
  Chitrakoot: ['Banda', 'Chitrakoot', 'Hamirpur', 'Mahoba'],
  Devipatan: ['Gonda', 'Bahraich', 'Balrampur', 'Shravasti'],
  Gorakhpur: ['Gorakhpur', 'Deoria', 'Kushinagar', 'Maharajganj'],
  Jhansi: ['Jhansi', 'Jalaun|Orai', 'Lalitpur'],
  Kanpur: ['Kanpur Nagar|Kanpur', 'Kanpur Dehat', 'Auraiya', 'Etawah', 'Farrukhabad', 'Kannauj'],
  Lucknow: ['Lucknow', 'Hardoi', 'Lakhimpur Kheri|Lakhimpur|Kheri', 'Raebareli|Rae Bareli', 'Sitapur', 'Unnao'],
  Meerut: ['Meerut', 'Baghpat', 'Bulandshahr', 'Gautam Buddh Nagar|Noida|Greater Noida|Jewar', 'Ghaziabad', 'Hapur'],
  Mirzapur: ['Mirzapur', 'Bhadohi|Sant Ravidas Nagar', 'Sonbhadra'],
  Moradabad: ['Moradabad', 'Bijnor', 'Amroha', 'Rampur', 'Sambhal'],
  Prayagraj: ['Prayagraj|Allahabad|Sangam', 'Fatehpur', 'Kaushambi', 'Pratapgarh'],
  Saharanpur: ['Saharanpur', 'Muzaffarnagar', 'Shamli'],
  Varanasi: ['Varanasi|Kashi|Banaras', 'Chandauli', 'Ghazipur', 'Jaunpur'],
};

// Hindi names, first one is the display name; the rest are other spellings and towns.
const HINDI = {
  Agra: 'आगरा', Firozabad: 'फिरोजाबाद|फ़िरोज़ाबाद', Mainpuri: 'मैनपुरी', Mathura: 'मथुरा|वृंदावन',
  Aligarh: 'अलीगढ़', Etah: 'एटा', Hathras: 'हाथरस', Kasganj: 'कासगंज',
  Ayodhya: 'अयोध्या|फैजाबाद|फ़ैज़ाबाद', 'Ambedkar Nagar': 'अंबेडकर नगर|अंबेडकरनगर', Amethi: 'अमेठी', Barabanki: 'बाराबंकी', Sultanpur: 'सुल्तानपुर',
  Azamgarh: 'आजमगढ़|आज़मगढ़', Ballia: 'बलिया', Mau: 'मऊ',
  Bareilly: 'बरेली', Budaun: 'बदायूं|बदायूँ', Pilibhit: 'पीलीभीत', Shahjahanpur: 'शाहजहांपुर|शाहजहाँपुर',
  Basti: 'बस्ती', 'Sant Kabir Nagar': 'संत कबीर नगर|संतकबीरनगर', Siddharthnagar: 'सिद्धार्थनगर|सिद्धार्थ नगर',
  Banda: 'बांदा', Chitrakoot: 'चित्रकूट', Hamirpur: 'हमीरपुर', Mahoba: 'महोबा',
  Gonda: 'गोंडा', Bahraich: 'बहराइच', Balrampur: 'बलरामपुर', Shravasti: 'श्रावस्ती',
  Gorakhpur: 'गोरखपुर', Deoria: 'देवरिया', Kushinagar: 'कुशीनगर', Maharajganj: 'महराजगंज|महाराजगंज',
  Jhansi: 'झांसी|झाँसी', Jalaun: 'जालौन|उरई', Lalitpur: 'ललितपुर',
  'Kanpur Nagar': 'कानपुर', 'Kanpur Dehat': 'कानपुर देहात', Auraiya: 'औरैया', Etawah: 'इटावा', Farrukhabad: 'फर्रुखाबाद|फ़र्रुख़ाबाद', Kannauj: 'कन्नौज',
  Lucknow: 'लखनऊ', Hardoi: 'हरदोई', 'Lakhimpur Kheri': 'लखीमपुर खीरी|लखीमपुर', Raebareli: 'रायबरेली', Sitapur: 'सीतापुर', Unnao: 'उन्नाव',
  Meerut: 'मेरठ', Baghpat: 'बागपत', Bulandshahr: 'बुलंदशहर', 'Gautam Buddh Nagar': 'गौतमबुद्ध नगर|गौतम बुद्ध नगर|नोएडा|ग्रेटर नोएडा|जेवर', Ghaziabad: 'गाजियाबाद|ग़ाज़ियाबाद', Hapur: 'हापुड़',
  Mirzapur: 'मिर्जापुर|मिर्ज़ापुर', Bhadohi: 'भदोही', Sonbhadra: 'सोनभद्र',
  Moradabad: 'मुरादाबाद', Bijnor: 'बिजनौर', Amroha: 'अमरोहा', Rampur: 'रामपुर', Sambhal: 'संभल',
  Prayagraj: 'प्रयागराज|इलाहाबाद|संगम', Fatehpur: 'फतेहपुर', Kaushambi: 'कौशांबी', Pratapgarh: 'प्रतापगढ़',
  Saharanpur: 'सहारनपुर', Muzaffarnagar: 'मुजफ्फरनगर|मुज़फ़्फ़रनगर', Shamli: 'शामली',
  Varanasi: 'वाराणसी|काशी|बनारस', Chandauli: 'चंदौली', Ghazipur: 'गाजीपुर|ग़ाज़ीपुर', Jaunpur: 'जौनपुर',
};
const DIVISION_HI = { Devipatan: 'देवीपाटन', State: 'उत्तर प्रदेश' };
const hiName = (district) => (HINDI[district] || (district === 'Uttar Pradesh' ? 'उत्तर प्रदेश' : district)).split('|')[0];
const hiDivision = (division) => DIVISION_HI[division] || hiName(division === 'Kanpur' ? 'Kanpur Nagar' : division);

const LOOKUP = [];
for (const [division, list] of Object.entries(DIVISIONS)) {
  for (const entry of list) {
    const [district, ...aliases] = entry.split('|');
    const hindi = (HINDI[district] || '').split('|').filter(Boolean);
    for (const name of [district, ...aliases, ...hindi]) LOOKUP.push({ name, district, division });
  }
}
// Longer names first so "Kanpur Dehat" wins over "Kanpur".
LOOKUP.sort((a, b) => b.name.length - a.name.length);
// \b doesn't work for Devanagari, so Hindi names are bounded by "not a Devanagari character".
const DEV = '\\u0900-\\u097F';
const RX = LOOKUP.map((l) => {
  const body = l.name.replace(/ /g, '\\s+');
  const rx = /[\u0900-\u097F]/.test(l.name) ? new RegExp(`(?<![${DEV}])${body}(?![${DEV}])`) : new RegExp(`\\b${body}\\b`, 'i');
  return { ...l, rx };
});

function findDistrict(text) {
  for (const l of RX) if (l.rx.test(text)) return { district: l.district, division: l.division };
  return null;
}

const DISTRICT_COUNT = LOOKUP.filter((l, i, a) => a.findIndex((x) => x.district === l.district) === i).length;

module.exports = { DIVISIONS, findDistrict, DISTRICT_COUNT, HINDI, hiName, hiDivision };
