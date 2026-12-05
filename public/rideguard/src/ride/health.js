// RideGuard vehicle health: simulated sensor data for the 17 monitored parts, with built-in text in
// English and Tamil (full sentences) plus part / status / urgency words in Hindi, Telugu, Malayalam and
// Kannada. Anything else (cause, advice, other wording) comes from the AI helper when a key is set.
// Pure logic: no DOM, no WebGL. The scooter groups in src/models/scooter.js use the same English labels.

export const LANGS = [
  { code: 'en', name: 'English', native: 'English', bcp: 'en-IN' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', bcp: 'ta-IN' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', bcp: 'hi-IN' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', bcp: 'te-IN' },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം', bcp: 'ml-IN' },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', bcp: 'kn-IN' },
];

export const STATUS_COL = { ok: [0.25, 1.0, 0.45], warn: [1.0, 0.8, 0.2], fault: [1.0, 0.25, 0.22] };
export const SEVERITY = { ok: 0, warn: 1, fault: 2 };
const URG_RANK = { ride: 0, soon: 1, stop: 2 };

// words used by the templates (all six languages)
export const WORDS = {
  ok: { en: 'OK', ta: 'சரி', hi: 'ठीक है', te: 'బాగుంది', ml: 'കുഴപ്പമില്ല', kn: 'ಸರಿಯಾಗಿದೆ' },
  warn: { en: 'Check soon', ta: 'கவனிக்கணும்', hi: 'जल्द जांचें', te: 'త్వరలో చూడండి', ml: 'ഉടൻ പരിശോധിക്കുക', kn: 'ಶೀಘ್ರ ಪರಿಶೀಲಿಸಿ' },
  fault: { en: 'Problem', ta: 'பிரச்சனை', hi: 'समस्या', te: 'సమస్య', ml: 'പ്രശ്നം', kn: 'ಸಮಸ್ಯೆ' },
  ride: { en: 'Safe to ride', ta: 'ஓட்டலாம்', hi: 'चला सकते हैं', te: 'నడపవచ్చు', ml: 'ഓടിക്കാം', kn: 'ಓಡಿಸಬಹುದು' },
  soon: { en: 'Service soon', ta: 'சீக்கிரம் சர்வீஸ்', hi: 'जल्द सर्विस कराएं', te: 'త్వరలో సర్వీస్ చేయించండి', ml: 'ഉടൻ സർവീസ് ചെയ്യുക', kn: 'ಶೀಘ್ರ ಸರ್ವೀಸ್ ಮಾಡಿಸಿ' },
  stop: { en: 'Do not ride', ta: 'ஓட்ட வேண்டாம்', hi: 'न चलाएं', te: 'నడపవద్దు', ml: 'ഓടിക്കരുത്', kn: 'ಓಡಿಸಬೇಡಿ' },
  what: { en: 'What is wrong', ta: 'என்ன பிரச்சனை', hi: 'क्या समस्या है', te: 'ఏమి సమస్య', ml: 'എന്താണ് പ്രശ്നം', kn: 'ಏನು ಸಮಸ್ಯೆ' },
  why: { en: 'Why', ta: 'ஏன்', hi: 'क्यों', te: 'ఎందుకు', ml: 'എന്തുകൊണ്ട്', kn: 'ಯಾಕೆ' },
  todo: { en: 'What to do', ta: 'என்ன செய்யணும்', hi: 'क्या करें', te: 'ఏం చేయాలి', ml: 'എന്ത് ചെയ്യണം', kn: 'ಏನು ಮಾಡಬೇಕು' },
  safety: { en: 'Ride safety', ta: 'பயண பாதுகாப்பு', hi: 'सवारी सुरक्षा', te: 'ప్రయాణ భద్రత', ml: 'യാത്രാ സുരക്ഷ', kn: 'ಸವಾರಿ ಸುರಕ್ಷತೆ' },
  noIssue: { en: 'No issue detected.', ta: 'எந்த பிரச்சனையும் இல்லை.', hi: 'कोई समस्या नहीं पाई गई।', te: 'ఎలాంటి సమస్య లేదు.', ml: 'പ്രശ്നമൊന്നും കണ്ടെത്തിയില്ല.', kn: 'ಯಾವುದೇ ಸಮಸ್ಯೆ ಕಂಡುಬಂದಿಲ್ಲ.' },
  nothingTodo: { en: 'No repair needed; keep regular service checks.', ta: 'உடனடி பழுது தேவையில்லை; வழக்கமான சர்வீஸ் தொடரவும்.', hi: 'मरम्मत की जरूरत नहीं; नियमित जांच जारी रखें।', te: 'మరమ్మతు అవసరం లేదు; సాధారణ సర్వీస్ కొనసాగించండి.', ml: 'അറ്റകുറ്റപ്പണി ആവശ്യമില്ല; സാധാരണ സർവീസ് തുടരുക.', kn: 'ದುರಸ್ತಿ ಅಗತ್ಯವಿಲ್ಲ; ನಿಯಮಿತ ತಪಾಸಣೆ ಮುಂದುವರಿಸಿ.' },
  rideDetail: { en: 'Safe to ride.', ta: 'வண்டியை பாதுகாப்பாக ஓட்டலாம்.', hi: 'चलाना सुरक्षित है।', te: 'నడపడం సురక్షితం.', ml: 'ഓടിക്കാൻ സുരക്ഷിതമാണ്.', kn: 'ಓಡಿಸಲು ಸುರಕ್ಷಿತವಾಗಿದೆ.' },
  soonDetail: { en: 'Safe for short rides; service this part soon.', ta: 'கவனமாக ஓட்டலாம்; விரைவில் சர்வீஸ் செய்யுங்கள்.', hi: 'छोटी सवारी ठीक है; जल्द सर्विस कराएं।', te: 'చిన్న ప్రయాణాలకు పర్వాలేదు; త్వరలో సర్వీస్ చేయించండి.', ml: 'ചെറിയ യാത്രയ്ക്ക് കുഴപ്പമില്ല; ഉടൻ സർവീസ് ചെയ്യുക.', kn: 'ಸಣ್ಣ ಸವಾರಿಗೆ ಸುರಕ್ಷಿತ; ಶೀಘ್ರ ಸರ್ವೀಸ್ ಮಾಡಿಸಿ.' },
  stopDetail: { en: 'Do not ride until this problem is fixed.', ta: 'சரி செய்யும் வரை வண்டியை ஓட்ட வேண்டாம்.', hi: 'समस्या ठीक होने तक न चलाएं।', te: 'సమస్య సరిచేసే వరకు నడపవద్దు.', ml: 'പ്രശ്നം പരിഹരിക്കുന്നതുവരെ ഓടിക്കരുത്.', kn: 'ಸಮಸ್ಯೆ ಸರಿಪಡಿಸುವವರೆಗೆ ಓಡಿಸಬೇಡಿ.' },
  allOk: { en: 'Everything looks fine.', ta: 'எல்லாம் சரியாக உள்ளது.', hi: 'सब कुछ ठीक है।', te: 'అన్నీ బాగున్నాయి.', ml: 'എല്ലാം ശരിയാണ്.', kn: 'ಎಲ್ಲವೂ ಸರಿಯಾಗಿದೆ.' },
};

