// Labels for the contributor pages and the readers' stories band, added to the shared labels in common.js.
Object.assign(T.en,{
 cH:'Write a news article',cLede:'Reporters and editors: write your news article here. The admin reads every article and it goes live on the site as soon as it is approved.',
 cCode:'Contributor code',cCodeHelp:'from the editor',cTitle:'Headline',cDistrict:'District',cPlace:'Town or village',opt:'(optional)',
 cBody:'The article',cBodyHelp:'Hindi or English, 200 to 300 words works best',cPhotos:'Photos',cPhotosHelp:'Up to 4 photos you took yourself. Add a short caption to each.',
 cAdd:'+ Add photos',cCaption:'Caption (what, where)',cRemove:'Remove photo',cName:'Your name',cNameHelp:'shown with the story',cContact:'Phone or email',cContactHelp:'only the editor sees this',
 cConsent:'This story is true to the best of my knowledge, the photos are my own, and Uttar Pradesh Story may edit and publish them.',
 cSend:'Send article for approval',cChoose:'Choose a district',cWorking:'Preparing photos…',cSending:'Sending your story…',
 cThanks:'Thank you! Your article has reached the admin. It will go live on the site once it is approved.',
 cFail:'Something went wrong. Please try again in a minute.',cClosed:'Story submissions are not open yet. Please try again later.',
 cPhotoBad:'One photo could not be read. Please try a different photo.',cFoot:'Stories appear only after the editor approves them. Your phone number or email is never published.',
 eCode:'Please enter the contributor code the editor gave you.',eTitle:'Please write a headline (at least 8 characters).',eDistrict:'Please choose the district.',
 eBody:'Please write a little more of the story (at least 80 characters).',eName:'Please write your name.',eContact:'Please give a 10-digit phone number or an email address.',
 eConsent:'Please tick the box to confirm.',eBusy:'Too many stories sent from here in the last hour. Please try again later.',
 rH:'Aapki kahani · Readers’ stories',rSub:'Sent in by people across UP',rBy:'By',rBadge:'News article',rMore:'Write for us',
 rNotFound:'This story is not available.',rNote:'Written by our reporter and checked by the editor before publishing.'
});
Object.assign(T.hi,{
 cH:'खबर लिखें',cLede:'रिपोर्टर और संपादक अपनी खबर यहां लिखें। एडमिन हर खबर पढ़ते हैं और मंज़ूरी मिलते ही यह साइट पर लाइव हो जाती है।',
 cCode:'योगदानकर्ता कोड',cCodeHelp:'संपादक से मिला',cTitle:'शीर्षक',cDistrict:'जिला',cPlace:'कस्बा या गांव',opt:'(वैकल्पिक)',
 cBody:'आपकी खबर',cBodyHelp:'हिंदी या अंग्रेज़ी, 200 से 300 शब्द सबसे अच्छे',cPhotos:'तस्वीरें',cPhotosHelp:'खुद खींची गई अधिकतम 4 तस्वीरें। हर तस्वीर के साथ छोटा कैप्शन लिखें।',
 cAdd:'+ तस्वीरें जोड़ें',cCaption:'कैप्शन (क्या, कहां)',cRemove:'तस्वीर हटाएं',cName:'आपका नाम',cNameHelp:'खबर के साथ दिखेगा',cContact:'फ़ोन या ईमेल',cContactHelp:'सिर्फ संपादक देखेंगे',
 cConsent:'मेरी जानकारी में यह खबर सच है, तस्वीरें मेरी अपनी हैं, और Uttar Pradesh Story इन्हें संपादित करके प्रकाशित कर सकता है।',
 cSend:'मंज़ूरी के लिए भेजें',cChoose:'जिला चुनें',cWorking:'तस्वीरें तैयार हो रही हैं…',cSending:'आपकी खबर भेजी जा रही है…',
 cThanks:'धन्यवाद! आपकी खबर एडमिन तक पहुंच गई है। मंज़ूरी मिलते ही यह साइट पर लाइव होगी।',
 cFail:'कुछ गड़बड़ हो गई। कृपया एक मिनट बाद फिर कोशिश करें।',cClosed:'अभी खबरें भेजना शुरू नहीं हुआ है। कृपया बाद में कोशिश करें।',
 cPhotoBad:'एक तस्वीर पढ़ी नहीं जा सकी। कृपया दूसरी तस्वीर चुनें।',cFoot:'खबरें संपादक की मंज़ूरी के बाद ही दिखती हैं। आपका फ़ोन नंबर या ईमेल कभी प्रकाशित नहीं होता।',
 eCode:'कृपया संपादक से मिला योगदानकर्ता कोड डालें।',eTitle:'कृपया शीर्षक लिखें (कम से कम 8 अक्षर)।',eDistrict:'कृपया जिला चुनें।',
 eBody:'कृपया खबर थोड़ी और विस्तार से लिखें (कम से कम 80 अक्षर)।',eName:'कृपया अपना नाम लिखें।',eContact:'कृपया 10 अंकों का फ़ोन नंबर या ईमेल लिखें।',
 eConsent:'पुष्टि के लिए कृपया बॉक्स पर टिक करें।',eBusy:'पिछले एक घंटे में यहां से बहुत सी खबरें भेजी गई हैं। कृपया बाद में कोशिश करें।',
 rH:'आपकी कहानी',rSub:'पूरे यूपी से पाठकों की भेजी खबरें',rBy:'लेखक:',rBadge:'खबर',rMore:'हमारे लिए लिखें',
 rNotFound:'यह खबर उपलब्ध नहीं है।',rNote:'यह खबर हमारे रिपोर्टर ने लिखी है और प्रकाशन से पहले संपादक ने इसे जांचा है।'
});
// Helpers for an approved reader's story.
const rHref=s=>`/contributed?id=${encodeURIComponent(s.id)}&lang=${lang}`;
const rImg=(s,n)=>`/api/image?id=${encodeURIComponent(s.id)}-${n}`;
const rPlace=s=>[s.place,dn(s)].filter(Boolean).join(', ');
