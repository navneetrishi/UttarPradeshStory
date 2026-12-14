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

const LOOKUP = [];
for (const [division, list] of Object.entries(DIVISIONS)) {
  for (const entry of list) {
    const [district, ...aliases] = entry.split('|');
    for (const name of [district, ...aliases]) LOOKUP.push({ name, district, division });
  }
}
// Longer names first so "Kanpur Dehat" wins over "Kanpur".
LOOKUP.sort((a, b) => b.name.length - a.name.length);
const RX = LOOKUP.map((l) => ({ ...l, rx: new RegExp(`\\b${l.name.replace(/ /g, '\\s+')}\\b`, 'i') }));

function findDistrict(text) {
  for (const l of RX) if (l.rx.test(text)) return { district: l.district, division: l.division };
  return null;
}

const DISTRICT_COUNT = LOOKUP.filter((l, i, a) => a.findIndex((x) => x.district === l.district) === i).length;

module.exports = { DIVISIONS, findDistrict, DISTRICT_COUNT };