// P(id, label, group, names, en, ta, keywords)
//  en: [ok, [issue, cause, action, urgency] warn, [..] fault]   ta: [ok, [issue, action] warn, [issue, action] fault]
const P = (id, label, group, names, en, ta, kw) => ({ id, label, group, names, en, ta, kw });
export const PARTS = [
  P('headlight', 'Headlight', 'light', { en: 'Headlight', ta: 'முன் விளக்கு', hi: 'हेडलाइट', te: 'హెడ్‌లైట్', ml: 'ഹെഡ്‌ലൈറ്റ്', kn: 'ಹೆಡ್‌ಲೈಟ್' },
    ['Headlight is bright.', ['Headlight is dim.', 'The bulb is getting old.', 'Change the bulb at your next service.', 'soon'], ['Headlight is not working.', 'The bulb has burnt out.', 'Do not ride at night. Change the bulb today.', 'stop']],
    ['முன் விளக்கு நன்றாக எரிகிறது.', ['முன் விளக்கு மங்கலாக எரிகிறது.', 'அடுத்த சர்வீஸில் பல்பை மாற்றுங்கள்.'], ['முன் விளக்கு எரியவில்லை.', 'இரவில் ஓட்ட வேண்டாம். இன்றே பல்பை மாற்றுங்கள்.']],
    ['headlight', 'head light', 'front light', 'முன் விளக்கு', 'हेडलाइट', 'आगे की लाइट', 'హెడ్‌లైట్', 'ഹെഡ്‌ലൈറ്റ്', 'ಹೆಡ್‌ಲೈಟ್']),
  P('taillight', 'Tail light', 'light', { en: 'Tail light', ta: 'பின் விளக்கு', hi: 'टेल लाइट', te: 'టెయిల్ లైట్', ml: 'ടെയിൽ ലൈറ്റ്', kn: 'ಟೇಲ್ ಲೈಟ್' },
    ['Tail light is working.', ['Tail light flickers.', 'A loose wire.', 'Get the wire checked soon.', 'soon'], ['Tail light is not working.', 'The bulb has failed.', 'Vehicles behind cannot see you. Change the bulb before riding at night.', 'stop']],
    ['பின் விளக்கு சரியாக வேலை செய்கிறது.', ['பின் விளக்கு மின்னுகிறது.', 'வயரை சீக்கிரம் சரி பார்க்கவும்.'], ['பின் விளக்கு எரியவில்லை.', 'பின்னால் வரும் வண்டிகளுக்கு நீங்கள் தெரிய மாட்டீர்கள். இரவில் ஓட்டும் முன் பல்பை மாற்றுங்கள்.']],
    ['tail light', 'taillight', 'back light', 'rear light', 'brake light', 'பின் விளக்கு', 'பின்னாடி விளக்கு', 'टेल लाइट', 'पीछे की लाइट', 'టెయిల్ లైట్', 'ടെയിൽ ലൈറ്റ്', 'ಟೇಲ್ ಲೈಟ್']),
  P('indicatorL', 'Left indicator', 'light', { en: 'Left indicator', ta: 'இடது இண்டிகேட்டர்', hi: 'बायां इंडिकेटर', te: 'ఎడమ ఇండికేటర్', ml: 'ഇടത് ഇൻഡിക്കേറ്റർ', kn: 'ಎಡ ಇಂಡಿಕೇಟರ್' },
    ['Left indicator is blinking fine.', ['Left indicator blinks fast.', 'The bulb is weak.', 'Change the bulb soon.', 'soon'], ['Left indicator is not working.', 'The bulb has burnt out.', 'Use hand signals. Change the bulb today.', 'stop']],
    ['இடது இண்டிகேட்டர் சரியாக ஒளிர்கிறது.', ['இடது இண்டிகேட்டர் வேகமாக ஒளிர்கிறது.', 'சீக்கிரம் பல்பை மாற்றுங்கள்.'], ['இடது இண்டிகேட்டர் வேலை செய்யவில்லை.', 'கை சிக்னல் காட்டுங்கள். இன்றே பல்பை மாற்றுங்கள்.']],
    ['left indicator', 'left signal', 'இடது இண்டிகேட்டர்', 'बायां इंडिकेटर', 'बाएं इंडिकेटर', 'ఎడమ ఇండికేటర్', 'ഇടത് ഇൻഡിക്കേറ്റർ', 'ಎಡ ಇಂಡಿಕೇಟರ್']),
  P('indicatorR', 'Right indicator', 'light', { en: 'Right indicator', ta: 'வலது இண்டிகேட்டர்', hi: 'दायां इंडिकेटर', te: 'కుడి ఇండికేటర్', ml: 'വലത് ഇൻഡിക്കേറ്റർ', kn: 'ಬಲ ಇಂಡಿಕೇಟರ್' },
    ['Right indicator is blinking fine.', ['Right indicator blinks fast.', 'The bulb is weak.', 'Change the bulb soon.', 'soon'], ['Right indicator is not working.', 'The bulb has burnt out.', 'Use hand signals. Change the bulb today.', 'stop']],
    ['வலது இண்டிகேட்டர் சரியாக ஒளிர்கிறது.', ['வலது இண்டிகேட்டர் வேகமாக ஒளிர்கிறது.', 'சீக்கிரம் பல்பை மாற்றுங்கள்.'], ['வலது இண்டிகேட்டர் வேலை செய்யவில்லை.', 'கை சிக்னல் காட்டுங்கள். இன்றே பல்பை மாற்றுங்கள்.']],
    ['right indicator', 'right signal', 'வலது இண்டிகேட்டர்', 'दायां इंडिकेटर', 'दाएं इंडिकेटर', 'కుడి ఇండికేటర్', 'വലത് ഇൻഡിക്കേറ്റർ', 'ಬಲ ಇಂಡಿಕೇಟರ್']),
  P('tyreFront', 'Front tyre', 'tyre', { en: 'Front tyre', ta: 'முன் டயர்', hi: 'आगे का टायर', te: 'ముందు టైర్', ml: 'മുൻ ടയർ', kn: 'ಮುಂಭಾಗದ ಟೈರ್' },
    ['Front tyre air is good, 29 psi.', ['Front tyre air is low, 24 psi.', 'Air slowly leaks out over time.', 'Fill air at a petrol bunk today.', 'soon'], ['Front tyre is flat.', 'A puncture.', 'Do not ride. Get the puncture fixed.', 'stop']],
    ['முன் டயரில் காற்று சரியாக உள்ளது, 29 psi.', ['முன் டயரில் காற்று குறைவு, 24 psi.', 'இன்றே பெட்ரோல் பங்கில் காற்று நிரப்புங்கள்.'], ['முன் டயர் பஞ்சர் ஆகியுள்ளது.', 'ஓட்ட வேண்டாம். பஞ்சர் ஒட்டுங்கள்.']],
    ['front tyre', 'front tire', 'முன் டயர்', 'आगे का टायर', 'ముందు టైర్', 'മുൻ ടയർ', 'ಮುಂಭಾಗದ ಟೈರ್']),
  P('tyreRear', 'Rear tyre', 'tyre', { en: 'Rear tyre', ta: 'பின் டயர்', hi: 'पीछे का टायर', te: 'వెనుక టైర్', ml: 'പിൻ ടയർ', kn: 'ಹಿಂಭಾಗದ ಟೈರ್' },
    ['Rear tyre air is good, 32 psi.', ['Rear tyre air is low, 24 psi.', 'Air slowly leaks out over time.', 'Fill air to 32 psi at a petrol bunk today.', 'soon'], ['Rear tyre is flat.', 'A puncture.', 'Do not ride. Get the puncture fixed.', 'stop']],
    ['பின் டயரில் காற்று சரியாக உள்ளது, 32 psi.', ['பின் டயரில் காற்று குறைவு, 24 psi.', 'இன்றே பெட்ரோல் பங்கில் 32 psi வரை காற்று நிரப்புங்கள்.'], ['பின் டயர் பஞ்சர் ஆகியுள்ளது.', 'ஓட்ட வேண்டாம். பஞ்சர் ஒட்டுங்கள்.']],
    ['rear tyre', 'rear tire', 'back tyre', 'back tire', 'பின் டயர்', 'पीछे का टायर', 'వెనుక టైర్', 'പിൻ ടയർ', 'ಹಿಂಭಾಗದ ಟೈರ್']),
  P('brakeFront', 'Front brake', 'brake', { en: 'Front brake', ta: 'முன் பிரேக்', hi: 'आगे का ब्रेक', te: 'ముందు బ్రేక్', ml: 'മുൻ ബ്രേക്ക്', kn: 'ಮುಂಭಾಗದ ಬ್ರೇಕ್' },
    ['Front brake is strong, pads 72 percent.', ['Front brake pads are wearing thin.', 'Normal use over many kilometres.', 'Change the brake pads at your next service.', 'soon'], ['Front brake is weak.', 'Brake pads are finished.', 'Do not ride. Change the brake pads now.', 'stop']],
    ['முன் பிரேக் உறுதியாக உள்ளது, பேட்கள் 72 சதவீதம்.', ['முன் பிரேக் பேட்கள் தேய்ந்து வருகின்றன.', 'அடுத்த சர்வீஸில் பிரேக் பேட்களை மாற்றுங்கள்.'], ['முன் பிரேக் பலவீனமாக உள்ளது.', 'ஓட்ட வேண்டாம். உடனே பிரேக் பேட்களை மாற்றுங்கள்.']],
    ['front brake', 'முன் பிரேக்', 'आगे का ब्रेक', 'ముందు బ్రేక్', 'മുൻ ബ്രേക്ക്', 'ಮುಂಭಾಗದ ಬ್ರೇಕ್']),
  P('brakeRear', 'Rear brake', 'brake', { en: 'Rear brake', ta: 'பின் பிரேக்', hi: 'पीछे का ब्रेक', te: 'వెనుక బ్రేక్', ml: 'പിൻ ബ്രേക്ക്', kn: 'ಹಿಂಭಾಗದ ಬ್ರೇಕ್' },
    ['Rear brake is strong.', ['Rear brake feels loose.', 'The brake shoe is wearing out.', 'Get the brake tightened soon.', 'soon'], ['Rear brake is not holding.', 'Brake shoes are finished.', 'Do not ride. Get the brake fixed now.', 'stop']],
    ['பின் பிரேக் உறுதியாக உள்ளது.', ['பின் பிரேக் தளர்வாக உள்ளது.', 'சீக்கிரம் பிரேக்கை இறுக்கி சரி செய்யுங்கள்.'], ['பின் பிரேக் பிடிக்கவில்லை.', 'ஓட்ட வேண்டாம். உடனே பிரேக்கை சரி செய்யுங்கள்.']],
    ['rear brake', 'back brake', 'பின் பிரேக்', 'पीछे का ब्रेक', 'వెనుక బ్రేక్', 'പിൻ ബ്രേക്ക്', 'ಹಿಂಭಾಗದ ಬ್ರೇಕ್']),
  P('battery', 'Battery', 'battery', { en: 'Battery', ta: 'பேட்டரி', hi: 'बैटरी', te: 'బ్యాటరీ', ml: 'ബാറ്ററി', kn: 'ಬ್ಯಾಟರಿ' },
    ['Battery is full, 12.6 volts.', ['Battery is getting weak, 11.9 volts.', 'The battery is old.', 'Get the battery tested at your next service.', 'soon'], ['Battery is dead.', 'The battery cannot hold charge.', 'The scooter may not start. Replace the battery.', 'stop']],
    ['பேட்டரி முழுதாக உள்ளது, 12.6 வோல்ட்.', ['பேட்டரி பலவீனமாகிறது, 11.9 வோல்ட்.', 'அடுத்த சர்வீஸில் பேட்டரியை சோதியுங்கள்.'], ['பேட்டரி செயலிழந்துவிட்டது.', 'வண்டி ஸ்டார்ட் ஆகாமல் போகலாம். பேட்டரியை மாற்றுங்கள்.']],
    ['battery', 'பேட்டரி', 'बैटरी', 'బ్యాటరీ', 'ബാറ്ററി', 'ಬ್ಯಾಟರಿ']),
  P('engine', 'Engine', 'engine', { en: 'Engine', ta: 'இன்ஜின்', hi: 'इंजन', te: 'ఇంజిన్', ml: 'എൻജിൻ', kn: 'ಎಂಜಿನ್' },
    ['Engine is running well, 78 degrees.', ['Engine is running hot, 98 degrees.', 'Long ride in traffic or low oil.', 'Let it cool and check the oil.', 'soon'], ['Engine is overheating.', 'Very low oil or a cooling problem.', 'Stop and switch off. Call a mechanic.', 'stop']],
    ['இன்ஜின் நன்றாக ஓடுகிறது, 78 டிகிரி.', ['இன்ஜின் சூடாக உள்ளது, 98 டிகிரி.', 'நிறுத்தி குளிர விடுங்கள், ஆயிலை சரி பாருங்கள்.'], ['இன்ஜின் அதிகமாக சூடாகிறது.', 'உடனே நிறுத்தி அணையுங்கள். மெக்கானிக்கை அழையுங்கள்.']],
    ['engine', 'motor', 'இன்ஜின்', 'इंजन', 'ఇంజిన్', 'എൻജിൻ', 'ಎಂಜಿನ್']),
  P('belt', 'Belt / CVT', 'engine', { en: 'Belt / CVT', ta: 'பெல்ட்', hi: 'बेल्ट', te: 'బెల్ట్', ml: 'ബെൽറ്റ്', kn: 'ಬೆಲ್ಟ್' },
    ['Drive belt is fine.', ['Drive belt is wearing.', 'Normal wear after many kilometres.', 'Get the belt checked at your next service.', 'soon'], ['Drive belt is about to break.', 'The belt is cracked.', 'Do not ride. Replace the belt.', 'stop']],
    ['டிரைவ் பெல்ட் சரியாக உள்ளது.', ['டிரைவ் பெல்ட் தேய்ந்து வருகிறது.', 'அடுத்த சர்வீஸில் பெல்ட்டை சோதியுங்கள்.'], ['டிரைவ் பெல்ட் அறுந்து போகும் நிலையில் உள்ளது.', 'ஓட்ட வேண்டாம். பெல்ட்டை மாற்றுங்கள்.']],
    ['belt', 'cvt', 'drive belt', 'பெல்ட்', 'बेल्ट', 'బెల్ట్', 'ബെൽറ്റ്', 'ಬೆಲ್ಟ್']),
  P('sparkPlug', 'Spark plug', 'engine', { en: 'Spark plug', ta: 'ஸ்பார்க் பிளக்', hi: 'स्पार्क प्लग', te: 'స్పార్క్ ప్లగ్', ml: 'സ്പാർക്ക് പ്ലഗ്', kn: 'ಸ್ಪಾರ್ಕ್ ಪ್ಲಗ್' },
    ['Spark plug is fine.', ['Spark plug is worn.', 'It is old, so the spark is weak.', 'Replace the spark plug at your next service.', 'soon'], ['Spark plug is not sparking.', 'The plug is dirty or broken.', 'The engine may stop. Replace the spark plug now.', 'stop']],
    ['ஸ்பார்க் பிளக் நன்றாக உள்ளது.', ['ஸ்பார்க் பிளக் தேய்ந்துவிட்டது.', 'அடுத்த சர்வீஸில் ஸ்பார்க் பிளக்கை மாற்றுங்கள்.'], ['ஸ்பார்க் பிளக்கில் தீப்பொறி வரவில்லை.', 'இன்ஜின் நின்று போகலாம். உடனே ஸ்பார்க் பிளக்கை மாற்றுங்கள்.']],
    ['spark plug', 'sparkplug', 'spark', 'plug', 'ஸ்பார்க்', 'स्पार्क', 'స్పార్క్', 'സ്പാർക്ക്', 'ಸ್ಪಾರ್ಕ್']),
  P('airFilter', 'Air filter', 'engine', { en: 'Air filter', ta: 'ஏர் ஃபில்டர்', hi: 'एयर फ़िल्टर', te: 'ఎయిర్ ఫిల్టర్', ml: 'എയർ ഫിൽട്ടർ', kn: 'ಏರ್ ಫಿಲ್ಟರ್' },
    ['Air filter is clean.', ['Air filter is dirty.', 'Dust from the road.', 'Clean or change the air filter soon. It will save petrol.', 'soon'], ['Air filter is blocked.', 'Too much dust.', 'Engine power is low. Change the air filter now.', 'stop']],
    ['ஏர் ஃபில்டர் சுத்தமாக உள்ளது.', ['ஏர் ஃபில்டரில் தூசி படிந்துள்ளது.', 'சீக்கிரம் சுத்தம் செய்யுங்கள் அல்லது மாற்றுங்கள். பெட்ரோல் மிச்சமாகும்.'], ['ஏர் ஃபில்டர் அடைத்துக் கொண்டுள்ளது.', 'இன்ஜின் பவர் குறையும். உடனே ஏர் ஃபில்டரை மாற்றுங்கள்.']],
    ['air filter', 'filter', 'ஃபில்டர்', 'ஏர் ஃபில்டர்', 'फ़िल्टर', 'फिल्टर', 'ఫిల్టర్', 'ഫിൽട്ടർ', 'ಫಿಲ್ಟರ್']),
  P('carburettor', 'Carburettor / injector', 'engine', { en: 'Carburettor / injector', ta: 'கார்பரேட்டர்', hi: 'कार्बोरेटर', te: 'కార్బ్యురేటర్', ml: 'കാർബറേറ്റർ', kn: 'ಕಾರ್ಬ್ಯುರೇಟರ್' },
    ['Fuel supply is fine.', ['Fuel mix is not right.', 'Dirt in the carburettor.', 'Get it cleaned at your next service.', 'soon'], ['Fuel is not reaching the engine.', 'The carburettor is blocked.', 'Do not ride. Get it cleaned now.', 'stop']],
    ['எரிபொருள் சப்ளை சரியாக உள்ளது.', ['எரிபொருள் கலவை சரியில்லை.', 'அடுத்த சர்வீஸில் கார்பரேட்டரை சுத்தம் செய்யுங்கள்.'], ['இன்ஜினுக்கு எரிபொருள் போகவில்லை.', 'ஓட்ட வேண்டாம். உடனே சுத்தம் செய்யுங்கள்.']],
    ['carburettor', 'carburetor', 'carb', 'injector', 'fuel supply', 'fuel line', 'fuel pipe', 'fuel mix', 'fuel leak', 'கார்பரேட்டர்', 'कार्बोरेटर', 'కార్బ్యురేటర్', 'കാർബറേറ്റർ', 'ಕಾರ್ಬ್ಯುರೇಟರ್']),
  P('oil', 'Engine oil', 'engine', { en: 'Engine oil', ta: 'இன்ஜின் ஆயில்', hi: 'इंजन ऑयल', te: 'ఇంజిన్ ఆయిల్', ml: 'എൻജിൻ ഓയിൽ', kn: 'ಎಂಜಿನ್ ಆಯಿಲ್' },
    ['Oil level is good.', ['Oil level is low.', 'Oil burns slowly over time.', 'Top up the engine oil soon.', 'soon'], ['Oil is almost empty.', 'A leak or no oil change for long.', 'Do not ride. Fill oil now or the engine can be damaged.', 'stop']],
    ['ஆயில் அளவு சரியாக உள்ளது.', ['ஆயில் அளவு குறைவு.', 'சீக்கிரம் இன்ஜின் ஆயில் நிரப்புங்கள்.'], ['ஆயில் கிட்டத்தட்ட தீர்ந்துவிட்டது.', 'ஓட்ட வேண்டாம். உடனே ஆயில் நிரப்புங்கள், இல்லையென்றால் இன்ஜின் பழுதாகும்.']],
    ['engine oil', 'motor oil', 'oil', 'ஆயில்', 'ऑयल', 'तेल', 'ఆయిల్', 'ഓയിൽ', 'ಆಯಿಲ್']),
  P('horn', 'Horn', 'other', { en: 'Horn', ta: 'ஹார்ன்', hi: 'हॉर्न', te: 'హారన్', ml: 'ഹോൺ', kn: 'ಹಾರ್ನ್' },
    ['Horn is loud.', ['Horn sound is weak.', 'A loose wire or weak battery.', 'Get the horn checked soon.', 'soon'], ['Horn is not working.', 'The horn wire is cut.', 'Get the horn fixed before riding in traffic.', 'stop']],
    ['ஹார்ன் சத்தமாக உள்ளது.', ['ஹார்ன் சத்தம் குறைவு.', 'சீக்கிரம் ஹார்னை சரி பாருங்கள்.'], ['ஹார்ன் வேலை செய்யவில்லை.', 'ட்ராஃபிக்கில் ஓட்டும் முன் ஹார்னை சரி செய்யுங்கள்.']],
    ['horn', 'ஹார்ன்', 'हॉर्न', 'హారన్', 'ഹോൺ', 'ಹಾರ್ನ್']),
  P('mirrors', 'Mirrors', 'other', { en: 'Mirrors', ta: 'கண்ணாடி', hi: 'शीशे', te: 'అద్దాలు', ml: 'കണ്ണാടി', kn: 'ಕನ್ನಡಿ' },
    ['Both mirrors are fine.', ['A mirror is loose.', 'The screw has come loose.', 'Tighten the mirror.', 'soon'], ['A mirror is broken.', 'It was hit.', 'You cannot see behind. Replace the mirror.', 'stop']],
    ['இரண்டு கண்ணாடிகளும் சரியாக உள்ளன.', ['ஒரு கண்ணாடி தளர்வாக உள்ளது.', 'கண்ணாடியை இறுக்குங்கள்.'], ['ஒரு கண்ணாடி உடைந்துள்ளது.', 'பின்னால் பார்க்க முடியாது. கண்ணாடியை மாற்றுங்கள்.']],
    ['mirror', 'mirrors', 'கண்ணாடி', 'शीशा', 'शीशे', 'मिरर', 'అద్దాలు', 'കണ്ണാടി', 'ಕನ್ನಡಿ']),
];

