import { IssueCategory, IssueStatus } from "@/types/civic";

export type LanguageCode = "en" | "te" | "hi" | "ur" | "kn" | "mr" | "bn";

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  dir?: "ltr" | "rtl";
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "en", name: "English", nativeName: "English", dir: "ltr" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", dir: "ltr" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", dir: "ltr" },
  { code: "ur", name: "Urdu", nativeName: "اردو", dir: "rtl" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", dir: "ltr" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", dir: "ltr" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", dir: "ltr" },
];

export interface TranslationDictionary {
  nav: {
    reportIssue: string;
    dashboard: string;
    analytics: string;
    about: string;
    login: string;
    language: string;
  };
  buttons: {
    submit: string;
    cancel: string;
    retry: string;
    verifyAndClose: string;
    rejectProof: string;
    startWork: string;
    submitProof: string;
    assignWorker: string;
    runAiCheck: string;
    useCurrentLocation: string;
  };
  forms: {
    issueTitle: string;
    category: string;
    ward: string;
    address: string;
    landmark: string;
    description: string;
    beforePhoto: string;
    afterPhoto: string;
    completionNote: string;
  };
  categories: Record<IssueCategory, string>;
  statuses: Record<IssueStatus, string>;
  worker: {
    title: string;
    subtitle: string;
    instructionsTitle: string;
    instructionStep1: string;
    instructionStep2: string;
    instructionStep3: string;
    noTasks: string;
    uploadAfterPhoto: string;
  };
  errors: {
    networkError: string;
    imageUploadFailed: string;
    authError: string;
    permissionDenied: string;
    locationDenied: string;
    aiUnavailable: string;
    genericError: string;
  };
  notifications: {
    issueReported: string;
    proofSubmitted: string;
    issueVerified: string;
    loading: string;
    emptyIssues: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    nav: {
      reportIssue: "Report Issue",
      dashboard: "Dashboard",
      analytics: "Ward Analytics",
      about: "About",
      login: "Login",
      language: "Language",
    },
    buttons: {
      submit: "Submit",
      cancel: "Cancel",
      retry: "Retry",
      verifyAndClose: "Verify & Close",
      rejectProof: "Reject Proof",
      startWork: "Start Cleanup",
      submitProof: "Submit Cleanup Proof",
      assignWorker: "Assign Worker",
      runAiCheck: "Run AI Check",
      useCurrentLocation: "Use Current Location",
    },
    forms: {
      issueTitle: "Issue Title",
      category: "Category",
      ward: "Ward",
      address: "Address",
      landmark: "Landmark (Optional)",
      description: "Description",
      beforePhoto: "Before Cleanup Photo",
      afterPhoto: "After Cleanup Photo",
      completionNote: "Completion Note",
    },
    categories: {
      overflowing_bin: "Overflowing Garbage Bin",
      illegal_dumping: "Illegal Dumping",
      missed_collection: "Missed Garbage Collection",
      street_litter: "Street Litter",
      poor_segregation: "Poor Waste Segregation",
      drainage_waste: "Drainage-related Waste",
    },
    statuses: {
      reported: "Reported",
      assigned: "Assigned",
      in_progress: "In Progress",
      pending_verification: "Pending Verification",
      resolved: "Resolved",
    },
    worker: {
      title: "Field Worker Tasks",
      subtitle: "Manage assigned cleanups and upload after-cleanup proof.",
      instructionsTitle: "Field Cleanup Instructions",
      instructionStep1: "1. Tap 'Start Cleanup' when you arrive at the site.",
      instructionStep2: "2. Clean the area and take a clear after-cleanup photo.",
      instructionStep3: "3. Add a brief note and tap 'Submit Cleanup Proof'.",
      noTasks: "No sanitation tasks assigned to you right now.",
      uploadAfterPhoto: "Upload After-Cleanup Photo",
    },
    errors: {
      networkError: "Network error. Please check your connection and retry.",
      imageUploadFailed: "Image upload failed. Please try a smaller photo or retry.",
      authError: "Authentication failed. Please sign in again.",
      permissionDenied: "You do not have permission to perform this action.",
      locationDenied: "Location access was denied. Please enter the address manually.",
      aiUnavailable: "AI verification is unavailable. Manual review remains active.",
      genericError: "Something went wrong. Please try again.",
    },
    notifications: {
      issueReported: "Issue reported successfully.",
      proofSubmitted: "Cleanup proof submitted for coordinator review.",
      issueVerified: "Issue verified and marked resolved.",
      loading: "Loading sanitation data...",
      emptyIssues: "No sanitation issues match your current filters.",
    },
  },
  te: {
    nav: {
      reportIssue: "సమస్యను నివేదించండి",
      dashboard: "డాష్‌బోర్డ్",
      analytics: "వార్డు విశ్లేషణ",
      about: "గురించి",
      login: "లాగిన్",
      language: "భాష",
    },
    buttons: {
      submit: "సమర్పించండి",
      cancel: "రద్దు చేయండి",
      retry: "మళ్లీ ప్రయత్నించండి",
      verifyAndClose: "ధృవీకరించి మూసివేయండి",
      rejectProof: "రుజువును తిరస్కరించండి",
      startWork: "శుభ్రత ప్రారంభించండి",
      submitProof: "శుభ్రత రుజువు సమర్పించండి",
      assignWorker: "కార్మికుడిని కేటాయించండి",
      runAiCheck: "AI తనిఖీ చేయండి",
      useCurrentLocation: "ప్రస్తుత స్థానాన్ని ఉపయోగించండి",
    },
    forms: {
      issueTitle: "సమస్య శీర్షిక",
      category: "వర్గం",
      ward: "వార్డు",
      address: "చిరునామా",
      landmark: "గుర్తు (ఐచ్ఛికం)",
      description: "వివరణ",
      beforePhoto: "శుభ్రతకు ముందు ఫోటో",
      afterPhoto: "శుభ్రత తర్వాత ఫోటో",
      completionNote: "పూర్తి చేసిన గమనిక",
    },
    categories: {
      overflowing_bin: "నిండిపోయిన చెత్త డబ్బా",
      illegal_dumping: "అక్రమ చెత్త వేయడం",
      missed_collection: "చెత్త సేకరణ మిస్ అయింది",
      street_litter: "వీధి చెత్త",
      poor_segregation: "సరిగ్గా వేరు చేయని చెత్త",
      drainage_waste: "డ్రైనేజీ సంబంధిత చెత్త",
    },
    statuses: {
      reported: "నివేదించబడింది",
      assigned: "కేటాయించబడింది",
      in_progress: "పురోగతిలో ఉంది",
      pending_verification: "ధృవీకరణ పెండింగ్‌లో ఉంది",
      resolved: "పరిష్కరించబడింది",
    },
    worker: {
      title: "ఫీల్డ్ వర్కర్ పనులు",
      subtitle: "కేటాయించిన శుభ్రత పనులను నిర్వహించండి మరియు రుజువును అప్‌లోడ్ చేయండి.",
      instructionsTitle: "ఫీల్డ్ శుభ్రత సూచనలు",
      instructionStep1: "1. ప్రదేశానికి చేరుకున్న తర్వాత 'శుభ్రత ప్రారంభించండి' నొక్కండి.",
      instructionStep2: "2. ప్రాంతాన్ని శుభ్రం చేసి స్పష్టమైన ఫోటో తీయండి.",
      instructionStep3: "3. గమనికను జోడించి 'శుభ్రత రుజువు సమర్పించండి' నొక్కండి.",
      noTasks: "ప్రస్తుతం మీకు ఏ శుభ్రత పనులు కేటాయించబడలేదు.",
      uploadAfterPhoto: "శుభ్రత తర్వాత ఫోటోను అప్‌లోడ్ చేయండి",
    },
    errors: {
      networkError: "నెట్‌వర్క్ లోపం. దయచేసి కనెక్షన్‌ని తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.",
      imageUploadFailed: "ఫోటో అప్‌లోడ్ విఫలమైంది. దయచేసి మళ్లీ ప్రయత్నించండి.",
      authError: "ప్రమాణీకరణ విఫలమైంది. దయచేసి మళ్లీ లాగిన్ చేయండి.",
      permissionDenied: "ఈ చర్య చేయడానికి మీకు అనుమతి లేదు.",
      locationDenied: "లొకేషన్ అనుమతి నిరాకరించబడింది. చిరునామాను నమోదు చేయండి.",
      aiUnavailable: "AI తనిఖీ అందుబాటులో లేదు. మాన్యువల్ సమీక్ష కొనసాగుతుంది.",
      genericError: "ఏదో తప్పు జరిగింది. దయచేసి మళ్లీ ప్రయత్నించండి.",
    },
    notifications: {
      issueReported: "సమస్య విజయవంతంగా నివేదించబడింది.",
      proofSubmitted: "సమన్వయకర్త సమీక్ష కోసం రుజువు సమర్పించబడింది.",
      issueVerified: "సమస్య ధృవీకరించబడింది మరియు పరిష్కరించబడింది.",
      loading: "డేటా లోడ్ అవుతోంది...",
      emptyIssues: "ప్రస్తుత ఫిల్టర్‌లకు సరిపోయే సమస్యలు లేవు.",
    },
  },
  hi: {
    nav: {
      reportIssue: "समस्या दर्ज करें",
      dashboard: "डैशबोर्ड",
      analytics: "वार्ड विश्लेषण",
      about: "हमारे बारे में",
      login: "लॉगिन",
      language: "भाषा",
    },
    buttons: {
      submit: "जमा करें",
      cancel: "रद्द करें",
      retry: "पुनः प्रयास करें",
      verifyAndClose: "सत्यापित करें और बंद करें",
      rejectProof: "प्रमाण अस्वीकार करें",
      startWork: "सफाई शुरू करें",
      submitProof: "सफाई प्रमाण जमा करें",
      assignWorker: "कर्मचारी नियुक्त करें",
      runAiCheck: "AI जांच चलाएं",
      useCurrentLocation: "वर्तमान स्थान उपयोग करें",
    },
    forms: {
      issueTitle: "समस्या का शीर्षक",
      category: "श्रेणी",
      ward: "वार्ड",
      address: "पता",
      landmark: "लैंडमार्क (वैकल्पिक)",
      description: "विवरण",
      beforePhoto: "सफाई से पहले की फोटो",
      afterPhoto: "सफाई के बाद की फोटो",
      completionNote: "कार्य पूर्ण नोट",
    },
    categories: {
      overflowing_bin: "ओवरफ्लो होता कूड़ेदान",
      illegal_dumping: "अवैध कचरा डंपिंग",
      missed_collection: "कचरा संग्रहण छूटा",
      street_litter: "सड़क पर कचरा",
      poor_segregation: "खराब कचरा पृथक्करण",
      drainage_waste: "नाली से जुड़ा कचरा",
    },
    statuses: {
      reported: "दर्ज किया गया",
      assigned: "नियुक्त",
      in_progress: "प्रगति पर",
      pending_verification: "सत्यापन लंबित",
      resolved: "सुलझाया गया",
    },
    worker: {
      title: "फील्ड वर्कर कार्य",
      subtitle: "नियुक्त सफाई कार्यों को पूरा करें और फोटो प्रमाण अपलोड करें।",
      instructionsTitle: "फील्ड सफाई निर्देश",
      instructionStep1: "1. स्थल पर पहुंचने पर 'सफाई शुरू करें' पर टैप करें।",
      instructionStep2: "2. क्षेत्र साफ करें और सफाई के बाद की स्पष्ट फोटो लें।",
      instructionStep3: "3. संक्षिप्त नोट लिखें और 'सफाई प्रमाण जमा करें' पर टैप करें।",
      noTasks: "अभी आपके पास कोई सफाई कार्य नियुक्त नहीं है।",
      uploadAfterPhoto: "सफाई के बाद की फोटो अपलोड करें",
    },
    errors: {
      networkError: "नेटवर्क त्रुटि। कृपया अपना कनेक्शन जांचें और पुनः प्रयास करें।",
      imageUploadFailed: "फोटो अपलोड विफल रहा। कृपया पुनः प्रयास करें।",
      authError: "प्रमाणीकरण विफल। कृपया पुनः लॉगिन करें।",
      permissionDenied: "आपको यह कार्य करने की अनुमति नहीं है।",
      locationDenied: "लोकेशन अनुमति अस्वीकार की गई। कृपया पता मैन्युअल रूप से दर्ज करें।",
      aiUnavailable: "AI सत्यापन उपलब्ध नहीं है। मैन्युअल समीक्षा जारी रहेगी।",
      genericError: "कुछ गलत हो गया। कृपया पुनः प्रयास करें।",
    },
    notifications: {
      issueReported: "समस्या सफलतापूर्वक दर्ज की गई।",
      proofSubmitted: "समन्वयक समीक्षा के लिए प्रमाण जमा किया गया।",
      issueVerified: "समस्या सत्यापित और हल की गई।",
      loading: "डेटा लोड हो रहा है...",
      emptyIssues: "वर्तमान फ़िल्टर से मेल खाने वाली कोई समस्या नहीं है।",
    },
  },
  ur: {
    nav: {
      reportIssue: "مسئلہ رپورٹ کریں",
      dashboard: "ڈیش بورڈ",
      analytics: "وارڈ تجزیات",
      about: "تعارف",
      login: "لاگ ان",
      language: "زبان",
    },
    buttons: {
      submit: "جمع کرائیں",
      cancel: "منسوخ کریں",
      retry: "دوبارہ کوشش کریں",
      verifyAndClose: "تصدیق کریں اور بند کریں",
      rejectProof: "ثبوت مسترد کریں",
      startWork: "صفائی شروع کریں",
      submitProof: "صفائی کا ثبوت جمع کرائیں",
      assignWorker: "کارکن مقرر کریں",
      runAiCheck: "AI جانچ چلائیں",
      useCurrentLocation: "موجودہ مقام استعمال کریں",
    },
    forms: {
      issueTitle: "مسئلے کا عنوان",
      category: "زمرہ",
      ward: "وارڈ",
      address: "پتہ",
      landmark: "نشان (اختیاری)",
      description: "تفصیل",
      beforePhoto: "صفائی سے پہلے کی تصویر",
      afterPhoto: "صفائی کے بعد کی تصویر",
      completionNote: "تکمیل نوٹ",
    },
    categories: {
      overflowing_bin: "بھرا ہوا کوڑے دان",
      illegal_dumping: "غیر قانونی کوڑا پھینکنا",
      missed_collection: "کوڑا اٹھانا رہ گیا",
      street_litter: "گلی کا کوڑا",
      poor_segregation: "ناقص کچرے کی علیحدگی",
      drainage_waste: "نالی سے متعلق کچرا",
    },
    statuses: {
      reported: "رپورٹ شدہ",
      assigned: "مقرر کردہ",
      in_progress: "جاری ہے",
      pending_verification: "تصدیق زیر التواء",
      resolved: "حل شدہ",
    },
    worker: {
      title: "فیلڈ ورکر کے کام",
      subtitle: "تفویض کردہ صفائی کے کام مکمل کریں اور ثبوت اپ لوڈ کریں۔",
      instructionsTitle: "فیلڈ صفائی کی ہدایات",
      instructionStep1: "1. مقام پر پہنچنے پر 'صفائی شروع کریں' پر ٹیپ کریں۔",
      instructionStep2: "2. جگہ صاف کریں اور صفائی کے بعد کی واضح تصویر لیں۔",
      instructionStep3: "3. مختصر نوٹ لکھیں اور 'صفائی کا ثبوت جمع کرائیں' پر ٹیپ کریں۔",
      noTasks: "فی الحال آپ کو کوئی صفائی کا کام تفویض نہیں کیا گیا ہے۔",
      uploadAfterPhoto: "صفائی کے بعد کی تصویر اپ لوڈ کریں",
    },
    errors: {
      networkError: "نیٹ ورک کی خرابی۔ براہ کرم کنکشن چیک کریں اور دوبارہ کوشش کریں۔",
      imageUploadFailed: "تصویر اپ لوڈ ناکام ہوگئی۔ براہ کرم دوبارہ کوشش کریں۔",
      authError: "تصدیق ناکام ہوگئی۔ براہ کرم دوبارہ لاگ ان کریں۔",
      permissionDenied: "آپ کو یہ عمل کرنے کی اجازت نہیں ہے۔",
      locationDenied: "مقام کی اجازت مسترد کردی گئی۔ براہ کرم پتہ دستی طور پر درج کریں۔",
      aiUnavailable: "AI تصدیق دستیاب نہیں ہے۔ دستی جائزہ جاری رہے گا۔",
      genericError: "کچھ غلط ہوگیا۔ براہ کرم دوبارہ کوشش کریں۔",
    },
    notifications: {
      issueReported: "مسئلہ کامیابی سے رپورٹ ہوگیا۔",
      proofSubmitted: "کوآرڈینیٹر کے جائزے کے لیے ثبوت جمع کرایا گیا۔",
      issueVerified: "مسئلے کی تصدیق ہوگئی اور حل قرار دیا گیا۔",
      loading: "ڈیٹا لوڈ ہو رہا ہے...",
      emptyIssues: "موجودہ فلٹرز سے کوئی مسئلہ نہیں ملا۔",
    },
  },
  kn: {
    nav: {
      reportIssue: "ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ",
      dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
      analytics: "ವಾರ್ಡ್ ವಿಶ್ಲೇಷಣೆ",
      about: "ಬಗ್ಗೆ",
      login: "ಲಾಗಿನ್",
      language: "ಭಾಷೆ",
    },
    buttons: {
      submit: "ಸಲ್ಲಿಸಿ",
      cancel: "ರದ್ದುಮಾಡಿ",
      retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
      verifyAndClose: "ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮುಚ್ಚಿ",
      rejectProof: "ಪುರಾವೆ ತಿರಸ್ಕರಿಸಿ",
      startWork: "ಸ್ವಚ್ಛತೆ ಪ್ರಾರಂಭಿಸಿ",
      submitProof: "ಸ್ವಚ್ಛತೆ ಪುರಾವೆ ಸಲ್ಲಿಸಿ",
      assignWorker: "ಕಾರ್ಮಿಕರನ್ನು ನಿಯೋಜಿಸಿ",
      runAiCheck: "AI ಪರಿಶೀಲನೆ ನಡೆಸಿ",
      useCurrentLocation: "ಪ್ರಸ್ತುತ ಸ್ಥಳ ಬಳಸಿ",
    },
    forms: {
      issueTitle: "ಸಮಸ್ಯೆಯ ಶೀರ್ಷಿಕೆ",
      category: "ವರ್ಗ",
      ward: "ವಾರ್ಡ್",
      address: "ವಿಳಾಸ",
      landmark: "ಗುರುತು (ಐಚ್ಛಿಕ)",
      description: "ವಿವರಣೆ",
      beforePhoto: "ಸ್ವಚ್ಛತೆಗೆ ಮುನ್ನ ಫೋಟೋ",
      afterPhoto: "ಸ್ವಚ್ಛತೆಯ ನಂತರದ ಫೋಟೋ",
      completionNote: "ಪೂರ್ಣಗೊಂಡ ಟಿಪ್ಪಣಿ",
    },
    categories: {
      overflowing_bin: "ತುಂಬಿ ಹರಿಯುತ್ತಿರುವ ಕಸದ ಬುಟ್ಟಿ",
      illegal_dumping: "ಅಕ್ರಮ ಕಸ ಸುರಿಯುವಿಕೆ",
      missed_collection: "ಕಸ ಸಂಗ್ರಹಣೆ ತಪ್ಪಿದೆ",
      street_litter: "ಬೀದಿ ಕಸ",
      poor_segregation: "ಕಳಪೆ ಕಸ ವಿಂಗಡಣೆ",
      drainage_waste: "ಚರಂಡಿ ಸಂಬಂಧಿತ ಕಸ",
    },
    statuses: {
      reported: "ವರದಿಯಾಗಿದೆ",
      assigned: "ನಿಯೋಜಿಸಲಾಗಿದೆ",
      in_progress: "ಪ್ರಗತಿಯಲ್ಲಿದೆ",
      pending_verification: "ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ",
      resolved: "ಪರಿಹರಿಸಲಾಗಿದೆ",
    },
    worker: {
      title: "ಫೀಲ್ಡ್ ವರ್ಕರ್ ಕಾರ್ಯಗಳು",
      subtitle: "ನಿಯೋಜಿತ ಸ್ವಚ್ಛತಾ ಕಾರ್ಯಗಳನ್ನು ನಿರ್ವಹಿಸಿ ಮತ್ತು ಪುರಾವೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
      instructionsTitle: "ಫೀಲ್ಡ್ ಸ್ವಚ್ಛತಾ ಸೂಚನೆಗಳು",
      instructionStep1: "1. ಸ್ಥಳಕ್ಕೆ ತಲುಪಿದಾಗ 'ಸ್ವಚ್ಛತೆ ಪ್ರಾರಂಭಿಸಿ' ಒತ್ತಿರಿ.",
      instructionStep2: "2. ಪ್ರದೇಶವನ್ನು ಸ್ವಚ್ಛಗೊಳಿಸಿ ಸ್ಪಷ್ಟ ಫೋಟೋ ತೆಗೆಯಿರಿ.",
      instructionStep3: "3. ಟಿಪ್ಪಣಿ ಸೇರಿಸಿ 'ಸ್ವಚ್ಛತೆ ಪುರಾವೆ ಸಲ್ಲಿಸಿ' ಒತ್ತಿರಿ.",
      noTasks: "ಪ್ರಸ್ತುತ ನಿಮಗೆ ಯಾವುದೇ ಸ್ವಚ್ಛತಾ ಕಾರ್ಯಗಳನ್ನು ನಿಯೋಜಿಸಲಾಗಿಲ್ಲ.",
      uploadAfterPhoto: "ಸ್ವಚ್ಛತೆಯ ನಂತರದ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
    },
    errors: {
      networkError: "ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ದಯವಿಟ್ಟು ಸಂಪರ್ಕವನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      imageUploadFailed: "ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      authError: "ದೃಢೀಕರಣ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಲಾಗಿನ್ ಮಾಡಿ.",
      permissionDenied: "ಈ ಕ್ರಿಯೆಯನ್ನು ಮಾಡಲು ನಿಮಗೆ ಅನುಮತಿ ಇಲ್ಲ.",
      locationDenied: "ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.",
      aiUnavailable: "AI ಪರಿಶೀಲನೆ ಲಭ್ಯವಿಲ್ಲ. ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆ ಮುಂದುವರಿಯುತ್ತದೆ.",
      genericError: "ಏನೋ ತಪ್ಪಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    },
    notifications: {
      issueReported: "ಸಮಸ್ಯೆ ಯಶಸ್ವಿಯಾಗಿ ವರದಿಯಾಗಿದೆ.",
      proofSubmitted: "ಸಮನ್ವಯಕಾರರ ಪರಿಶೀಲನೆಗಾಗಿ ಪುರಾವೆ ಸಲ್ಲಿಸಲಾಗಿದೆ.",
      issueVerified: "ಸಮಸ್ಯೆಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ ಮತ್ತು ಪರಿಹರಿಸಲಾಗಿದೆ.",
      loading: "ಡೇಟಾ ಲೋಡ್ ಆಗುತ್ತಿದೆ...",
      emptyIssues: "ಪ್ರಸ್ತುತ ಫಿಲ್ಟರ್‌ಗಳಿಗೆ ಹೊಂದಿಕೆಯಾಗುವ ಸಮಸ್ಯೆಗಳಿಲ್ಲ.",
    },
  },
  mr: {
    nav: {
      reportIssue: "तक्रार नोंदवा",
      dashboard: "डॅशबोर्ड",
      analytics: "प्रभाग विश्लेषण",
      about: "माहिती",
      login: "लॉगिन",
      language: "भाषा",
    },
    buttons: {
      submit: "सबमिट करा",
      cancel: "रद्द करा",
      retry: "पुन्हा प्रयत्न करा",
      verifyAndClose: "पडताळणी करून बंद करा",
      rejectProof: "पुरावा नाकारा",
      startWork: "स्वच्छता सुरू करा",
      submitProof: "स्वच्छता पुरावा सबमिट करा",
      assignWorker: "कामगार नेमा",
      runAiCheck: "AI तपासणी करा",
      useCurrentLocation: "सध्याचे स्थान वापरा",
    },
    forms: {
      issueTitle: "समस्येचे शीर्षक",
      category: "श्रेणी",
      ward: "प्रभाग",
      address: "पत्ता",
      landmark: "खूण (पर्यायी)",
      description: "वर्णन",
      beforePhoto: "स्वच्छतेपूर्वीचा फोटो",
      afterPhoto: "स्वच्छतेनंतरचा फोटो",
      completionNote: "पूर्ण झाल्याची नोंद",
    },
    categories: {
      overflowing_bin: "ओसंडून वाहणारा कचराकुंडी",
      illegal_dumping: "बेकायदेशीर कचरा टाकणे",
      missed_collection: "कचरा संकलन चुकले",
      street_litter: "रस्त्यावरील कचरा",
      poor_segregation: "कचऱ्याचे अयोग्य वर्गीकरण",
      drainage_waste: "गटार संबंधित कचरा",
    },
    statuses: {
      reported: "नोंदवले",
      assigned: "नेमलेले",
      in_progress: "प्रगतीपथावर",
      pending_verification: "पडताळणी प्रलंबित",
      resolved: "सोडवले",
    },
    worker: {
      title: "फील्ड कामगार कामे",
      subtitle: "नेमलेली स्वच्छता कामे पूर्ण करा आणि फोटो पुरावा अपलोड करा.",
      instructionsTitle: "फील्ड स्वच्छता सूचना",
      instructionStep1: "1. ठिकाणी पोहोचल्यावर 'स्वच्छता सुरू करा' वर टॅप करा.",
      instructionStep2: "2. परिसर स्वच्छ करा आणि स्वच्छतेनंतरचा स्पष्ट फोटो घ्या.",
      instructionStep3: "3. थोडक्यात नोंद लिहा आणि 'स्वच्छता पुरावा सबमिट करा' वर टॅप करा.",
      noTasks: "सध्या तुम्हाला कोणतेही स्वच्छता काम नेमलेले नाही.",
      uploadAfterPhoto: "स्वच्छतेनंतरचा फोटो अपलोड करा",
    },
    errors: {
      networkError: "नेटवर्क त्रुटी. कृपया कनेक्शन तपासा आणि पुन्हा प्रयत्न करा.",
      imageUploadFailed: "फोटो अपलोड अयशस्वी. कृपया पुन्हा प्रयत्न करा.",
      authError: "प्रमाणीकरण अयशस्वी. कृपया पुन्हा लॉगिन करा.",
      permissionDenied: "तुम्हाला ही कृती करण्याची परवानगी नाही.",
      locationDenied: "स्थान परवानगी नाकारली. कृपया पत्ता स्वतः भरा.",
      aiUnavailable: "AI पडताळणी उपलब्ध नाही. मॅन्युअल तपासणी सुरू राहील.",
      genericError: "काहीतरी चूक झाली. कृपया पुन्हा प्रयत्न करा.",
    },
    notifications: {
      issueReported: "समस्या यशस्वीरित्या नोंदवली गेली.",
      proofSubmitted: "समन्वयक तपासणीसाठी पुरावा पाठवला.",
      issueVerified: "समस्येची पडताळणी झाली आणि ती सोडवली गेली.",
      loading: "डेटा लोड होत आहे...",
      emptyIssues: "सध्याच्या फिल्टरशी जुळणाऱ्या समस्या नाहीत.",
    },
  },
  bn: {
    nav: {
      reportIssue: "সমস্যা রিপোর্ট করুন",
      dashboard: "ড্যাশবোর্ড",
      analytics: "ওয়ার্ড বিশ্লেষণ",
      about: "সম্পর্কে",
      login: "লগইন",
      language: "ভাষা",
    },
    buttons: {
      submit: "জমা দিন",
      cancel: "বাতিল করুন",
      retry: "আবার চেষ্টা করুন",
      verifyAndClose: "যাচাই করে বন্ধ করুন",
      rejectProof: "প্রমাণ বাতিল করুন",
      startWork: "পরিষ্কার শুরু করুন",
      submitProof: "পরিষ্কারের প্রমাণ জমা দিন",
      assignWorker: "কর্মী নিয়োগ করুন",
      runAiCheck: "AI যাচাই চালান",
      useCurrentLocation: "বর্তমান অবস্থান ব্যবহার করুন",
    },
    forms: {
      issueTitle: "সমস্যার শিরোনাম",
      category: "বিভাগ",
      ward: "ওয়ার্ড",
      address: "ঠিকানা",
      landmark: "ল্যান্ডমার্ক (ঐচ্ছিক)",
      description: "বিবরণ",
      beforePhoto: "পরিষ্কারের আগের ছবি",
      afterPhoto: "পরিষ্কারের পরের ছবি",
      completionNote: "সম্পন্ন নোট",
    },
    categories: {
      overflowing_bin: "উপচে পড়া ডাস্টবিন",
      illegal_dumping: "অবৈধ আবর্জনা ফেলা",
      missed_collection: "আবর্জনা সংগ্রহ বাদ পড়েছে",
      street_litter: "রাস্তার আবর্জনা",
      poor_segregation: "সঠিকভাবে আলাদা না করা বর্জ্য",
      drainage_waste: "ড্রেনেজ সংক্রান্ত বর্জ্য",
    },
    statuses: {
      reported: "রিপোর্ট করা হয়েছে",
      assigned: "নিয়োগকৃত",
      in_progress: "চলমান",
      pending_verification: "যাচাইয়ের অপেক্ষায়",
      resolved: "সমাধান হয়েছে",
    },
    worker: {
      title: "ফিল্ড কর্মীর কাজ",
      subtitle: "নির্ধারিত পরিচ্ছন্নতার কাজ পরিচালনা করুন এবং প্রমাণ আপলোড করুন।",
      instructionsTitle: "ফিল্ড পরিচ্ছন্নতার নির্দেশাবলী",
      instructionStep1: "১. স্থানে পৌঁছে 'পরিষ্কার শুরু করুন' ট্যাপ করুন।",
      instructionStep2: "২. এলাকা পরিষ্কার করে পরিষ্কারের পরের স্পষ্ট ছবি তুলুন।",
      instructionStep3: "৩. সংক্ষিপ্ত নোট লিখে 'পরিষ্কারের প্রমাণ জমা দিন' ট্যাপ করুন।",
      noTasks: "এই মুহূর্তে আপনার জন্য কোনো পরিচ্ছন্নতার কাজ নির্ধারিত নেই।",
      uploadAfterPhoto: "পরিষ্কারের পরের ছবি আপলোড করুন",
    },
    errors: {
      networkError: "নেটওয়ার্ক ত্রুটি। অনুগ্রহ করে সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।",
      imageUploadFailed: "ছবি আপলোড ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
      authError: "প্রমাণীকরণ ব্যর্থ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।",
      permissionDenied: "এই কাজটি করার অনুমতি আপনার নেই।",
      locationDenied: "অবস্থানের অনুমতি প্রত্যাখ্যান করা হয়েছে। অনুগ্রহ করে ঠিকানা লিখুন।",
      aiUnavailable: "AI যাচাই উপলব্ধ নয়। ম্যানুয়াল পর্যালোচনা চলবে।",
      genericError: "কিছু ভুল হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
    },
    notifications: {
      issueReported: "সমস্যাটি সফলভাবে রিপোর্ট করা হয়েছে।",
      proofSubmitted: "সমন্বয়কারীর পর্যালোচনার জন্য প্রমাণ জমা দেওয়া হয়েছে।",
      issueVerified: "সমস্যাটি যাচাই করে সমাধান করা হয়েছে।",
      loading: "ডেটা লোড হচ্ছে...",
      emptyIssues: "বর্তমান ফিল্টারের সাথে কোনো সমস্যা মেলেনি।",
    },
  },
};
