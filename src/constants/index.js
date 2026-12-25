// ─── SAHAAS ROAD SAFETY EDITION — CENTRAL CONFIGURATION & CONSTANTS ───────────
// SECURITY NOTE:
// - Never place private API keys or secrets in EXPO_PUBLIC_* variables or client code.
// - EXPO_PUBLIC_* values are bundled into the mobile app and are strictly public config.
// - Server-side secrets (such as SOTEAI_API_KEY) belong exclusively on the backend proxy.

export const ENV_CONFIG = {
  // Public Cloudinary unsigned upload settings (configured via .env)
  cloudinaryCloudName: (process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || '').trim(),
  cloudinaryUploadPreset: (process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || '').trim(),

  // Configurable SoteAI backend/proxy URL (use developer PC LAN IP for physical Android testing)
  // Example: http://192.168.1.50:8000
  soteaiBaseUrl: (process.env.EXPO_PUBLIC_SOTEAI_URL || '').trim().replace(/\/+$/, ''),
};

// Official Indian Emergency Helpline Numbers
export const EMERGENCY_CONTACTS = {
  national: '112',
  police: '100',
  ambulance: '108',
  fire: '101',
  women: '1091',
  child: '1098',
};

// Demonstration-only local Police Authority credentials
// WARNING: Local prototype credentials ONLY. Not real government authentication.
export const DEMO_POLICE_ACCOUNT = {
  badgeNumber: 'admin',
  password: '1234',
  displayName: 'Demo Police Officer',
  unit: 'Traffic & Road Safety Unit (Demo)',
};

export const APP_CONFIG = {
  name: 'Sahaas',
  subtitle: 'Road Safety Edition',
  tagline: 'Courage to Act. Technology to Help.',
  nameHindi: 'सहास',
  nameTelugu: 'సహాస్',
  nameGujarati: 'સહાસ',
  city: 'Hyderabad',
  state: 'Telangana',
  policeStation: 'Hyderabad City Police Control Room',
  pcr: 'PCR-100 / ERSS-112',
  version: '3.0.0',
  aiEngineName: 'SoteAI',
  aiEngineTagline: 'Powered by SoteAI Decision Support',
};

export const STORAGE_SCHEMA_VERSION = 2;

export const STORAGE_KEYS = {
  schemaVersion: '@sahaas_schema_version',
  session: '@sahaas_session',
  evidence: '@saahas_x_evidence',       // Preserved key for backward-compatible history migration
  claims: '@saahas_x_claims',           // Preserved key for backward-compatible history migration
  timeline: '@saahas_x_timeline',
  firHistory: '@saahas_x_fir_history',  // Preserved key for backward-compatible history migration
  auditLog: '@sahaas_audit_log',
};

export const REPORT_STATUS = {
  DRAFT: 'DRAFT',
  GENERATED: 'GENERATED',
  PENDING_POLICE_REVIEW: 'PENDING POLICE REVIEW',
  REVIEWED: 'REVIEWED',
};

export const INTEGRITY_STATUS = {
  VERIFIED: {
    code: 'VERIFIED',
    color: '#1F6847',
    bg: '#EAF5EF',
    label: 'Verified',
    subLabel: 'Local SHA-256 hash matches the originally recorded hash.',
    icon: 'checkmark-circle-outline',
  },
  MODIFIED: {
    code: 'MODIFIED',
    color: '#9E2929',
    bg: '#FBEDED',
    label: 'Modified',
    subLabel: 'Recalculated SHA-256 hash does not match the stored hash.',
    icon: 'warning-outline',
  },
  UNAVAILABLE: {
    code: 'UNAVAILABLE',
    color: '#53606D',
    bg: '#F1F3F5',
    label: 'Unavailable',
    subLabel: 'Original file or stored hash is unavailable on this device.',
    icon: 'help-circle-outline',
  },
  PENDING: {
    code: 'PENDING',
    color: '#7D5108',
    bg: '#FFF5E3',
    label: 'Pending',
    subLabel: 'Local integrity record is being prepared.',
    icon: 'time-outline',
  },
};

export const INSURANCE_PROVIDERS = [
  { id: 'lic', name: 'LIC India', code: 'LIC', type: 'Public sector' },
  { id: 'bajaj', name: 'Bajaj Allianz', code: 'BAJ', type: 'General' },
  { id: 'hdfc', name: 'HDFC ERGO', code: 'HDFC', type: 'General' },
  { id: 'niac', name: 'National Insurance', code: 'NIC', type: 'Public sector' },
  { id: 'icici', name: 'ICICI Lombard', code: 'ICICI', type: 'General' },
  { id: 'star', name: 'Star Health', code: 'STAR', type: 'Health' },
];

export const COLORS = {
  primary: '#C23030',
  primaryDark: '#A32626',
  primaryLight: '#DC4C4C',
  secondary: '#17212B',
  secondaryLight: '#244B6B',
  policeBlue: '#244B6B',
  policeDark: '#19374F',
  accent: '#7D5108',
  accentLight: '#FFF5E3',
  success: '#1F6847',
  warning: '#7D5108',
  white: '#FFFFFF',
  offWhite: '#F7F8FA',
  lightGray: '#E1E5E9',
  darkGray: '#53606D',
  black: '#101418',
  overlay: 'rgba(16, 20, 24, 0.72)',
  cardBg: '#FFFFFF',
};