export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));
export const PART_BY_LABEL = Object.fromEntries(PARTS.map((p) => [p.label, p]));
export const GROUP_IDS = {
  light: ['headlight', 'taillight', 'indicatorL', 'indicatorR'],
  indicator: ['indicatorL', 'indicatorR'],
  tyre: ['tyreFront', 'tyreRear'],
  brake: ['brakeFront', 'brakeRear'],
  engine: ['engine', 'belt', 'sparkPlug', 'airFilter', 'carburettor', 'oil'],
};
export const PLACEHOLDERS = {
  en: 'Ask: is the tail light OK? · light eppadi irukku?',
  ta: 'டயர், பிரேக், விளக்கு பற்றி கேளுங்கள்…',
  hi: 'टायर, ब्रेक, टेल लाइट या इंजन के बारे में पूछें…',
  te: 'టైర్, బ్రేక్, లైట్ లేదా ఇంజిన్ గురించి అడగండి…',
  ml: 'ടയർ, ബ്രേക്ക്, ലൈറ്റ്, എൻജിൻ എന്നിവയെ കുറിച്ച് ചോദിക്കൂ…',
  kn: 'ಟೈರ್, ಬ್ರೇಕ್, ಲೈಟ್ ಅಥವಾ ಎಂಜಿನ್ ಬಗ್ಗೆ ಕೇಳಿ…',
};

