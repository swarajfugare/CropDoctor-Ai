export const LOCALES = ["mr", "hi", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "mr";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3002").replace(
  /\/$/,
  "",
);

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export interface Dictionary {
  localeName: string;
  nav: {
    home: string;
    diseases: string;
    blog: string;
    advisories: string;
    about: string;
    contact: string;
    download: string;
  };
  seo: {
    siteTitle: string;
    siteDescription: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    ctaDownload: string;
    ctaDiseases: string;
    disclaimerTitle: string;
    disclaimerBody: string;
  };
  sections: {
    featuresTitle: string;
    howItWorksTitle: string;
    supportedCropsTitle: string;
    supportedCropsNote: string;
    latestBlogsTitle: string;
    viewAll: string;
    downloadTitle: string;
    downloadBody: string;
    downloadCta: string;
    downloadReadyNote: string;
    downloadUnavailable: string;
    downloadNote: string;
  };
  features: { title: string; body: string }[];
  steps: { num: string; title: string; body: string }[];
  supportedCrops: string[];
  diseases: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    cropPlaceholder: string;
    searchBtn: string;
    empty: string;
    back: string;
    symptoms: string;
    prevention: string;
    guidance: string;
    source: string;
    reviewedBy: string;
    translationMissing: string;
  };
  blog: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    searchBtn: string;
    empty: string;
    back: string;
    readMore: string;
    prev: string;
    next: string;
  };
  advisories: {
    title: string;
    subtitle: string;
    safetyNote: string;
    empty: string;
  };
  about: {
    title: string;
    intro: string;
    principlesTitle: string;
    principles: string[];
  };
  contact: {
    title: string;
    subtitle: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    submit: string;
    sending: string;
    validationError: string;
    successMessage: string;
    unavailableError: string;
    rateLimitedError: string;
    genericError: string;
  };
  legal: {
    privacyTitle: string;
    privacyBody: string[];
    termsTitle: string;
    termsBody: string[];
  };
  footer: {
    tagline: string;
    privacy: string;
    terms: string;
    disclaimer: string;
  };
}