export const LANGUAGES = {
  en: 'English',
  hi: 'हिंदी',
  te: 'తెలుగు',
  gu: 'ગુજરાતી',
};

export const STRINGS = {
  en: {
    appTagline: 'Road incident response',
    captureButton: 'Record incident',
    recordingFor: 'Recording for',
    seconds: 'seconds',
    stopRecording: 'Stop and continue',
    question1: 'Is anyone injured?',
    question2: 'Vehicle registration number (optional)',
    question3: 'Number of people involved',
    question4: 'Describe what happened',
    analyzing: 'Analysing incident',
    generatingFIR: 'Preparing preliminary report',
    firReady: 'Preliminary report',
    downloadPDF: 'Download report',
    sharePDF: 'Share report',
    dispatchHelp: 'Emergency coordination',
    police: 'Police (100 / 112)',
    ambulance: 'Ambulance (108)',
    fireBrigade: 'Fire and rescue (101)',
    yes: 'Yes',
    no: 'No',
    enterVehicle: 'e.g. TS 09 AB 1234',
    enterDescription: 'Describe the road incident clearly',
    analyzeAI: 'Analyse incident',
    location: 'Location',
    dateTime: 'Date and time',
    firNumber: 'Report reference',
    howItWorks: 'How it works',
    step1: 'Select Police authority or Citizen mode',
    step2: 'Record 10–30 s geo-tagged incident video',
    step3: 'Complete 4 structured incident details',
    step4: 'Review SoteAI analysis and preliminary report',
    step5: 'Download or share PDF and coordinate help',
  },
  hi: {
    appTagline: 'सड़क सुरक्षा आपातकालीन प्रतिक्रिया',
    captureButton: 'घटना रिकॉर्ड करें',
    recordingFor: 'रिकॉर्डिंग',
    seconds: 'सेकंड',
    stopRecording: 'रोकें और जारी रखें',
    question1: 'क्या कोई घायल है?',
    question2: 'वाहन नंबर (यदि हो)',
    question3: 'शामिल लोगों की संख्या',
    question4: 'क्या हुआ बताएं',
    analyzing: 'SoteAI घटना का विश्लेषण कर रहा है...',
    generatingFIR: 'प्रारंभिक रिपोर्ट बन रही है...',
    firReady: 'प्रारंभिक रिपोर्ट तैयार है',
    downloadPDF: 'PDF डिवाइस में सेव करें',
    sharePDF: 'PDF शेयर करें',
    dispatchHelp: 'आपातकालीन सहायता समन्वय',
    police: 'पुलिस (100 / 112)',
    ambulance: 'एम्बुलेंस (108)',
    fireBrigade: 'अग्निशमन (101)',
    yes: 'हाँ',
    no: 'नहीं',
    enterVehicle: 'जैसे TS 09 AB 1234',
    enterDescription: 'घटना का विवरण दें...',
    analyzeAI: 'SoteAI से विश्लेषण करें →',
    howItWorks: 'यह कैसे काम करता है',
    step1: 'पुलिस या नागरिक मोड चुनें और रिकॉर्ड दबाएं',
    step2: '10–30 सेकंड का जियो-टैग वीडियो रिकॉर्ड करें',
    step3: '4 आसान प्रश्नों का उत्तर दें',
    step4: 'SoteAI प्राथमिकता और प्रारंभिक रिपोर्ट बनाता है',
    step5: 'PDF सेव/शेयर करें और आपातकालीन कॉल करें',
  },
  te: {
    appTagline: 'రోడ్డు భద్రత అత్యవసర స్పందన',
    captureButton: 'సంఘటన రికార్డ్ చేయి',
    yes: 'అవును',
    no: 'కాదు',
    analyzing: 'SoteAI సంఘటనను విశ్లేషిస్తోంది...',
    generatingFIR: 'ప్రాథమిక నివేదిక రూపొందిస్తోంది...',
    firReady: 'నివేదిక సిద్ధం',
    police: 'పోలీసు (100 / 112)',
    ambulance: 'అంబులెన్స్ (108)',
    fireBrigade: 'అగ్నిమాపక (101)',
    analyzeAI: 'SoteAI తో విశ్లేషించు →',
  },
  gu: {
    appTagline: 'રોડ સેફ્ટી તાત્કાલિક પ્રતિસાદ',
    captureButton: 'ઘટના રેકોર્ડ કરો',
    yes: 'હા',
    no: 'ના',
    analyzing: 'SoteAI ઘટનાનું વિશ્લેષણ કરી રહ્યું છે...',
    generatingFIR: 'પ્રાથમિક રિપોર્ટ તૈયાર થઈ રહ્યો છે...',
    firReady: 'રિપોર્ટ તૈયાર છે',
    police: 'પોલીસ (100 / 112)',
    ambulance: 'એમ્બ્યુલન્સ (108)',
    fireBrigade: 'ફાયર બ્રિગેડ (101)',
    analyzeAI: 'SoteAI વડે વિશ્લેષણ કરો →',
  },
};