const GROUP_KW = {
  indicator: ['indicator', 'indicators', 'blinker', 'turn signal', 'இண்டிகேட்டர்', 'இன்டிகேட்டர்', 'इंडिकेटर', 'ఇండికేటర్', 'ഇൻഡിക്കേറ്റർ', 'ಇಂಡಿಕೇಟರ್'],
  light: ['light', 'lights', 'lamp', 'bulb', 'vilakku', 'விளக்கு', 'लाइट', 'बत्ती', 'లైట్', 'ലൈറ്റ്', 'ಲೈಟ್'],
  tyre: ['tyre', 'tyres', 'tire', 'tires', 'wheel', 'டயர்', 'टायर', 'పంక్చర్', 'టైర్', 'ടയർ', 'ಟೈರ್', 'puncture'],
  brake: ['brake', 'brakes', 'பிரேக்', 'ब्रेक', 'బ్రేక్', 'ബ്രേക്ക്', 'ಬ್ರೇಕ್'],
  engine: ['engine', 'motor', 'இன்ஜின்', 'इंजन', 'ఇంజిన్', 'എൻജിൻ', 'ಎಂಜಿನ್', 'inside'],
};
const SCAN_KW = ['scan', 'full check', 'check all', 'check everything', 'everything', 'all parts', 'all components', 'whole', 'எல்லாம்', 'முழுவதும்', 'सब', 'पूरा', 'స్కాన్', 'అన్నీ', 'സ്കാൻ', 'ಎಲ್ಲಾ', 'ಸ್ಕ್ಯಾನ್'];
const PROBLEM_SCAN_KW = ['which components', 'which parts', 'what components', 'what parts', 'have problems', 'has problems', 'any problem', 'any issue', 'any fault', 'faulty parts', 'needs service', 'need service', 'what is wrong with my scooter', 'scooter health', 'overall health', 'பிரச்சனை', 'pirachinai'];
const CONTEXTUAL_KW = [
  'this part', 'this component', 'this one', 'this issue', 'this problem', 'is this', 'about this', 'check this', 'fix this', 'with this',
  'about it', 'with it', 'check it', 'fix it', 'replace it', 'service it',
  'is it safe', 'is it ok', 'is it okay', 'it safe', 'why', 'that issue', 'that problem', 'what should i do', 'what do i do',
  'what should i check', 'should i worry', 'how to fix', 'can i travel', 'can i ride', 'long ride', 'how far', 'km',
  'it', 'this', 'ithe', 'idhu', 'இது', 'ஏன்', 'क्यों', 'ఎందుకు', 'എന്തുകൊണ്ട്', 'ಯಾಕೆ',
];