export const DICTIONARIES: Record<Locale, Dictionary> = {
  mr: {
    localeName: "मराठी",
    nav: {
      home: "मुख्यपृष्ठ",
      diseases: "पीक रोग ग्रंथालय",
      blog: "लेख",
      advisories: "सल्ला",
      about: "माहिती",
      contact: "संपर्क",
      download: "ॲप डाउनलोड",
    },
    seo: {
      siteTitle: "CropDoctor AI — शेतकऱ्यांसाठी पीक आरोग्य सहाय्यक",
      siteDescription:
        "मराठी, हिंदी आणि इंग्रजीमध्ये डिजिटल पीक आरोग्य नोंद, AI-आधारित प्राथमिक तपासणी, आणि तपासलेला शेती सल्ला.",
    },
    hero: {
      eyebrow: "डिजिटल पीक आरोग्य नोंद",
      title: "तुमच्या पिकांचे आरोग्य समजून घ्या, वेळेत काळजी घ्या.",
      subtitle:
        "CropDoctor AI हे मराठी, हिंदी आणि इंग्रजीमध्ये शेतकऱ्यांसाठी तयार केलेले पीक नोंद, प्राथमिक रोग तपासणी आणि तपासलेल्या शेती मार्गदर्शनाचे व्यासपीठ आहे.",
      ctaDownload: "अँड्रॉइड ॲप डाउनलोड करा",
      ctaDiseases: "पीक रोग ग्रंथालय पहा",
      disclaimerTitle: "महत्त्वाची माहिती:",
      disclaimerBody:
        "सध्याचे AI मॉडेल (mobilenetv3-small-v1) केवळ प्रयोगात्मक प्राथमिक तपासणीसाठी आहे. नियंत्रित चाचणी अचूकता 98.71% असली तरी प्रत्यक्ष शेतातील चाचणीत ती 32.75% नोंदवली गेली आहे. हा निश्चित रोगनिदान नाही; शंका असल्यास कृषी तज्ञ किंवा KVK चा सल्ला घ्या.",
    },
    sections: {
      featuresTitle: "प्रमुख वैशिष्ट्ये",
      howItWorksTitle: "हे कसे कार्य करते?",
      supportedCropsTitle: "सध्या समर्थित पिके",
      supportedCropsNote:
        "सध्याच्या प्रयोगात्मक बेसलाइन मॉडेलमध्ये केवळ वर नमूद केलेल्या पिकांच्या निवडक वर्गांचा समावेश आहे.",
      latestBlogsTitle: "ताजे प्रकाशित लेख",
      viewAll: "सर्व पहा",
      downloadTitle: "अँड्रॉइड ॲप डाउनलोड",
      downloadBody:
        "शेतातील इंटरनेटशिवाय नोंदी ठेवण्यासाठी, पीक डायरी, खर्च नोंद आणि प्राथमिक पानांच्या तपासणीसाठी CropDoctor AI अँड्रॉइड ॲप आता डाउनलोडसाठी उपलब्ध आहे.",
      downloadCta: "लेटेस्ट APK डाउनलोड करा",
      downloadReadyNote: "सत्यापित व स्वाक्षरी केलेला प्रोडक्शन Android रिलीझ APK.",
      downloadUnavailable: "सध्या सत्यापित रिलीझ APK उपलब्ध नाही (लवकरच येत आहे).",
      downloadNote:
        "सुरक्षिततेसाठी आम्ही फक्त तपासलेले आणि स्वाक्षरी केलेले रिलीझ APK येथे देतो. डीबग बिल्ड सार्वजनिक डाउनलोड म्हणून दिले जात नाही.",
    },
    features: [
      {
        title: "AI पीक रोग स्कॅनर",
        body: "पानाच्या फोटोची गुणवत्ता तपासून समर्थित रोग लक्षणांचे प्राथमिक संकेत देते आणि अनिश्चित असल्यास स्पष्टपणे नकार देते.",
      },
      {
        title: "डिजिटल फार्म हेल्थ रेकॉर्ड",
        body: "शेत, प्लॉट, पीक, स्कॅन अहवाल आणि नोंदी एकाच सुरक्षित ठिकाणी जतन करा.",
      },
      {
        title: "पीक आरोग्य टाइमलाइन",
        body: "लागवडीपासून आजपर्यंतची स्कॅन, डायरी आणि फॉलो-अप नोंदी कालक्रमानुसार पहा.",
      },
      {
        title: "तपासलेला कृषी सल्ला",
        body: "केवळ पुनरावलोकन केलेले आणि मंजूर झालेले प्रतिबंधात्मक मार्गदर्शनच शेतकऱ्यांना दाखवले जाते.",
      },
      {
        title: "पीक रोग ग्रंथालय",
        body: "मराठी, हिंदी आणि इंग्रजीमध्ये सोप्या भाषेत लक्षणे आणि प्रतिबंधात्मक माहिती.",
      },
      {
        title: "शेती खर्च नोंद",
        body: "बियाणे, खते, मजुरी, सिंचन आणि इतर खर्चाचा प्लॉट व पीकनिहाय हिशोब ठेवा.",
      },
    ],
    steps: [
      { num: "01", title: "पीक निवडा", body: "तुमचे शेत, प्लॉट आणि नोंदवलेले पीक निवडा." },
      { num: "02", title: "फोटो घ्या किंवा अपलोड करा", body: "स्वच्छ प्रकाशात पानाचा स्पष्ट फोटो घ्या." },
      { num: "03", title: "गुणवत्ता व प्राथमिक तपासणी", body: "सिस्टम फोटोची स्पष्टता आणि समर्थित रोग लक्षणे तपासते." },
      { num: "04", title: "अनिश्चितता हाताळणी", body: "खात्री नसल्यास चुकीचा अंदाज न देता स्पष्टपणे सांगते." },
      { num: "05", title: "शैक्षणिक पुढील पायऱ्या", body: "केवळ पुनरावलोकन केलेली प्रतिबंधात्मक माहिती दाखवते." },
    ],
    supportedCrops: ["टोमॅटो (Tomato)", "बटाटा (Potato)", "मका (Corn)"],
    diseases: {
      title: "पीक रोग ग्रंथालय",
      subtitle: "केवळ पुनरावलोकन करून प्रकाशित केलेली पीक रोग माहिती येथे दाखवली जाते.",
      searchPlaceholder: "रोग किंवा लक्षण शोधा…",
      cropPlaceholder: "पीक नाव…",
      searchBtn: "शोधा",
      empty: "या भाषेत सध्या कोणतीही प्रकाशित रोग माहिती उपलब्ध नाही.",
      back: "← रोग ग्रंथालयाकडे परत",
      symptoms: "लक्षणे",
      prevention: "प्रतिबंधात्मक उपाय",
      guidance: "सामान्य व्यवस्थापन मार्गदर्शन",
      source: "संदर्भ स्रोत",
      reviewedBy: "पुनरावलोकन",
      translationMissing:
        "या भाषेतील भाषांतर उपलब्ध नसल्यामुळे दुसऱ्या भाषेतील मजकूर परस्पर दाखवला जात नाही.",
    },
    blog: {
      title: "शेती लेख व मार्गदर्शन",
      subtitle: "केवळ प्रकाशित झालेले शैक्षणिक लेख येथे उपलब्ध आहेत.",
      searchPlaceholder: "लेख शोधा…",
      searchBtn: "शोधा",
      empty: "या भाषेत सध्या कोणताही प्रकाशित लेख उपलब्ध नाही.",
      back: "← सर्व लेखांकडे परत",
      readMore: "संपूर्ण वाचा",
      prev: "मागील",
      next: "पुढील",
    },
    advisories: {
      title: "तपासलेला कृषी सल्ला",
      subtitle: "केवळ मंजूर झालेला आणि प्रकाशित रोग माहितीशी जोडलेला सल्ला येथे दाखवला जातो.",
      safetyNote:
        "सुरक्षा सूचना: CropDoctor AI कोणतेही असत्यापित कीटकनाशक डोस किंवा रासायनिक उपचार लिहून देत नाही. स्थानिक कृषी अधिकारी किंवा KVK चा सल्ला घ्या.",
      empty: "या भाषेत सध्या कोणताही मंजूर सल्ला उपलब्ध नाही.",
    },
    about: {
      title: "CropDoctor AI बद्दल",
      intro:
        "CropDoctor AI हे शेतकऱ्यांना मराठी, हिंदी आणि इंग्रजीमध्ये सोपी, सुरक्षित आणि ऑफलाइन-पूरक पीक आरोग्य नोंद ठेवण्यासाठी बनवले जात असलेले तंत्रज्ञान व्यासपीठ आहे.",
      principlesTitle: "आमची तत्त्वे",
      principles: [
        "AI प्राथमिक तपासणी म्हणजे निश्चित रोगनिदान नाही — अनिश्चितता नेहमी स्पष्ट दाखवली जाते.",
        "कोणतेही असत्यापित कीटकनाशक डोस किंवा रासायनिक उपाय दिले जात नाहीत.",
        "शेतकऱ्यांचे फोटो आणि वैयक्तिक नोंदी खाजगी आणि सुरक्षित ठेवल्या जातात.",
        "मराठी भाषेला प्राधान्य देऊन हिंदी आणि इंग्रजीमध्ये पूर्ण समर्थन दिले जाते.",
      ],
    },
    contact: {
      title: "संपर्क साधा",
      subtitle: "अभिप्राय, माहिती किंवा सहकार्यासाठी खालील संदेश पाठवा.",
      name: "पूर्ण नाव",
      email: "ईमेल पत्ता",
      subject: "विषय",
      message: "तुमचा संदेश",
      submit: "संदेश पाठवा",
      sending: "पाठवत आहे…",
      validationError: "कृपया नाव, वैध ईमेल, विषय आणि किमान 10 अक्षरांचा संदेश भरा.",
      successMessage: "तुमचा संदेश CropDoctor AI टीमकडे यशस्वीपणे पाठवला गेला आहे.",
      unavailableError:
        "ईमेल सेवा सध्या कॉन्फिगर केलेली नाही. कृपया नंतर पुन्हा प्रयत्न करा.",
      rateLimitedError:
        "खूप जास्त संदेश पाठवले गेले आहेत. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.",
      genericError: "संदेश पाठवताना त्रुटी आली. कृपया पुन्हा प्रयत्न करा.",
    },
    legal: {
      privacyTitle: "गोपनीयता धोरण",
      privacyBody: [
        "खाते व ओळख डेटा: नोंदणी व लॉगिनसाठी ईमेल पत्ता आणि Supabase Auth द्वारे तयार केलेला युझर आयडी वापरला जातो. पासवर्ड कधीही साध्या मजकुरात साठवले जात नाहीत.",
        "प्रोफाइल व शेती डेटा: शेतकऱ्याचे नाव, ऐच्छिक फोन क्रमांक, जिल्हा/राज्य, पसंतीची भाषा, शेत/प्लॉट/पीक नोंदी, शेती डायरी, खर्च आणि फॉलो-अप नोंदी केवळ संबंधित खात्यापुरत्या मर्यादित ठेवल्या जातात.",
        "कॅमेरा व फोटो वापर: पिकांच्या पानांचे फोटो कॅमेरा (CAMERA परवानगी) किंवा गॅलरीमधून केवळ तुम्ही स्कॅन सबमिट केल्यावर घेतले जातात. फोटो खाजगी Supabase स्टोरेजमध्ये सुरक्षित ठेवले जातात आणि सार्वजनिक केले जात नाहीत.",
        "AI विश्लेषण (Google Gemini API): तुम्ही स्कॅनसाठी पाठवलेला पानांचा फोटो प्राथमिक दृश्य तपासणीसाठी सर्व्हरमार्फत Google Gemini API कडे पाठवला जातो. AI निष्कर्ष हे केवळ प्राथमिक मार्गदर्शन आहेत, निश्चित निदान नाहीत.",
        "सुरक्षा व ऑफलाइन सिंक: सर्व नेटवर्क संवाद HTTPS द्वारे एनक्रिप्टेड असतो. डिव्हाइसवरील टोकन Android Keystore ने सुरक्षित ठेवले जातात आणि स्थानिक Room डेटा बॅकअपमधून वगळलेला आहे.",
        "डेटा हटवण्याची विनंती: तुमचे खाते किंवा डेटा हटवण्यासाठी कृपया या वेबसाइटवरील संपर्क (Contact) पृष्ठाद्वारे विनंती पाठवा.",
        "संपर्क फॉर्म डेटा: नाव, ईमेल व संदेश केवळ तुमच्या चौकशीला ईमेलद्वारे उत्तर देण्यासाठी वापरले जातात आणि डेटाबेसमध्ये साठवले जात नाहीत.",
      ],
      termsTitle: "वापर अटी व शर्ती",
      termsBody: [
        "CropDoctor AI वरील AI-आधारित निष्कर्ष हे केवळ प्राथमिक व शैक्षणिक तपासणीसाठी आहेत, निश्चित कृषी रोगनिदान नाहीत.",
        "रासायनिक फवारणी किंवा गंभीर पीक नुकसानीसाठी नेहमी प्रमाणित कृषी अधिकारी किंवा KVK चा सल्ला घ्या.",
        "मंच सध्या विकासाच्या व चाचणीच्या टप्प्यात आहे.",
      ],
    },
    footer: {
      tagline: "मराठी, हिंदी आणि इंग्रजीमध्ये सुरक्षित डिजिटल पीक आरोग्य नोंद.",
      privacy: "गोपनीयता धोरण",
      terms: "वापर अटी",
      disclaimer: "AI प्राथमिक तपासणी ही निश्चित रोगनिदान नाही.",
    },
  },
  hi: {
    localeName: "हिंदी",
    nav: {
      home: "होम",
      diseases: "फसल रोग पुस्तकालय",
      blog: "लेख",
      advisories: "सलाह",
      about: "परिचय",
      contact: "संपर्क",
      download: "ऐप डाउनलोड",
    },
    seo: {
      siteTitle: "CropDoctor AI — किसानों के लिए फसल स्वास्थ्य सहायक",
      siteDescription:
        "मराठी, हिंदी और अंग्रेजी में डिजिटल फसल स्वास्थ्य रिकॉर्ड, AI-आधारित प्रारंभिक जांच और समीक्षित कृषि सलाह।",
    },
    hero: {
      eyebrow: "डिजिटल फसल स्वास्थ्य रिकॉर्ड",
      title: "अपनी फसलों का स्वास्थ्य समझें, समय पर देखभाल करें।",
      subtitle:
        "CropDoctor AI मराठी, हिंदी और अंग्रेजी में किसानों के लिए फसल रिकॉर्ड, प्रारंभिक रोग जांच और समीक्षित कृषि मार्गदर्शन का मंच है।",
      ctaDownload: "एंड्रॉइड ऐप डाउनलोड करें",
      ctaDiseases: "फसल रोग पुस्तकालय देखें",
      disclaimerTitle: "महत्वपूर्ण सूचना:",
      disclaimerBody:
        "वर्तमान AI मॉडल (mobilenetv3-small-v1) केवल प्रायोगिक प्रारंभिक जांच के लिए है। नियंत्रित परीक्षण में सटीकता 98.71% है, लेकिन वास्तविक खेत के परीक्षण में यह 32.75% दर्ज हुई है। यह निश्चित निदान नहीं है; शंका होने पर कृषि विशेषज्ञ या KVK से सलाह लें।",
    },
    sections: {
      featuresTitle: "प्रमुख विशेषताएं",
      howItWorksTitle: "यह कैसे काम करता है?",
      supportedCropsTitle: "वर्तमान समर्थित फसलें",
      supportedCropsNote:
        "वर्तमान प्रायोगिक बेसलाइन मॉडल में केवल उपरोक्त फसलों की चुनिंदा श्रेणियां शामिल हैं।",
      latestBlogsTitle: "ताजा प्रकाशित लेख",
      viewAll: "सभी देखें",
      downloadTitle: "एंड्रॉइड ऐप डाउनलोड",
      downloadBody:
        "बिना इंटरनेट के खेती रिकॉर्ड, डायरी, खर्च और प्रारंभिक पत्ती जांच के लिए CropDoctor AI एंड्रॉइड ऐप अब डाउनलोड के लिए उपलब्ध है।",
      downloadCta: "नवीनतम APK डाउनलोड करें",
      downloadReadyNote: "सत्यापित और हस्ताक्षरित प्रोडक्शन Android रिलीज़ APK।",
      downloadUnavailable: "अभी सत्यापित रिलीज़ APK उपलब्ध नहीं है (जल्द आ रहा है)।",
      downloadNote:
        "सुरक्षा के लिए केवल सत्यापित रिलीज़ APK ही सार्वजनिक रूप से उपलब्ध कराया जाएगा। डीबग बिल्ड को रिलीज़ के रूप में साझा नहीं किया जाता।",
    },
    features: [
      { title: "AI फसल रोग स्कैनर", body: "फोटो गुणवत्ता जांचता है और अनिश्चित होने पर स्पष्ट रूप से रुक जाता है।" },
      { title: "डिजिटल फार्म हेल्थ रिकॉर्ड", body: "खेत, प्लॉट, फसल और स्कैन रिपोर्ट एक सुरक्षित स्थान पर सहेजें।" },
      { title: "फसल स्वास्थ्य टाइमलाइन", body: "बुवाई से अब तक के स्कैन, डायरी और फॉलो-अप क्रम से देखें।" },
      { title: "समीक्षित कृषि सलाह", body: "केवल समीक्षित और स्वीकृत निवारक मार्गदर्शन दिखाया जाता है।" },
      { title: "फसल रोग पुस्तकालय", body: "मराठी, हिंदी और अंग्रेजी में सरल लक्षण और रोकथाम जानकारी।" },
      { title: "खेती खर्च ट्रैकिंग", body: "बीज, उर्वरक, मजदूरी और सिंचाई खर्च का फसलवार रिकॉर्ड रखें।" },
    ],
    steps: [
      { num: "01", title: "फसल चुनें", body: "अपना खेत, प्लॉट और फसल चुनें।" },
      { num: "02", title: "फोटो लें या अपलोड करें", body: "अच्छी रोशनी में पत्ती की स्पष्ट फोटो लें।" },
      { num: "03", title: "गुणवत्ता और प्रारंभिक जांच", body: "सिस्टम फोटो स्पष्टता और समर्थित संकेत जांचता है।" },
      { num: "04", title: "अनिश्चितता पर रोक", body: "कम विश्वास होने पर गलत अनुमान नहीं दिया जाता।" },
      { num: "05", title: "शैक्षणिक अगले कदम", body: "केवल समीक्षित निवारक जानकारी दिखाई जाती है।" },
    ],
    supportedCrops: ["टमाटर (Tomato)", "आलू (Potato)", "मक्का (Corn)"],
    diseases: {
      title: "फसल रोग पुस्तकालय",
      subtitle: "केवल समीक्षित और प्रकाशित फसल रोग जानकारी यहां दिखाई जाती है।",
      searchPlaceholder: "रोग या लक्षण खोजें…",
      cropPlaceholder: "फसल का नाम…",
      searchBtn: "खोजें",
      empty: "इस भाषा में अभी कोई प्रकाशित रोग जानकारी उपलब्ध नहीं है।",
      back: "← रोग पुस्तकालय पर वापस जाएं",
      symptoms: "लक्षण",
      prevention: "रोकथाम के उपाय",
      guidance: "सामान्य प्रबंधन मार्गदर्शन",
      source: "संदर्भ स्रोत",
      reviewedBy: "समीक्षा",
      translationMissing: "इस भाषा का अनुवाद उपलब्ध नहीं होने पर दूसरी भाषा का पाठ नहीं दिखाया जाता।",
    },
    blog: {
      title: "कृषि लेख और मार्गदर्शन",
      subtitle: "यहां केवल प्रकाशित शैक्षणिक लेख उपलब्ध हैं।",
      searchPlaceholder: "लेख खोजें…",
      searchBtn: "खोजें",
      empty: "इस भाषा में अभी कोई प्रकाशित लेख उपलब्ध नहीं है।",
      back: "← सभी लेखों पर वापस जाएं",
      readMore: "पूरा पढ़ें",
      prev: "पिछला",
      next: "अगला",
    },
    advisories: {
      title: "समीक्षित कृषि सलाह",
      subtitle: "केवल स्वीकृत और प्रकाशित रोग जानकारी से जुड़ी सलाह दिखाई जाती है।",
      safetyNote:
        "सुरक्षा सूचना: CropDoctor AI कोई असत्यापित कीटनाशक खुराक या रासायनिक उपचार नहीं सुझाता। स्थानीय कृषि अधिकारी या KVK से सलाह लें।",
      empty: "इस भाषा में अभी कोई स्वीकृत सलाह उपलब्ध नहीं है।",
    },
    about: {
      title: "CropDoctor AI के बारे में",
      intro:
        "CropDoctor AI किसानों को मराठी, हिंदी और अंग्रेजी में सरल, सुरक्षित और ऑफलाइन-सहायक फसल स्वास्थ्य रिकॉर्ड रखने में मदद करने के लिए बनाया जा रहा है।",
      principlesTitle: "हमारे सिद्धांत",
      principles: [
        "AI प्रारंभिक जांच निश्चित निदान नहीं है — अनिश्चितता स्पष्ट दिखाई जाती है।",
        "कोई असत्यापित कीटनाशक खुराक या रासायनिक उपचार नहीं दिया जाता।",
        "किसानों की तस्वीरें और रिकॉर्ड निजी और सुरक्षित रखे जाते हैं।",
        "मराठी को प्राथमिकता देते हुए हिंदी और अंग्रेजी का पूर्ण समर्थन।",
      ],
    },
    contact: {
      title: "संपर्क करें",
      subtitle: "सुझाव या जानकारी के लिए संदेश भेजें।",
      name: "पूरा नाम",
      email: "ईमेल पता",
      subject: "विषय",
      message: "आपका संदेश",
      submit: "संदेश भेजें",
      sending: "भेजा जा रहा है…",
      validationError: "कृपया नाम, वैध ईमेल, विषय और कम से कम 10 अक्षरों का संदेश लिखें।",
      successMessage: "आपका संदेश CropDoctor AI टीम को सफलतापूर्वक भेज दिया गया है।",
      unavailableError: "ईमेल सेवा अभी कॉन्फ़िगर नहीं है। कृपया बाद में पुनः प्रयास करें।",
      rateLimitedError: "बहुत अधिक संदेश भेजे गए हैं। कृपया थोड़ी देर बाद प्रयास करें।",
      genericError: "संदेश भेजने में त्रुटि हुई। कृपया पुनः प्रयास करें।",
    },
    legal: {
      privacyTitle: "गोपनीयता नीति",
      privacyBody: [
        "खाता और पहचान डेटा: पंजीकरण और लॉगिन के लिए ईमेल पता और Supabase Auth द्वारा जारी उपयोगकर्ता आईडी उपयोग की जाती है। पासवर्ड कभी भी सादे पाठ में संग्रहीत नहीं होते।",
        "प्रोफ़ाइल और कृषि रिकॉर्ड: किसान का नाम, वैकल्पिक फ़ोन नंबर, जिला/राज्य, पसंदीदा भाषा, खेत/प्लॉट/फसल विवरण, डायरी, खर्च और फॉलो-अप रिकॉर्ड केवल अधिकृत खाते तक सीमित रहते हैं।",
        "कैमरा और फ़ोटो उपयोग: फसल/पत्ती की तस्वीरें कैमरा (CAMERA अनुमति) या गैलरी से केवल तभी ली जाती हैं जब आप स्कैन सबमिट करते हैं। तस्वीरें निजी Supabase स्टोरेज में रखी जाती हैं और सार्वजनिक नहीं की जातीं।",
        "AI विश्लेषण (Google Gemini API): आपके द्वारा भेजा गया पत्ती का फ़ोटो प्रारंभिक दृश्य जांच के लिए सर्वर के माध्यम से Google Gemini API को भेजा जाता है। AI परिणाम केवल प्रारंभिक जानकारी हैं, निश्चित निदान नहीं।",
        "सुरक्षा और ऑफ़लाइन सिंक: सभी नेटवर्क संचार HTTPS द्वारा एन्क्रिप्टेड हैं। डिवाइस पर टोकन Android Keystore से सुरक्षित रहते हैं और स्थानीय Room डेटा क्लाउड बैकअप से बाहर रखा गया है।",
        "डेटा हटाने का अनुरोध: अपने खाते या डेटा को हटाने का अनुरोध करने के लिए कृपया वेबसाइट के संपर्क (Contact) पृष्ठ के माध्यम से संपर्क करें।",
        "संपर्क फ़ॉर्म डेटा: नाम, ईमेल और संदेश केवल आपकी पूछताछ का उत्तर देने के लिए उपयोग किए जाते हैं और डेटाबेस में संग्रहीत नहीं होते।",
      ],
      termsTitle: "नियम और शर्तें",
      termsBody: [
        "CropDoctor AI के AI परिणाम केवल प्रारंभिक और शैक्षणिक जानकारी के लिए हैं, निश्चित निदान नहीं।",
        "रासायनिक उपचार के लिए हमेशा प्रमाणित कृषि अधिकारी या KVK से परामर्श करें।",
        "यह मंच अभी विकास और परीक्षण चरण में है।",
      ],
    },
    footer: {
      tagline: "मराठी, हिंदी और अंग्रेजी में सुरक्षित डिजिटल फसल स्वास्थ्य रिकॉर्ड।",
      privacy: "गोपनीयता नीति",
      terms: "नियम व शर्तें",
      disclaimer: "AI प्रारंभिक जांच निश्चित रोगनिदान नहीं है।",
    },
  },
  en: {
    localeName: "English",
    nav: {
      home: "Home",
      diseases: "Disease Library",
      blog: "Blog",
      advisories: "Advisories",
      about: "About",
      contact: "Contact",
      download: "Download App",
    },
    seo: {
      siteTitle: "CropDoctor AI — Digital Farm Health Record for Farmers",
      siteDescription:
        "Multilingual (Marathi, Hindi, English) crop health records, experimental AI screening, and reviewed agricultural guidance.",
    },
    hero: {
      eyebrow: "Digital Farm Health Record",
      title: "Understand your crop health. Act with reviewed guidance.",
      subtitle:
        "CropDoctor AI is a multilingual platform built in Marathi, Hindi, and English for farm records, experimental leaf screening, and reviewed agricultural education.",
      ctaDownload: "Download Android App",
      ctaDiseases: "Explore Crop Diseases",
      disclaimerTitle: "Important Notice:",
      disclaimerBody:
        "The current AI model (mobilenetv3-small-v1) is an experimental screening baseline. Controlled PlantVillage test accuracy is 98.71%, while realistic PlantDoc field-test accuracy is 32.75%. It is NOT a guaranteed diagnosis — always consult a local agriculture officer or KVK.",
    },
    sections: {
      featuresTitle: "Platform Features",
      howItWorksTitle: "How It Works",
      supportedCropsTitle: "Currently Supported Crops",
      supportedCropsNote:
        "The current experimental baseline model covers selected disease classes for the crops listed above only.",
      latestBlogsTitle: "Latest Published Articles",
      viewAll: "View all",
      downloadTitle: "Android App Download",
      downloadBody:
        "Track farms, plots, crops, diary entries, expenses, and offline-friendly crop screening with the CropDoctor AI Android application.",
      downloadCta: "Download Latest APK",
      downloadReadyNote: "Verified, signed production Android release APK.",
      downloadUnavailable: "No verified release APK is currently published (coming soon).",
      downloadNote:
        "Only verified, signed release APKs will be linked here. Debug builds are intentionally never published as production downloads.",
    },
    features: [
      { title: "AI Crop Disease Scanner", body: "Checks image quality first and abstains when identification is unreliable." },
      { title: "Digital Farm Health Record", body: "Keep farms, plots, crops, and scan reports organized securely." },
      { title: "Crop Health Timeline", body: "Review scans, diary notes, and follow-ups chronologically." },
      { title: "Agricultural Advisory", body: "Shows only reviewed and approved preventive guidance." },
      { title: "Disease Knowledge Library", body: "Plain-language symptoms and prevention in Marathi, Hindi, and English." },
      { title: "Farm Expense Tracking", body: "Record seeds, fertilizers, labor, irrigation, and transport expenses." },
    ],
    steps: [
      { num: "01", title: "Select Crop", body: "Choose your farm, plot, and registered crop." },
      { num: "02", title: "Capture or Upload Leaf", body: "Take a clear leaf photo in natural daylight." },
      { num: "03", title: "Quality & Indicator Check", body: "The system evaluates image clarity and supported indicators." },
      { num: "04", title: "Abstain When Unreliable", body: "Low-confidence results are flagged rather than guessed." },
      { num: "05", title: "Educational Next Steps", body: "Reviewed preventive guidance is shown where available." },
    ],
    supportedCrops: ["Tomato", "Potato", "Corn"],
    diseases: {
      title: "Crop Disease Library",
      subtitle: "Displays only reviewed and published disease knowledge entries.",
      searchPlaceholder: "Search disease or symptom…",
      cropPlaceholder: "Crop name…",
      searchBtn: "Search",
      empty: "No published disease entries are currently available in this language.",
      back: "← Back to Disease Library",
      symptoms: "Symptoms",
      prevention: "Prevention",
      guidance: "General Management Guidance",
      source: "Source Reference",
      reviewedBy: "Reviewed by",
      translationMissing:
        "When a translation is unavailable in this language, another language is not silently substituted.",
    },
    blog: {
      title: "Agricultural Blog",
      subtitle: "Published educational articles only.",
      searchPlaceholder: "Search articles…",
      searchBtn: "Search",
      empty: "No published blog articles are currently available in this language.",
      back: "← Back to all articles",
      readMore: "Read more",
      prev: "Previous",
      next: "Next",
    },
    advisories: {
      title: "Reviewed Agricultural Advisories",
      subtitle: "Shows only approved advisories linked to published disease knowledge.",
      safetyNote:
        "Safety notice: CropDoctor AI never provides unverified pesticide dosages or chemical prescriptions. Consult a local agriculture officer or KVK.",
      empty: "No approved advisories are currently available in this language.",
    },
    about: {
      title: "About CropDoctor AI",
      intro:
        "CropDoctor AI is being developed to help farmers maintain practical, offline-aware crop health records in Marathi, Hindi, and English.",
      principlesTitle: "Core Principles",
      principles: [
        "AI screening outputs are experimental indicators, not confirmed diagnoses.",
        "No unverified pesticide dosages or chemical prescriptions.",
        "Farmer scan images and records remain private and access-controlled.",
        "Marathi-first experience with full Hindi and English support.",
      ],
    },
    contact: {
      title: "Contact",
      subtitle: "Send feedback or questions using the form below.",
      name: "Full Name",
      email: "Email Address",
      subject: "Subject",
      message: "Message",
      submit: "Send Message",
      sending: "Sending…",
      validationError:
        "Please enter your name, a valid email, a subject, and a message of at least 10 characters.",
      successMessage: "Your message has been delivered to the CropDoctor AI team.",
      unavailableError:
        "Email delivery is not currently configured. Please try again later.",
      rateLimitedError:
        "Too many submissions. Please wait before trying again.",
      genericError: "Unable to send your message right now. Please try again.",
    },
    legal: {
      privacyTitle: "Privacy Policy",
      privacyBody: [
        "Account & Identity Data: Email address and Supabase Auth user ID are used for registration, login, and session management. Passwords are never stored in plain text.",
        "Profile & Farm Records: Farmer full name, optional phone number, district/state, preferred language, farm/plot/crop records, farm diary, expense logs, and follow-up records are scoped strictly to the authenticated farmer account.",
        "Camera & Photo Handling: Crop and leaf images are captured via CAMERA permission or selected from your device gallery only when you submit a scan. Images are stored in private Supabase Storage and are never exposed publicly.",
        "AI Image Processing (Google Gemini API): Submitted crop leaf images are transmitted securely through our backend to the Google Gemini API for preliminary visual screening. AI outputs are informational screening indicators, not guaranteed diagnoses.",
        "Security & Local Storage: All network traffic uses HTTPS. Session tokens on Android are protected with Android Keystore encryption, and local Room offline data is excluded from Android cloud backup.",
        "Data Deletion Requests: To request deletion of your account or stored farm/scan records, please submit a request via the Contact page on this website.",
        "Contact Form Data: Name, email, subject, and message submitted on the Contact page are used solely to respond via email and are not stored in the database.",
      ],
      termsTitle: "Terms & Conditions",
      termsBody: [
        "AI-generated outputs on CropDoctor AI are experimental screening indicators, not guaranteed diagnoses.",
        "Always consult qualified agricultural officers or KVK before chemical interventions.",
        "This platform is currently under active development and evaluation.",
      ],
    },
    footer: {
      tagline: "Privacy-first multilingual digital farm health records.",
      privacy: "Privacy Policy",
      terms: "Terms & Conditions",
      disclaimer: "AI screening is not a guaranteed diagnosis.",
    },
  },
};
