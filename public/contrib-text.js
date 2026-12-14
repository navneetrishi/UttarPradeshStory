// Labels for the contributor pages and the readers' stories band, added to the shared labels in common.js.
Object.assign(T.en,{
 cH:'Send your story',cLede:'Tell us what is happening in your district. Every story is read by our editor before it appears on the site.',
 cCode:'Contributor code',cCodeHelp:'from the editor',cTitle:'Headline',cDistrict:'District',cPlace:'Town or village',opt:'(optional)',
 cBody:'Your story',cBodyHelp:'Hindi or English, as you like',cPhotos:'Photos',cPhotosHelp:'Up to 4 photos you took yourself. Add a short caption to each.',
 cAdd:'+ Add photos',cCaption:'Caption (what, where)',cRemove:'Remove photo',cName:'Your name',cNameHelp:'shown with the story',cContact:'Phone or email',cContactHelp:'only the editor sees this',
 cConsent:'This story is true to the best of my knowledge, the photos are my own, and Uttar Pradesh Story may edit and publish them.',
 cSend:'Send story',cChoose:'Choose a district',cWorking:'Preparing photos…',cSending:'Sending your story…',
 cThanks:'Thank you! Your story has reached the editor. It will appear on the site once it is approved.',
 cFail:'Something went wrong. Please try again in a minute.',cClosed:'Story submissions are not open yet. Please try again later.',
 cPhotoBad:'One photo could not be read. Please try a different photo.',cFoot:'Stories appear only after the editor approves them. Your phone number or email is never published.',
 eCode:'Please enter the contributor code the editor gave you.',eTitle:'Please write a headline (at least 8 characters).',eDistrict:'Please choose the district.',
 eBody:'Please write a little more of the story (at least 80 characters).',eName:'Please write your name.',eContact:'Please give a 10-digit phone number or an email address.',
 eConsent:'Please tick the box to confirm.',eBusy:'Too many stories sent from here in the last hour. Please try again later.',
 rH:'Aapki kahani · Readers’ stories',rSub:'Sent in by people across UP',rBy:'By',rBadge:'Reader’s story',rMore:'Send your story',
 rNotFound:'This story is not available.',rNote:'This story was sent in by a reader and checked by our editor before publishing.'
});
Object.assign(T.hi,{
 cH:'अपनी खबर भेजें',cLede:'बताइए आपके जिले में क्या हो रहा है। हर खबर साइट पर आने से पहले हमारे संपादक पढ़ते हैं।',
 cCode:'योगदानकर्ता कोड',cCodeHelp:'संपादक से मिला',cTitle:'शीर्षक',cDistrict:'जिला',cPlace:'कस्बा या गांव',opt:'(वैकल्पिक)',
 cBody:'आपकी खबर',cBodyHelp:'हिंदी या अंग्रेज़ी, जैसे चाहें',cPhotos:'तस्वीरें',cPhotosHelp:'खुद खींची गई अधिकतम 4 तस्वीरें। हर तस्वीर के साथ छोटा कैप्शन लिखें।',
 cAdd:'+ तस्वीरें जोड़ें',cCaption:'कैप्शन (क्या, कहां)',cRemove:'तस्वीर हटाएं',cName:'आपका नाम',cNameHelp:'खबर के साथ दिखेगा',cContact:'फ़ोन या ईमेल',cContactHelp:'सिर्फ संपादक देखेंगे',
 cConsent:'मेरी जानकारी में यह खबर सच है, तस्वीरें मेरी अपनी हैं, और Uttar Pradesh Story इन्हें संपादित करके प्रकाशित कर सकता है।',
 cSend:'खबर भेजें',cChoose:'जिला चुनें',cWorking:'तस्वीरें तैयार हो रही हैं…',cSending:'आपकी खबर भेजी जा रही है…',
 cThanks:'धन्यवाद! आपकी खबर संपादक तक पहुंच गई है। मंज़ूरी मिलते ही यह साइट पर दिखेगी।',
 cFail:'कुछ गड़बड़ हो गई। कृपया एक मिनट बाद फिर कोशिश करें।',cClosed:'अभी खबरें भेजना शुरू नहीं हुआ है। कृपया बाद में कोशिश करें।',
 cPhotoBad:'एक तस्वीर पढ़ी नहीं जा सकी। कृपया दूसरी तस्वीर चुनें।',cFoot:'खबरें संपादक की मंज़ूरी के बाद ही दिखती हैं। आपका फ़ोन नंबर या ईमेल कभी प्रकाशित नहीं होता।',
 eCode:'कृपया संपादक से मिला योगदानकर्ता कोड डालें।',eTitle:'कृपया शीर्षक लिखें (कम से कम 8 अक्षर)।',eDistrict:'कृपया जिला चुनें।',
 eBody:'कृपया खबर थोड़ी और विस्तार से लिखें (कम से कम 80 अक्षर)।',eName:'कृपया अपना नाम लिखें।',eContact:'कृपया 10 अंकों का फ़ोन नंबर या ईमेल लिखें।',
 eConsent:'पुष्टि के लिए कृपया बॉक्स पर टिक करें।',eBusy:'पिछले एक घंटे में यहां से बहुत सी खबरें भेजी गई हैं। कृपया बाद में कोशिश करें।',
 rH:'आपकी कहानी',rSub:'पूरे यूपी से पाठकों की भेजी खबरें',rBy:'लेखक:',rBadge:'पाठक की खबर',rMore:'अपनी खबर भेजें',
 rNotFound:'यह खबर उपलब्ध नहीं है।',rNote:'यह खबर एक पाठक ने भेजी है और प्रकाशन से पहले हमारे संपादक ने इसे जांचा है।'
});
// Helpers for an approved reader's story.
const rHref=s=>`/contributed?id=${encodeURIComponent(s.id)}&lang=${lang}`;
const rImg=(s,n)=>`/api/image?id=${encodeURIComponent(s.id)}-${n}`;
const rPlace=s=>[s.place,dn(s)].filter(Boolean).join(', ');