export function isContextualReference(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ')} `;
  return CONTEXTUAL_KW.some((k) => t.includes(k.length <= 4 && /^[a-z]+$/.test(k) ? ` ${k} ` : k));
}

/** Simulated sensor state: id -> 'ok' | 'warn' | 'fault'. The demo starts with four problems. */
export const condition = Object.fromEntries(PARTS.map((p) => [p.id, 'ok']));
Object.assign(condition, { tyreRear: 'warn', taillight: 'fault', sparkPlug: 'warn', airFilter: 'warn' });
export const nextStatus = (s) => ({ ok: 'warn', warn: 'fault', fault: 'ok' })[s];
export const severityForStatus = (s) => (s === 'fault' ? 'high' : s === 'warn' ? 'medium' : 'normal');

export function rideSafetyForUrgency(urgency, lang = 'en') {
  const key = urgency === 'stop' ? 'stopDetail' : urgency === 'soon' ? 'soonDetail' : 'rideDetail';
  return WORDS[key]?.[lang] || WORDS[key].en;
}

/** Everything the UI / speech needs for one part in one language (including all 4 structured sections). */
export function report(id, lang = 'en') {
  const p = PART_BY_ID[id], status = condition[id], en = p.en;
  const e = status === 'ok' ? [en[0], 'No issue detected.', 'No repair needed; keep regular service checks.', 'ride'] : en[status === 'warn' ? 1 : 2];
  const name = p.names[lang] || p.names.en, urgency = e[3];
  const rideSafety = rideSafetyForUrgency(urgency, lang);
  const severity = severityForStatus(status);
  const r = {
    id,
    label: p.label,
    name,
    status,
    severity,
    urgency,
    statusWord: WORDS[status][lang],
    urgencyWord: WORDS[urgency][lang],
    rideSafety,
    translated: true,
  };
  if (lang === 'en') {
    Object.assign(r, { issue: e[0], cause: e[1], action: e[2] });
  } else if (lang === 'ta') {
    const t = status === 'ok' ? [p.ta[0], WORDS.nothingTodo.ta] : p.ta[status === 'warn' ? 1 : 2];
    Object.assign(r, {
      issue: status === 'ok' ? p.ta[0] : t[0],
      cause: status === 'ok' ? WORDS.noIssue.ta : `${WORDS[status].ta}: ${t[0]}`,
      action: status === 'ok' ? WORDS.nothingTodo.ta : t[1],
    });
  } else {
    r.translated = false; // full idiomatic explanations come from Live AI when available
    Object.assign(r, {
      issue: `${name}: ${WORDS[status][lang]}.`,
      cause: status === 'ok' ? WORDS.noIssue[lang] : `${name} (${WORDS[status][lang]}).`,
      action: status === 'ok' ? WORDS.nothingTodo[lang] : `${WORDS[urgency][lang]}.`,
    });
  }
  r.text = [r.issue, r.cause, r.action, r.rideSafety].filter(Boolean).join(' ');
  return r;
}

/** Structured telemetry payload for a single part (used in /api/public/ask selectedComponent). */
export function buildPartContext(id, lang = 'en') {
  const r = report(id, lang);
  return {
    id: r.id,
    name: r.name,
    status: r.status,
    severity: r.severity,
    issue: r.issue,
    cause: r.cause,
    action: r.action,
    urgency: r.urgency,
    rideSafety: r.rideSafety,
  };
}

export function buildAllReports() {
  return PARTS.map((p) => buildPartContext(p.id, 'en'));
}

export function buildScooterSummary() {
  const all = buildAllReports();
  const okParts = all.filter((r) => r.status === 'ok').map((r) => r.name);
  const warningParts = all.filter((r) => r.status === 'warn').map((r) => r.name);
  const faultParts = all.filter((r) => r.status === 'fault').map((r) => r.name);
  const issueIds = problems();
  const topId = issueIds[0] || null;
  const topReport = topId ? buildPartContext(topId, 'en') : null;
  const overallRideSafety =
    faultParts.length > 0
      ? topReport?.urgency === 'stop'
        ? `Do not ride until urgent issues (${faultParts.join(', ')}) are fixed.`
        : `Resolve faults (${faultParts.join(', ')}) before riding.`
      : warningParts.length > 0
        ? `Safe for short rides; service ${warningParts.join(', ')} soon.`
        : 'All 17 monitored parts are healthy. Safe to ride.';

  return {
    totalParts: all.length,
    okCount: okParts.length,
    warningCount: warningParts.length,
    faultCount: faultParts.length,
    okParts,
    warningParts,
    faultParts,
    highestPriorityPartId: topId,
    overallRideSafety,
  };
}

export function buildFullScanContext() {
  const summary = buildScooterSummary();
  const highestPriorityIssues = problems().map((id) => buildPartContext(id, 'en'));
  return {
    okParts: summary.okParts,
    warningParts: summary.warningParts,
    faultParts: summary.faultParts,
    highestPriorityIssues,
    recommendedRideSafety: summary.overallRideSafety,
  };
}

/** Problems first (faults, then warnings, then most urgent). */
export function problems() {
  return PARTS.map((p) => p.id).filter((id) => condition[id] !== 'ok')
    .sort((a, b) => SEVERITY[condition[b]] - SEVERITY[condition[a]] || URG_RANK[report(b).urgency] - URG_RANK[report(a).urgency]);
}
export const worst = (ids) => ids.reduce((best, id) => (SEVERITY[condition[id]] > SEVERITY[condition[best]] ? id : best), ids[0]);

/** Offline understanding of a question (any of the six languages / Tanglish). Returns {kind, id?, group?} or null. */
export function match(text) {
  const t = ` ${String(text).toLowerCase().replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ')} `;
  const has = (k) => t.includes(k.length <= 3 && /^[a-z]+$/.test(k) ? ` ${k} ` : k);
  let best = null, bestLen = 0;
  for (const p of PARTS) for (const k of p.kw) if (has(k) && k.length > bestLen) { best = p.id; bestLen = k.length; }
  if (best) {
    const p = PART_BY_ID[best];
    // a bare "light" / "tyre" / "brake" / "indicator" means the whole group; "engine" refers directly to engine telemetry
    const gen = Object.entries(GROUP_KW).find(([, ks]) => ks.some((k) => has(k) && k.length >= bestLen));
    if (best === 'engine') return { kind: 'engine', id: 'engine' };
    if (gen && !(p.kw.some((k) => has(k) && k.length > (gen[1].find((g) => has(g)) || '').length))) return { kind: 'group', group: gen[0], id: worst(GROUP_IDS[gen[0]] || [best]) };
    return { kind: 'part', id: best };
  }
  for (const [g, ks] of Object.entries(GROUP_KW)) if (ks.some(has)) return g === 'engine' ? { kind: 'engine', id: 'engine' } : { kind: 'group', group: g, id: worst(GROUP_IDS[g]) };
  if (SCAN_KW.some(has)) return { kind: 'scan' };
  if (!CONTEXTUAL_KW.some(has) && PROBLEM_SCAN_KW.some(has)) return { kind: 'scan' };
  return null;
}

/** Remove markdown markers and uppercase internal field labels before TTS playback. */
export function sanitizeForSpeech(text) {
  return String(text || '')
    .replace(/\*\*+/g, '')
    .replace(/(?:\b(?:WHAT IS WRONG|WHY DOES IT MATTER|WHAT SHOULD THE RIDER DO|WHAT TO DO|RIDE SAFETY|SAFETY WARNING)\s*(?:\?\s*[:·-]?|[:·-])|\b(?:WHAT IS WRONG\?|WHY DOES IT MATTER\?|WHAT SHOULD THE RIDER DO\?)|\bWHY\s*[:·-])\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Friendly conversational fallback reply for offline/timeout/built-in chat mode. */
export function buildConversationalFallback(id, question = '', lang = 'en') {
  const q = String(question || '').toLowerCase();
  if (id && PART_BY_ID[id]) {
    const r = report(id, lang);
    const isWhy = /\bwhy\b|ஏன்|क्यों|ఎందుకు|എന്തുകൊണ്ട്|ಯಾಕೆ/.test(q);
    const isTrip = /\b(travel|trip|km|kilomet|far|safe|ride)\b|ஓட்டலாமா|பாதுகாப்பா/.test(q);
    const isTodo = /\b(what should i do|what do i do|how to fix|fix|repair|service)\b|என்ன செய்ய/.test(q);

    if (lang === 'ta') {
      const lead = r.status === 'fault' ? `பாதுகாப்பு எச்சரிக்கை: ${r.rideSafety} ` : '';
      return `${lead}${r.name}: ${r.issue} ${r.action} ${r.status !== 'fault' ? r.rideSafety : ''}`.trim();
    }

    if (r.status === 'fault') {
      return `Safety warning: ${r.rideSafety} Telemetry shows a critical issue on your ${r.name}: ${r.issue} This usually happens because of: ${r.cause} ${r.action}`;
    }
    if (isWhy) {
      return r.status === 'ok'
        ? `Your ${r.name} is healthy right now (${r.issue}) with no issue detected in simulated telemetry. Just keep up with your regular service schedule.`
        : `The ${r.name} warning appears because ${r.cause.charAt(0).toLowerCase() + r.cause.slice(1)} (${r.issue}) ${r.action}`;
    }
    if (isTrip) {
      return r.status === 'ok'
        ? `Yes, your ${r.name} looks good in simulated telemetry (${r.issue}) and is safe for your ride! Before a long trip, it is still wise to address any flagged scooter parts.`
        : `Based on the current warning on your ${r.name} (${r.issue}), I recommend resolving it before a longer trip. ${r.action} ${r.rideSafety}`;
    }
    if (isTodo) {
      return `For your ${r.name} (${r.issue}), here is what I recommend: ${r.action} ${r.rideSafety}`;
    }
    if (r.status === 'ok') {
      return `Your ${r.name} is doing well! Simulated telemetry reads: ${r.issue} No issue is detected right now, so just stick to your regular service schedule. Safe to ride!`;
    }
    return `Your ${r.name} currently has a warning: ${r.issue} ${r.cause} ${r.action} ${r.rideSafety}`;
  }

  // General scooter maintenance / safety / efficiency / out-of-scope fallback
  const summary = buildScooterSummary();
  if (/(mileage|fuel|petrol|efficiency|average)/i.test(q)) {
    return `To get better fuel efficiency on a 125 cc scooter, keep tyre pressures at 29 psi front / 32 psi rear, clean your air filter regularly, accelerate smoothly, and stick to oil changes every 3,000 km. Right now your simulated Rear tyre (low) and Air filter (dirty) warnings are active—fixing those will also help mileage!`;
  }
  if (/(service|interval|maintenance|schedule|checkup|long ride|road safety|helmet)/i.test(q)) {
    return `For a 125 cc scooter, aim for periodic servicing every 3,000 to 4,000 km (engine oil, air filter, spark plug, brakes, and CVT belt), plus weekly tyre pressure and light checks. Currently, simulated telemetry shows ${summary.faultCount} fault (${summary.faultParts.join(', ') || 'none'}) and ${summary.warningCount} warning items (${summary.warningParts.join(', ') || 'none'}).`;
  }
  return `I'm Kavi, your RideGuard 125 cc scooter companion! I can help with your scooter's 17 monitored parts, maintenance tips, fuel efficiency, and riding safety. Currently, your scooter telemetry shows ${summary.okCount} parts OK, ${summary.warningCount} warnings, and ${summary.faultCount} fault (${summary.faultParts.join(', ') || 'none'}).`;
}

/** Recolour a built model (tint per particle, label colour and one-line info) from the current condition. */
export function applyHealth(model) {
  const labels = model.labels, cols = labels.map((L) => {
    const p = PART_BY_LABEL[L.label];
    if (!p) return null;
    const s = condition[p.id];
    L.color = STATUS_COL[s].slice(); L.info = s === 'ok' ? '' : report(p.id, 'en').issue;
    return L.color;
  });
  const { pick, tint } = model;
  for (let i = 0; i < pick.length; i++) {
    const li = pick[i];
    if (li < 0) continue;
    const c = cols[li];
    if (c) { tint[i * 3] = c[0]; tint[i * 3 + 1] = c[1]; tint[i * 3 + 2] = c[2]; }
  }
}
