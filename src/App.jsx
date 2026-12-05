import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import {
  Activity, Bell, ChevronDown, CircleHelp, Contact as ContactIcon, HeartPulse,
  LayoutDashboard, Leaf, MapPin, Menu, MessageCircle, PawPrint, Plus, Search, Trash2,
  Settings as SettingsIcon, ShieldPlus, Stethoscope, Syringe, X, BarChart3,
  FileText, Cpu, LogOut
} from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import 'leaflet/dist/leaflet.css';
import { assessAnimal, createAnimal, createAccount, createContactMessage, createModuleRecord, createOutbreakReport, createSupportTicket, deleteAnimal as deleteAnimalRequest, getAnimals, getAssessments, getModuleRecords, getOutbreakReports, getProjectSettings, getSupportTickets, googleLogin as googleLoginRequest, login as loginRequest, saveAssessment, saveProjectSettings, sendChat } from './services';
import './App.css';

const demoAnimals = [];

function formatAnimalAge(animal) {
  if (animal.dateOfBirth) {
    const birthDate = new Date(animal.dateOfBirth);
    if (!Number.isNaN(birthDate.getTime()) && birthDate <= new Date()) {
      const today = new Date();
      let years = today.getFullYear() - birthDate.getFullYear();
      if (today.getMonth() < birthDate.getMonth() || (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())) years--;
      return `${years} ${years === 1 ? 'year' : 'years'}`;
    }
  }
  if (Number.isFinite(Number(animal.age)) && animal.age !== '' && animal.age !== null) {
    const years = Number(animal.age);
    return `${years} ${years === 1 ? 'year' : 'years'}`;
  }
  return animal.age || 'Not recorded';
}

const translations = {
  Tamil: {
    Dashboard:'முகப்பு பலகை','My Livestock':'என் கால்நடைகள்','Add Livestock':'கால்நடை சேர்க்க','AI Disease Detection':'AI நோய் கண்டறிதல்',
    'Health Monitoring':'உடல்நல கண்காணிப்பு','Fertility Management':'இனப்பெருக்க மேலாண்மை','Nutrition Monitoring':'ஊட்டச்சத்து கண்காணிப்பு',
    'Vaccination Tracker':'தடுப்பூசி கண்காணிப்பு','Disease Outbreak Map':'நோய் பரவல் வரைபடம்','Veterinary Finder':'கால்நடை மருத்துவர் தேடல்',
    'AI Assistant':'AI உதவியாளர்','Analytics':'பகுப்பாய்வு','Health Reports':'உடல்நல அறிக்கைகள்','Sensor Management':'சென்சார் மேலாண்மை',
    Notifications:'அறிவிப்புகள்',Settings:'அமைப்புகள்',Contact:'தொடர்பு',Support:'உதவி','LIVESTOCK MANAGEMENT':'கால்நடை மேலாண்மை',
    Fertility:'இனப்பெருக்கம்',Health:'உடல்நலம்',Nutrition:'ஊட்டச்சத்து','AI Detection':'AI கண்டறிதல்',Vaccination:'தடுப்பூசி',
    'Search animals, reports...':'விலங்குகள், அறிக்கைகள் தேடு',Logout:'வெளியேறு',Refresh:'புதுப்பி','All Farms':'அனைத்து பண்ணைகள்',
    'All animals':'அனைத்து விலங்குகள்','Animal ID':'விலங்கு எண்','Animal type':'விலங்கு வகை','Date range':'தேதி வரம்பு',
    'Last updated':'கடைசியாக புதுப்பிக்கப்பட்டது','View Details':'விவரங்களைக் காண','View All':'அனைத்தையும் காண',
    'View Sensors':'சென்சார்களைக் காண','Review Queue':'மதிப்பாய்வு பட்டியல்','View Nutrition':'ஊட்டச்சத்தைக் காண',
    'Analyse Animal':'விலங்கை பகுப்பாய்வு செய்','View Schedule':'அட்டவணையைக் காண','Recent Livestock Health Records':'சமீபத்திய கால்நடை உடல்நல பதிவுகள்',
    'Total Livestock':'மொத்த கால்நடைகள்',Healthy:'ஆரோக்கியம்','Under Observation':'கண்காணிப்பில்','High Risk':'அதிக ஆபத்து',
    'Save Livestock':'கால்நடையை சேமி',Cancel:'ரத்து செய்',Reset:'மீட்டமை','Animal Information':'விலங்கு தகவல்','Age (years)':'வயது (ஆண்டுகள்)','Optional if date of birth is known':'பிறந்த தேதி தெரிந்தால் விருப்பமானது',
    'Initial Health Information':'ஆரம்ப உடல்நல தகவல்','Animal name':'விலங்கு பெயர்',Species:'இனம்','Animal ID':'விலங்கு எண்',
    Breed:'வகை',Gender:'பாலினம்','Date of birth':'பிறந்த தேதி','Weight (kg)':'எடை (கிலோ)',Weight:'எடை','Ear tag number':'காது குறி எண்',
    'Farm name':'பண்ணை பெயர்','Animal group or barn':'குழு அல்லது கொட்டில்','Body temperature (°C)':'உடல் வெப்பநிலை (°C)',
    'Heart rate (BPM)':'இதய துடிப்பு (BPM)','Current health status':'தற்போதைய உடல்நிலை','Assigned sensor':'ஒதுக்கப்பட்ட சென்சார்',
    'Existing medical conditions':'ஏற்கனவே உள்ள மருத்துவ நிலைகள்','Additional notes':'கூடுதல் குறிப்புகள்',
    'Sign in':'உள்நுழைக',Email:'மின்னஞ்சல்',Password:'கடவுச்சொல்','Create farmer account':'விவசாயி கணக்கை உருவாக்கு',
    'Farmer Registration':'விவசாயி பதிவு','Create Account':'கணக்கை உருவாக்கு',Name:'பெயர்',
    'English':'ஆங்கிலம்','Tamil':'தமிழ்','Hindi':'இந்தி',Send:'அனுப்பு','Ask about livestock health...':'கால்நடை உடல்நலம் பற்றி கேளுங்கள்',
    Conversation:'உரையாடல்','Possible conditions':'சாத்தியமான நிலைகள்','Risk level':'ஆபத்து நிலை','Check reading':'அளவீட்டை மீண்டும் சரிபார்க்கவும்',
    'Recommended next steps':'பரிந்துரைக்கப்படும் அடுத்த படிகள்','Healthy animals':'ஆரோக்கியமான விலங்குகள்',
    'animals observed':'விலங்குகள் கண்காணிப்பில்','Heat signs':'வெப்ப அறிகுறிகள்','Pregnant':'கர்ப்பம்',
    Checkups:'பரிசோதனைகள்','Possible respiratory concern':'சுவாச பிரச்சனை இருக்கலாம்',
    'Temperature outside normal range':'வெப்பநிலை வழக்கத்தை விட மாறுபட்டுள்ளது',
    'Animals need attention':'கவனம் தேவைப்படும் விலங்குகள்','Water today':'இன்றைய நீர்','Feed today':'இன்றைய தீவனம்',
    'Low intake':'குறைந்த உணவு உட்கொள்ளல்','Healthy livestock percentage':'ஆரோக்கியமான கால்நடை சதவீதம்',
    'Current records':'தற்போதைய பதிவுகள்','Add Record':'பதிவு சேர்','Animal':'விலங்கு','Date':'தேதி','Status':'நிலை','Action':'செயல்',
    'Veterinary clinic':'கால்நடை மருத்துவமனை','Use My Location':'என் இருப்பிடத்தைப் பயன்படுத்து',
    'Find nearest doctors':'அருகிலுள்ள மருத்துவர்களைக் கண்டறி','Enter address or place':'முகவரி அல்லது இடத்தை உள்ளிடவும்','All farms':'அனைத்து பண்ணைகள்','All animals':'அனைத்து விலங்குகள்',
    Farm:'பண்ணை','Health Status':'உடல்நிலை',Temperature:'வெப்பநிலை',Risk:'ஆபத்து','Last Reading':'கடைசி அளவீடு',
    Name:'பெயர்','Species':'இனம்',Today:'இன்று','No animals match these filters':'இந்த வடிகட்டிகளுக்கு விலங்குகள் இல்லை',
    'Fertility Monitoring':'இனப்பெருக்க கண்காணிப்பு','AI Health Alerts':'AI உடல்நல எச்சரிக்கைகள்','Sensor Status':'சென்சார் நிலை',
    'Animal Risk Alerts':'விலங்கு ஆபத்து எச்சரிக்கைகள்','Nutrition and Group Alerts':'ஊட்டச்சத்து மற்றும் குழு எச்சரிக்கைகள்',
    'Overall Livestock Health':'மொத்த கால்நடை உடல்நலம்','AI Disease Detection':'AI நோய் கண்டறிதல்',
    'Vaccination Tracker':'தடுப்பூசி கண்காணிப்பு','Health Trends':'உடல்நல போக்குகள்',
    'Possible respiratory concern':'சுவாசப் பிரச்சனை இருக்கலாம்','Temperature outside normal range':'வெப்பநிலை வழக்கத்தை விட மாறுபட்டுள்ளது',
    '18 Active':'18 செயல்பாட்டில்','1 Disconnected':'1 துண்டிக்கப்பட்டது','High':'அதிகம்','Moderate':'மிதமானம்',
    'Search name or Animal ID':'பெயர் அல்லது விலங்கு எண்ணைத் தேடு','All species':'அனைத்து இனங்கள்','All breeds':'அனைத்து வகைகள்',
    'All risks':'அனைத்து ஆபத்துகள்','Table':'அட்டவணை','Grid':'கட்டம்','Photograph':'புகைப்படம்',
    'Animal Name':'விலங்கு பெயர்','Vaccination':'தடுப்பூசி','Actions':'செயல்கள்','Up to date':'புதுப்பிக்கப்பட்டது',
    'Manage and monitor your registered animals':'பதிவு செய்த விலங்குகளை நிர்வகித்து கண்காணிக்கவும்',
    'Normal health status':'சாதாரண உடல்நிலை','Requires monitoring':'கண்காணிப்பு தேவை','Veterinary review':'மருத்துவர் மதிப்பாய்வு',
    'View Profile':'சுயவிவரத்தைக் காண','Register a new animal and initial health information':'புதிய விலங்கு மற்றும் ஆரம்ப உடல்நல தகவலை பதிவு செய்யுங்கள்',
    'No assessment yet':'மதிப்பீடு இல்லை','AI Assessment Result':'AI மதிப்பீட்டு முடிவு','Animal Assessment':'விலங்கு மதிப்பீடு',
    'Analyse with AI':'AI மூலம் பகுப்பாய்வு','Preliminary information — not a confirmed diagnosis':'தற்காலிக தகவல் — உறுதிப்படுத்தப்பட்ட நோயறிதல் அல்ல',
    'Health Monitoring':'உடல்நல கண்காணிப்பு','Fertility Management':'இனப்பெருக்க மேலாண்மை',
    'Nutrition Monitoring':'ஊட்டச்சத்து கண்காணிப்பு','Vaccination Tracker':'தடுப்பூசி கண்காணிப்பு',
    'Database-derived farm metrics':'தரவு பதிவுகளிலிருந்து கணக்கிடப்பட்ட பண்ணை அளவுகள்',
    'Clinical readings and trend analysis':'மருத்துவ அளவீடுகள் மற்றும் போக்கு பகுப்பாய்வு',
    'Reproductive records and checkups':'இனப்பெருக்க பதிவுகள் மற்றும் பரிசோதனைகள்',
    'Feed, water and weight records':'தீவனம், நீர் மற்றும் எடை பதிவுகள்',
    'Veterinarian-provided schedules':'கால்நடை மருத்துவர் வழங்கிய அட்டவணைகள்',
    'Farm-wide indicators calculated from registered animal records':'பதிவு செய்யப்பட்ட விலங்குகளின் பண்ணை அளவிலான குறியீடுகள்',
    'Herd composition':'மந்தை அமைப்பு','Health status distribution':'உடல்நிலைப் பகிர்வு',
    'Farm records':'பண்ணை பதிவுகள்','Data quality':'தரவு தரம்','Dairy cattle':'பால் மாடுகள்',
    'Small ruminants':'சிறிய அசைபோடும் விலங்குகள்','profile completeness':'சுயவிவர முழுமை',
    'Based on animals with name, species, and breed recorded.':'பெயர், இனம் மற்றும் வகை உள்ள விலங்குகளின் அடிப்படையில்.',
    'Export analytics CSV':'பகுப்பாய்வு CSV ஏற்றுமதி','Report configuration':'அறிக்கை அமைப்பு','Report preview':'அறிக்கை முன்னோட்டம்',
    'Report type':'அறிக்கை வகை','All animals / farm report':'அனைத்து விலங்குகள் / பண்ணை அறிக்கை',
    'Generate report preview':'அறிக்கை முன்னோட்டத்தை உருவாக்கு','Export CSV':'CSV ஏற்றுமதி','Download PDF':'PDF பதிவிறக்கு',
    'Generated reports':'உருவாக்கிய அறிக்கைகள்','Individual animal report':'தனிப்பட்ட விலங்கு அறிக்கை',
    'Farm health report':'பண்ணை உடல்நல அறிக்கை','Register Sensor':'சென்சார் பதிவு','Registered hardware':'பதிவு செய்யப்பட்ட வன்பொருள்',
    'Device state and assignment overview':'சாதன நிலை மற்றும் ஒதுக்கீட்டு கண்ணோட்டம்','Assignment':'ஒதுக்கீடு','Telemetry':'தொலைஅளவீடு',
    'Start Demo Simulation':'டெமோ உருவகப்படுத்தலை தொடங்கு','Stop Demo Simulation':'டெமோ உருவகப்படுத்தலை நிறுத்து',
    Active:'செயலில்','Disconnected':'துண்டிக்கப்பட்டது','Battery':'மின்கலம்','Connection':'இணைப்பு',
    'Signal':'சிக்னல்','Last sync':'கடைசி ஒத்திசைவு','Readings':'அளவீடுகள்','Edit':'திருத்து',
    'Current demo/API total':'தற்போதைய டெமோ/API மொத்தம்','Configured sensors':'அமைக்கப்பட்ட சென்சார்கள்',
    'Registered animals':'பதிவு செய்யப்பட்ட விலங்குகள்','All available':'கிடைக்கும் அனைத்தும்',
    'No recent hardware reading':'சமீபத்திய வன்பொருள் அளவீடு இல்லை','Search an address to find nearby clinics.':'அருகிலுள்ள மருத்துவமனைகளைக் காண முகவரியைத் தேடுங்கள்.',
    'Manage and monitor your registered animals':'பதிவு செய்த விலங்குகளை நிர்வகித்து கண்காணிக்கவும்',
    'Normal health status':'சாதாரண உடல்நிலை','Requires monitoring':'கண்காணிப்பு தேவை','Veterinary review':'மருத்துவர் மதிப்பாய்வு',
    'Search name or Animal ID':'பெயர் அல்லது விலங்கு எண்ணைத் தேடு','All species':'அனைத்து இனங்கள்','All breeds':'அனைத்து வகைகள்',
    'All risks':'அனைத்து ஆபத்துகள்','Photograph':'புகைப்படம்','Animal Name':'விலங்கு பெயர்','Actions':'செயல்கள்',
    'Up to date':'புதுப்பிக்கப்பட்டது','View Profile':'சுயவிவரத்தைக் காண','High':'அதிகம்','Moderate':'மிதமானம்',
    'Clinical readings and trend analysis':'மருத்துவ அளவீடுகள் மற்றும் போக்கு பகுப்பாய்வு',
    'Reproductive records and checkups':'இனப்பெருக்க பதிவுகள் மற்றும் பரிசோதனைகள்',
    'Feed, water and weight records':'தீவனம், நீர் மற்றும் எடை பதிவுகள்',
    'Veterinarian-provided schedules':'கால்நடை மருத்துவர் வழங்கிய அட்டவணைகள்',
    'Database-derived farm metrics':'தரவு பதிவுகளிலிருந்து கணக்கிடப்பட்ட பண்ணை அளவுகள்',
    'Herd composition':'மந்தை அமைப்பு','Health status distribution':'உடல்நிலைப் பகிர்வு','Farm records':'பண்ணை பதிவுகள்',
    'Data quality':'தரவு தரம்','Dairy cattle':'பால் மாடுகள்','Small ruminants':'சிறிய அசைபோடும் விலங்குகள்',
    'profile completeness':'சுயவிவர முழுமை','Report configuration':'அறிக்கை அமைப்பு','Report preview':'அறிக்கை முன்னோட்டம்',
    'Report type':'அறிக்கை வகை','All animals / farm report':'அனைத்து விலங்குகள் / பண்ணை அறிக்கை',
    'Generate report preview':'அறிக்கை முன்னோட்டத்தை உருவாக்கு','Export CSV':'CSV ஏற்றுமதி','Download PDF':'PDF பதிவிறக்கு',
    'Registered hardware':'பதிவு செய்யப்பட்ட வன்பொருள்','Device state and assignment overview':'சாதன நிலை மற்றும் ஒதுக்கீட்டு கண்ணோட்டம்',
    Assignment:'ஒதுக்கீடு',Telemetry:'தொலைஅளவீடு','Start Demo Simulation':'டெமோ உருவகப்படுத்தலை தொடங்கு',
    'Stop Demo Simulation':'டெமோ உருவகப்படுத்தலை நிறுத்து',Active:'செயலில்',Disconnected:'துண்டிக்கப்பட்டது',
    Battery:'மின்கலம்',Connection:'இணைப்பு',Signal:'சிக்னல்','Last sync':'கடைசி ஒத்திசைவு',Readings:'அளவீடுகள்',Edit:'திருத்து',
    'No recent hardware reading':'சமீபத்திய வன்பொருள் அளவீடு இல்லை','Online':'இணைக்கப்பட்டுள்ளது',
    'Completed':'நிறைவு','Upcoming':'வரவுள்ளது','Overdue':'தாமதமானது','pending assessments':'நிலுவையில் உள்ள மதிப்பீடுகள்',
    'Preliminary triage only':'முதற்கட்ட மதிப்பீடு மட்டுமே','Dashboard refreshed':'முகப்பு பலகை புதுப்பிக்கப்பட்டது',
    'Could not refresh dashboard':'முகப்பு பலகையை புதுப்பிக்க முடியவில்லை','Farm':'பண்ணை','Health Status':'உடல்நிலை',
    Temperature:'வெப்பநிலை',Risk:'ஆபத்து','Last Reading':'கடைசி அளவீடு',Name:'பெயர்',Species:'இனம்',Today:'இன்று',
    'No animals match these filters':'இந்த வடிகட்டிகளுக்கு விலங்குகள் இல்லை','Fertility Monitoring':'இனப்பெருக்க கண்காணிப்பு',
    'AI Health Alerts':'AI உடல்நல எச்சரிக்கைகள்','Sensor Status':'சென்சார் நிலை','Animal Risk Alerts':'விலங்கு ஆபத்து எச்சரிக்கைகள்',
    'Nutrition and Group Alerts':'ஊட்டச்சத்து மற்றும் குழு எச்சரிக்கைகள்','Overall Livestock Health':'மொத்த கால்நடை உடல்நலம்',
    'Health Trends':'உடல்நல போக்குகள்','Water today':'இன்றைய நீர்','Feed today':'இன்றைய தீவனம்',
    'Low intake':'குறைந்த உணவு உட்கொள்ளல்','animals observed':'விலங்குகள் கண்காணிப்பில்','Heat signs':'வெப்ப அறிகுறிகள்',
    Pregnant:'கர்ப்பம்',Checkups:'பரிசோதனைகள்','All farms':'அனைத்து பண்ணைகள்','All animals':'அனைத்து விலங்குகள்',
    'Under observation':'கண்காணிப்பில்','High risk':'அதிக ஆபத்து',Observation:'கண்காணிப்பு',Critical:'மிகவும் ஆபத்து',
    Cow:'மாடு',Buffalo:'எருமை',Goat:'ஆடு',Sheep:'செம்மறியாடு',Poultry:'கோழி',
    'Animals need attention':'கவனம் தேவைப்படும் விலங்குகள்','Use the API to register hardware':'வன்பொருளைப் பதிவு செய்ய API-ஐப் பயன்படுத்தவும்',
    'Assigned animal':'ஒதுக்கப்பட்ட விலங்கு',Type:'வகை','Latest reading':'சமீபத்திய அளவீடு',
    'Veterinary clinic (name not listed)':'கால்நடை மருத்துவமனை (பெயர் பட்டியலிடப்படவில்லை)',
    'Search by address or allow location access to find nearby clinics':'முகவரி மூலம் தேடவும் அல்லது அருகிலுள்ள மருத்துவமனைகளைக் காண இருப்பிட அனுமதி வழங்கவும்',
    'Your search location':'தேடல் இருப்பிடம்','Nearby veterinary clinics':'அருகிலுள்ள கால்நடை மருத்துவமனைகள்',
    'Map':'வரைபடம்','Call':'அழை','Directions':'வழித்தடம்','Breed':'வகை','Age':'வயது','View':'காண',
    'Profile & Preferences':'சுயவிவரம் மற்றும் விருப்பங்கள்','Profile picture':'சுயவிவரப் படம்','Choose picture':'படத்தைத் தேர்ந்தெடு','Use a JPG, PNG, or WebP image up to 5 MB. Save settings to apply.':'5 MB வரை JPG, PNG அல்லது WebP படத்தைப் பயன்படுத்தவும். பயன்படுத்த அமைப்புகளைச் சேமிக்கவும்.','Choose a JPEG, PNG, or WebP image.':'JPEG, PNG அல்லது WebP படத்தைத் தேர்ந்தெடுக்கவும்.','Profile pictures must be 5 MB or smaller.':'சுயவிவரப் படங்கள் 5 MB அல்லது அதற்கும் குறைவாக இருக்க வேண்டும்.','Could not read the selected image.':'தேர்ந்தெடுத்த படத்தைப் படிக்க முடியவில்லை.','Could not process profile picture.':'சுயவிவரப் படத்தைச் செயலாக்க முடியவில்லை.','Profile picture is too large after compression.':'சுருக்கிய பிறகும் சுயவிவரப் படம் மிகப் பெரியதாக உள்ளது.','Temperature unit':'வெப்பநிலை அலகு','Weight unit':'எடை அலகு',
    'Save Settings':'அமைப்புகளைச் சேமி','Settings saved':'அமைப்புகள் சேமிக்கப்பட்டன','Language':'மொழி','Farm name':'பண்ணை பெயர்','District or region':'மாவட்டம் அல்லது பகுதி',
    'Project defaults':'திட்ட இயல்புநிலைகள்','Alerts & reminders':'எச்சரிக்கைகள் மற்றும் நினைவூட்டல்கள்','Critical health alerts':'முக்கிய உடல்நல எச்சரிக்கைகள்','Vaccination reminders':'தடுப்பூசி நினைவூட்டல்கள்','Sensor status alerts':'சென்சார் நிலை எச்சரிக்கைகள்','Livestock data':'கால்நடை தரவு','Download livestock backup':'கால்நடை காப்புப்பிரதியைப் பதிவிறக்கு','Export your records':'உங்கள் பதிவுகளை ஏற்றுமதி செய்','AI and health data':'AI மற்றும் உடல்நலத் தரவு',
    'Could not save settings on this device':'இந்த சாதனத்தில் அமைப்புகளைச் சேமிக்க முடியவில்லை','Livestock backup downloaded':'கால்நடை காப்புப்பிரதி பதிவிறக்கப்பட்டது','QR health passport downloaded':'QR உடல்நல பாஸ்போர்ட் பதிவிறக்கப்பட்டது','Could not download the QR health passport':'QR உடல்நல பாஸ்போர்ட்டைப் பதிவிறக்க முடியவில்லை',
    'Offline help mode available when AI is not configured':'AI அமைக்கப்படாதபோது ஆஃப்லைன் உதவி கிடைக்கும்',
    'Welcome! Ask me about livestock health, feeding, prevention, records, vaccinations, fertility or sensors.':'வணக்கம்! கால்நடை உடல்நலம், தீவனம், தடுப்பு, பதிவுகள், தடுப்பூசி, இனப்பெருக்கம் அல்லது சென்சார்கள் பற்றி கேளுங்கள்.',
    'AgriVet is preparing an answer…':'AgriVet பதிலைத் தயாரிக்கிறது…','Offline help response':'ஆஃப்லைன் உதவி பதில்',
    'Privacy and location notice':'தனியுரிமை மற்றும் இருப்பிட அறிவிப்பு','Your precise location is used only after you search or grant permission. Clinic listings come from OpenStreetMap and may be incomplete; call to verify before travelling.':'நீங்கள் தேடும்போது அல்லது அனுமதி வழங்கும்போது மட்டுமே துல்லியமான இருப்பிடம் பயன்படுத்தப்படும். மருத்துவமனை பட்டியல் OpenStreetMap-இலிருந்து வருகிறது; பயணத்திற்கு முன் சரிபார்க்கவும்.',
    'Search nearby veterinarians in Google Maps':'Google Maps-ல் அருகிலுள்ள கால்நடை மருத்துவரைத் தேடு',
    'Herd health overview':'மந்தை உடல்நல கண்ணோட்டம்','Clinical readings at a glance':'மருத்துவ அளவீடுகள் ஒரே பார்வையில்',
    'Monitor wellness signals and follow up on animals that need attention.':'ஆரோக்கிய குறியீடுகளைக் கண்காணித்து கவனம் தேவைப்படும் விலங்குகளைப் பின்தொடருங்கள்.',
    'Temperature trend (°C)':'வெப்பநிலை போக்கு (°C)','Needs attention':'கவனம் தேவை',
    'No animals need follow-up.':'பின்தொடர வேண்டிய விலங்குகள் இல்லை.','Latest clinical records':'சமீபத்திய மருத்துவ பதிவுகள்',
    'Reproductive planning':'இனப்பெருக்க திட்டமிடல்','Keep every cycle on track':'ஒவ்வொரு இனப்பெருக்க சுழற்சியையும் கண்காணிக்கவும்',
    'A simple view of heat observations, checkups and follow-up milestones.':'வெப்ப அறிகுறிகள், பரிசோதனைகள் மற்றும் பின்தொடர்தல் நிலைகளின் கண்ணோட்டம்.',
    'Next checkup':'அடுத்த பரிசோதனை','3 animals scheduled':'3 விலங்குகள் திட்டமிடப்பட்டுள்ளன',
    'Animals monitored':'கண்காணிக்கப்படும் விலங்குகள்','Registered herd':'பதிவு செய்யப்பட்ட மந்தை',
    'Heat observations':'வெப்ப அறிகுறி பதிவுகள்','This cycle · demo':'இந்த சுழற்சி · டெமோ',
    'Checkups due':'பரிசோதனை நிலுவை','Next 7 days':'அடுத்த 7 நாட்கள்','Confirmed pregnancies':'உறுதிப்படுத்தப்பட்ட கர்ப்பங்கள்',
    'Demo records':'டெமோ பதிவுகள்','Observe':'கவனிப்பு','Record heat':'வெப்ப அறிகுறியைப் பதிவு செய்',
    'Veterinary check':'கால்நடை மருத்துவர் பரிசோதனை','Follow-up':'பின்தொடர்தல்',
    'Illustrative workflow — record confirmed events with your veterinarian.':'விளக்கத்திற்கான நடைமுறை — உறுதிப்படுத்தப்பட்ட நிகழ்வுகளை கால்நடை மருத்துவருடன் பதிவு செய்யுங்கள்.',
    'Upcoming follow-ups':'வரவிருக்கும் பின்தொடர்தல்கள்','Cycle review':'சுழற்சி மதிப்பாய்வு',
    'Heat observation':'வெப்ப அறிகுறி கவனிப்பு','Pregnancy check':'கர்ப்ப பரிசோதனை',
    'Feed and water at a glance':'தீவனம் மற்றும் நீர் கண்ணோட்டம்',
    'Demo estimates · review intake against each animal’s normal routine.':'டெமோ மதிப்பீடுகள் · ஒவ்வொரு விலங்கின் வழக்கமான உட்கொள்ளலுடன் ஒப்பிடுங்கள்.',
    'Feed intake · kg':'தீவன உட்கொள்ளல் · கிலோ','Water intake · L':'நீர் உட்கொள்ளல் · லி',
    'Feed groups':'தீவன வகைகள்','Forage':'பசுந்தீவனம்','Concentrate':'அடர்தீவனம்','Mineral mix':'கனிமக் கலவை',
    'Example ration mix only; confirm feed plans with a nutritionist.':'எடுத்துக்காட்டு தீவனக் கலவை மட்டும்; திட்டத்தை ஊட்டச்சத்து நிபுணரிடம் உறுதிப்படுத்தவும்.',
    'animals below usual intake':'விலங்குகள் வழக்கத்தைவிட குறைவாக உட்கொள்கின்றன',
    'Review feed and water access, then check the animal profile.':'தீவனம் மற்றும் நீர் கிடைப்பைச் சரிபார்த்து, விலங்கு விவரத்தைப் பாருங்கள்.',
    'Stay ahead of every due date':'ஒவ்வொரு நிலுவைத் தேதிக்கும் முன்கூட்டியே தயாராகுங்கள்',
    'Demo schedule · verify vaccine timing with your veterinarian.':'டெமோ அட்டவணை · தடுப்பூசி நேரத்தை கால்நடை மருத்துவரிடம் உறுதிப்படுத்தவும்.',
    'schedule completion':'அட்டவணை நிறைவு','Upcoming schedule':'வரவிருக்கும் அட்டவணை',
    'Due soon':'விரைவில் செலுத்த வேண்டும்','Vaccination record':'தடுப்பூசி பதிவு','Next due':'அடுத்த நிலுவை',
    'LAST COMPLETED':'கடைசியாக முடிக்கப்பட்டது',
    'Sample schedule only. Follow the vaccine label and veterinary advice.':'மாதிரி அட்டவணை மட்டும். தடுப்பூசி லேபிள் மற்றும் கால்நடை மருத்துவர் ஆலோசனையைப் பின்பற்றுங்கள்.',
    'HERD CYCLE':'மந்தை சுழற்சி','DAILY HERD INTAKE':'தினசரி மந்தை உட்கொள்ளல்','HERD IMMUNIZATION':'மந்தை தடுப்பூசி',
    'Reproductive cycle':'இனப்பெருக்க சுழற்சி','Intake watch':'உட்கொள்ளல் கண்காணிப்பு',
    'FMD booster':'FMD ஊக்கத் தடுப்பூசி','HS vaccine':'HS தடுப்பூசி','BQ vaccine':'BQ தடுப்பூசி','Deworming':'குடற்புழு நீக்கம்'
  },
  Hindi: {
    Dashboard:'डैशबोर्ड','My Livestock':'मेरे पशुधन','Add Livestock':'पशुधन जोड़ें','AI Disease Detection':'AI रोग पहचान',
    'Health Monitoring':'स्वास्थ्य निगरानी','Fertility Management':'प्रजनन प्रबंधन','Nutrition Monitoring':'पोषण निगरानी',
    'Vaccination Tracker':'टीकाकरण ट्रैकर','Disease Outbreak Map':'रोग प्रकोप मानचित्र','Veterinary Finder':'पशु चिकित्सक खोजें',
    'AI Assistant':'AI सहायक','Analytics':'विश्लेषण','Health Reports':'स्वास्थ्य रिपोर्ट','Sensor Management':'सेंसर प्रबंधन',
    Notifications:'सूचनाएं',Settings:'सेटिंग्स',Contact:'संपर्क',Support:'सहायता','LIVESTOCK MANAGEMENT':'पशुधन प्रबंधन',
    Fertility:'प्रजनन',Health:'स्वास्थ्य',Nutrition:'पोषण','AI Detection':'AI पहचान',Vaccination:'टीकाकरण',
    'Search animals, reports...':'पशु और रिपोर्ट खोजें',Logout:'लॉग आउट',Refresh:'रीफ्रेश','All Farms':'सभी फार्म',
    'All Animals':'सभी पशु','Animal ID':'पशु आईडी','Animal type':'पशु का प्रकार','Date range':'तिथि सीमा',
    'Last updated':'अंतिम अपडेट','View Details':'विवरण देखें','View All':'सभी देखें','View Sensors':'सेंसर देखें',
    'Review Queue':'समीक्षा सूची','View Nutrition':'पोषण देखें','Analyse Animal':'पशु का विश्लेषण करें',
    'View Schedule':'समय-सारणी देखें','Recent Livestock Health Records':'पशुधन के हालिया स्वास्थ्य रिकॉर्ड',
    'Total Livestock':'कुल पशुधन',Healthy:'स्वस्थ','Under Observation':'निगरानी में','High Risk':'उच्च जोखिम',
    'Save Livestock':'पशुधन सहेजें',Cancel:'रद्द करें',Reset:'रीसेट','Animal Information':'पशु की जानकारी','Age (years)':'आयु (वर्ष)','Optional if date of birth is known':'जन्मतिथि ज्ञात हो तो वैकल्पिक',
    'Initial Health Information':'प्रारंभिक स्वास्थ्य जानकारी','Animal name':'पशु का नाम',Species:'प्रजाति',
    Breed:'नस्ल',Gender:'लिंग','Date of birth':'जन्म तिथि','Weight (kg)':'वजन (किग्रा)',Weight:'वज़न','Ear tag number':'कान टैग संख्या',
    'Farm name':'फार्म का नाम','Animal group or barn':'पशु समूह या बाड़ा','Body temperature (°C)':'शरीर का तापमान (°C)',
    'Heart rate (BPM)':'हृदय गति (BPM)','Current health status':'वर्तमान स्वास्थ्य स्थिति','Assigned sensor':'सौंपा गया सेंसर',
    'Existing medical conditions':'मौजूदा चिकित्सीय स्थितियां','Additional notes':'अतिरिक्त नोट्स',
    'Sign in':'साइन इन','Email':'ईमेल','Password':'पासवर्ड','Create farmer account':'किसान खाता बनाएं',
    'Farmer Registration':'किसान पंजीकरण','Create Account':'खाता बनाएं',Name:'नाम',
    English:'अंग्रेज़ी',Tamil:'तमिल',Hindi:'हिंदी',Send:'भेजें','Ask about livestock health...':'पशुधन स्वास्थ्य के बारे में पूछें',
    Conversation:'बातचीत','Possible conditions':'संभावित स्थितियां','Risk level':'जोखिम स्तर','Check reading':'रीडिंग दोबारा जांचें',
    'Recommended next steps':'अनुशंसित अगले कदम','Healthy animals':'स्वस्थ पशु','animals observed':'पशु निगरानी में',
    'Heat signs':'हीट संकेत',Pregnant:'गर्भवती',Checkups:'जांच','Possible respiratory concern':'संभावित श्वसन समस्या',
    'Temperature outside normal range':'तापमान सामान्य सीमा से बाहर','Water today':'आज का पानी','Feed today':'आज का चारा',
    'Low intake':'कम सेवन','Current records':'वर्तमान रिकॉर्ड','Add Record':'रिकॉर्ड जोड़ें',Animal:'पशु',Date:'तिथि',
    Status:'स्थिति',Action:'कार्रवाई','Use My Location':'मेरे स्थान का उपयोग करें',
    'Find nearest doctors':'नजदीकी डॉक्टर खोजें','Enter address or place':'पता या स्थान दर्ज करें','All farms':'सभी फार्म','All animals':'सभी पशु',
    Farm:'फार्म','Health Status':'स्वास्थ्य स्थिति',Temperature:'तापमान',Risk:'जोखिम','Last Reading':'अंतिम रीडिंग',
    Name:'नाम',Species:'प्रजाति',Today:'आज','No animals match these filters':'इन फ़िल्टर से कोई पशु नहीं मिला',
    'Fertility Monitoring':'प्रजनन निगरानी','AI Health Alerts':'AI स्वास्थ्य अलर्ट','Sensor Status':'सेंसर स्थिति',
    'Animal Risk Alerts':'पशु जोखिम अलर्ट','Nutrition and Group Alerts':'पोषण और समूह अलर्ट',
    'Overall Livestock Health':'कुल पशुधन स्वास्थ्य','Health Trends':'स्वास्थ्य रुझान','High':'उच्च','Moderate':'मध्यम',
    'Search name or Animal ID':'नाम या पशु आईडी खोजें','All species':'सभी प्रजातियां','All breeds':'सभी नस्लें',
    'All risks':'सभी जोखिम','Table':'तालिका','Grid':'ग्रिड','Photograph':'फोटो','Animal Name':'पशु का नाम',
    'Actions':'कार्रवाई','Up to date':'अप टू डेट','Manage and monitor your registered animals':'अपने पंजीकृत पशुओं का प्रबंधन और निगरानी करें',
    'Normal health status':'सामान्य स्वास्थ्य स्थिति','Requires monitoring':'निगरानी आवश्यक','Veterinary review':'पशु-चिकित्सक समीक्षा',
    'View Profile':'प्रोफ़ाइल देखें','Register a new animal and initial health information':'नया पशु और प्रारंभिक स्वास्थ्य जानकारी दर्ज करें',
    'No assessment yet':'अभी कोई मूल्यांकन नहीं','AI Assessment Result':'AI मूल्यांकन परिणाम','Animal Assessment':'पशु मूल्यांकन',
    'Analyse with AI':'AI से विश्लेषण','Preliminary information — not a confirmed diagnosis':'प्रारंभिक जानकारी — पुष्टि किया हुआ निदान नहीं',
    'Database-derived farm metrics':'रिकॉर्ड से गणना किए गए फार्म संकेतक',
    'Clinical readings and trend analysis':'चिकित्सकीय रीडिंग और रुझान विश्लेषण',
    'Reproductive records and checkups':'प्रजनन रिकॉर्ड और जांच','Feed, water and weight records':'चारा, पानी और वजन रिकॉर्ड',
    'Veterinarian-provided schedules':'पशु-चिकित्सक द्वारा दी गई समय-सारणी',
    'Farm-wide indicators calculated from registered animal records':'पंजीकृत पशु रिकॉर्ड से गणना किए गए फार्म संकेतक',
    'Herd composition':'झुंड संरचना','Health status distribution':'स्वास्थ्य स्थिति वितरण','Farm records':'फार्म रिकॉर्ड',
    'Data quality':'डेटा गुणवत्ता','Dairy cattle':'दुधारू पशु','Small ruminants':'छोटे जुगाली करने वाले पशु',
    'profile completeness':'प्रोफ़ाइल पूर्णता','Export analytics CSV':'विश्लेषण CSV निर्यात',
    'Report configuration':'रिपोर्ट सेटअप','Report preview':'रिपोर्ट पूर्वावलोकन','Report type':'रिपोर्ट प्रकार',
    'All animals / farm report':'सभी पशु / फार्म रिपोर्ट','Generate report preview':'रिपोर्ट पूर्वावलोकन बनाएं',
    'Export CSV':'CSV निर्यात','Download PDF':'PDF डाउनलोड','Generated reports':'बनाई गई रिपोर्ट',
    'Individual animal report':'व्यक्तिगत पशु रिपोर्ट','Farm health report':'फार्म स्वास्थ्य रिपोर्ट',
    'Register Sensor':'सेंसर पंजीकृत करें','Registered hardware':'पंजीकृत हार्डवेयर',
    'Device state and assignment overview':'डिवाइस स्थिति और आवंटन अवलोकन','Assignment':'आवंटन','Telemetry':'टेलीमेट्री',
    'Start Demo Simulation':'डेमो सिमुलेशन शुरू करें','Stop Demo Simulation':'डेमो सिमुलेशन रोकें',
    Active:'सक्रिय',Disconnected:'डिस्कनेक्टेड',Battery:'बैटरी',Connection:'कनेक्शन',Signal:'सिग्नल',
    'Last sync':'अंतिम सिंक',Readings:'रीडिंग',Edit:'संपादित करें','Current demo/API total':'वर्तमान डेमो/API कुल',
    'Configured sensors':'कॉन्फ़िगर किए गए सेंसर','Registered animals':'पंजीकृत पशु','All available':'सभी उपलब्ध',
    'No recent hardware reading':'हाल की हार्डवेयर रीडिंग नहीं','Search an address to find nearby clinics.':'नजदीकी क्लिनिक खोजने के लिए पता खोजें।',
    'Manage and monitor your registered animals':'अपने पंजीकृत पशुओं का प्रबंधन और निगरानी करें',
    'Normal health status':'सामान्य स्वास्थ्य स्थिति','Requires monitoring':'निगरानी आवश्यक','Veterinary review':'पशु-चिकित्सक समीक्षा',
    'Search name or Animal ID':'नाम या पशु आईडी खोजें','All species':'सभी प्रजातियां','All breeds':'सभी नस्लें',
    'All risks':'सभी जोखिम','Photograph':'फोटो','Animal Name':'पशु का नाम','Actions':'कार्रवाई',
    'Up to date':'अप टू डेट','View Profile':'प्रोफ़ाइल देखें','High':'उच्च','Moderate':'मध्यम',
    'Clinical readings and trend analysis':'चिकित्सकीय रीडिंग और रुझान विश्लेषण',
    'Reproductive records and checkups':'प्रजनन रिकॉर्ड और जांच','Feed, water and weight records':'चारा, पानी और वजन रिकॉर्ड',
    'Veterinarian-provided schedules':'पशु-चिकित्सक द्वारा दी गई समय-सारणी',
    'Database-derived farm metrics':'रिकॉर्ड से गणना किए गए फार्म संकेतक',
    'Herd composition':'झुंड संरचना','Health status distribution':'स्वास्थ्य स्थिति वितरण','Farm records':'फार्म रिकॉर्ड',
    'Data quality':'डेटा गुणवत्ता','Dairy cattle':'दुधारू पशु','Small ruminants':'छोटे जुगाली करने वाले पशु',
    'profile completeness':'प्रोफ़ाइल पूर्णता','Report configuration':'रिपोर्ट सेटअप','Report preview':'रिपोर्ट पूर्वावलोकन',
    'Report type':'रिपोर्ट प्रकार','All animals / farm report':'सभी पशु / फार्म रिपोर्ट',
    'Generate report preview':'रिपोर्ट पूर्वावलोकन बनाएं','Export CSV':'CSV निर्यात','Download PDF':'PDF डाउनलोड',
    'Registered hardware':'पंजीकृत हार्डवेयर','Device state and assignment overview':'डिवाइस स्थिति और आवंटन अवलोकन',
    Assignment:'आवंटन',Telemetry:'टेलीमेट्री','Start Demo Simulation':'डेमो सिमुलेशन शुरू करें',
    'Stop Demo Simulation':'डेमो सिमुलेशन रोकें',Active:'सक्रिय',Disconnected:'डिस्कनेक्टेड',Battery:'बैटरी',
    Connection:'कनेक्शन',Signal:'सिग्नल','Last sync':'अंतिम सिंक',Readings:'रीडिंग',Edit:'संपादित करें',
    Online:'ऑनलाइन',Completed:'पूर्ण',Upcoming:'आगामी',Overdue:'समय सीमा पार','pending assessments':'लंबित मूल्यांकन',
    'Preliminary triage only':'केवल प्रारंभिक जांच','Dashboard refreshed':'डैशबोर्ड रीफ्रेश हुआ',
    'Could not refresh dashboard':'डैशबोर्ड रीफ्रेश नहीं हो सका',Farm:'फार्म','Health Status':'स्वास्थ्य स्थिति',
    Temperature:'तापमान',Risk:'जोखिम','Last Reading':'अंतिम रीडिंग',Name:'नाम',Species:'प्रजाति',Today:'आज',
    'No animals match these filters':'इन फ़िल्टर से कोई पशु नहीं मिला','Fertility Monitoring':'प्रजनन निगरानी',
    'AI Health Alerts':'AI स्वास्थ्य अलर्ट','Sensor Status':'सेंसर स्थिति','Animal Risk Alerts':'पशु जोखिम अलर्ट',
    'Nutrition and Group Alerts':'पोषण और समूह अलर्ट','Overall Livestock Health':'कुल पशुधन स्वास्थ्य',
    'Health Trends':'स्वास्थ्य रुझान','Water today':'आज का पानी','Feed today':'आज का चारा','Low intake':'कम सेवन',
    'animals observed':'पशु निगरानी में','Heat signs':'हीट संकेत',Pregnant:'गर्भवती',Checkups:'जांच',
    'All farms':'सभी फार्म','All animals':'सभी पशु','Under observation':'निगरानी में','High risk':'उच्च जोखिम',
    Observation:'निगरानी',Critical:'गंभीर',Cow:'गाय',Buffalo:'भैंस',Goat:'बकरी',Sheep:'भेड़',Poultry:'मुर्गी',
    'Animals need attention':'ध्यान देने योग्य पशु','Use the API to register hardware':'हार्डवेयर पंजीकृत करने के लिए API का उपयोग करें',
    'Assigned animal':'आवंटित पशु',Type:'प्रकार','Latest reading':'हाल की रीडिंग',
    'Veterinary clinic (name not listed)':'पशु चिकित्सालय (नाम सूचीबद्ध नहीं)',
    'Search by address or allow location access to find nearby clinics':'पता खोजें या आसपास के क्लिनिक खोजने के लिए स्थान अनुमति दें',
    'Your search location':'आपका खोज स्थान','Nearby veterinary clinics':'आसपास के पशु चिकित्सालय',
    Map:'मानचित्र',Call:'कॉल',Directions:'दिशा-निर्देश',Breed:'नस्ल',Age:'आयु',View:'देखें',
    'Profile & Preferences':'प्रोफ़ाइल और प्राथमिकताएं','Profile picture':'प्रोफ़ाइल तस्वीर','Choose picture':'तस्वीर चुनें','Use a JPG, PNG, or WebP image up to 5 MB. Save settings to apply.':'5 MB तक की JPG, PNG या WebP तस्वीर चुनें। लागू करने के लिए सेटिंग्स सहेजें।','Choose a JPEG, PNG, or WebP image.':'JPEG, PNG या WebP तस्वीर चुनें।','Profile pictures must be 5 MB or smaller.':'प्रोफ़ाइल तस्वीर 5 MB या उससे छोटी होनी चाहिए।','Could not read the selected image.':'चुनी गई तस्वीर पढ़ी नहीं जा सकी।','Could not process profile picture.':'प्रोफ़ाइल तस्वीर संसाधित नहीं हो सकी।','Profile picture is too large after compression.':'संपीड़ित करने के बाद भी प्रोफ़ाइल तस्वीर बहुत बड़ी है।','Temperature unit':'तापमान इकाई','Weight unit':'वज़न इकाई','Save Settings':'सेटिंग्स सहेजें','Farm name':'फार्म का नाम','District or region':'ज़िला या क्षेत्र',
    'Project defaults':'प्रोजेक्ट डिफ़ॉल्ट','Alerts & reminders':'अलर्ट और रिमाइंडर','Critical health alerts':'गंभीर स्वास्थ्य अलर्ट','Vaccination reminders':'टीकाकरण रिमाइंडर','Sensor status alerts':'सेंसर स्थिति अलर्ट','Livestock data':'पशुधन डेटा','Download livestock backup':'पशुधन बैकअप डाउनलोड करें','Export your records':'अपने रिकॉर्ड निर्यात करें','AI and health data':'AI और स्वास्थ्य डेटा',
    'Could not save settings on this device':'इस डिवाइस पर सेटिंग सेव नहीं हो सकी','Livestock backup downloaded':'पशुधन बैकअप डाउनलोड हुआ','QR health passport downloaded':'QR स्वास्थ्य पासपोर्ट डाउनलोड हुआ','Could not download the QR health passport':'QR स्वास्थ्य पासपोर्ट डाउनलोड नहीं हो सका',
    'Settings saved':'सेटिंग्स सहेजी गईं',Language:'भाषा',
    'Offline help mode available when AI is not configured':'AI कॉन्फ़िगर न होने पर ऑफ़लाइन सहायता उपलब्ध',
    'Welcome! Ask me about livestock health, feeding, prevention, records, vaccinations, fertility or sensors.':'नमस्ते! पशु स्वास्थ्य, आहार, रोकथाम, रिकॉर्ड, टीकाकरण, प्रजनन या सेंसर के बारे में पूछें।',
    'AgriVet is preparing an answer…':'AgriVet जवाब तैयार कर रहा है…','Offline help response':'ऑफ़लाइन सहायता जवाब',
    'Privacy and location notice':'गोपनीयता और स्थान सूचना',
    'Your precise location is used only after you search or grant permission. Clinic listings come from OpenStreetMap and may be incomplete; call to verify before travelling.':'आपकी सटीक लोकेशन केवल खोजने या अनुमति देने के बाद उपयोग होगी। क्लिनिक सूची OpenStreetMap से है और अधूरी हो सकती है; जाने से पहले पुष्टि करें।',
    'Search nearby veterinarians in Google Maps':'Google Maps में नजदीकी पशु चिकित्सक खोजें',
    'Animals need attention':'ध्यान देने योग्य पशु','Use the API to register hardware':'हार्डवेयर पंजीकृत करने के लिए API का उपयोग करें',
    'Assigned animal':'आवंटित पशु',Type:'प्रकार','Latest reading':'हाल की रीडिंग',
    'Veterinary clinic (name not listed)':'पशु चिकित्सालय (नाम सूचीबद्ध नहीं)',
    'Search by address or allow location access to find nearby clinics':'पता खोजें या आसपास के क्लिनिक खोजने के लिए स्थान अनुमति दें',
    'Your search location':'आपका खोज स्थान','Nearby veterinary clinics':'आसपास के पशु चिकित्सालय',
    Map:'मानचित्र',Call:'कॉल',Directions:'दिशा-निर्देश',Breed:'नस्ल',Age:'आयु',View:'देखें',
    'Search nearby veterinarians in Google Maps':'Google Maps में नजदीकी पशु चिकित्सक खोजें',
    'Offline help response':'ऑफ़लाइन सहायता उत्तर','The map still shows the location you selected.':'मानचित्र आपके चुने स्थान को दिखा रहा है।',
    'Search ID or name':'आईडी या नाम खोजें','Location permission was denied. Enter an address to continue.':'स्थान अनुमति अस्वीकृत। जारी रखने के लिए पता दर्ज करें।',
    'Herd health overview':'पशु-झुंड स्वास्थ्य अवलोकन','Clinical readings at a glance':'नैदानिक रीडिंग एक नज़र में',
    'Monitor wellness signals and follow up on animals that need attention.':'स्वास्थ्य संकेतों की निगरानी करें और ध्यान देने योग्य पशुओं की जांच करें।',
    'Temperature trend (°C)':'तापमान रुझान (°C)','Needs attention':'ध्यान देने की आवश्यकता',
    'No animals need follow-up.':'किसी पशु की आगे जांच आवश्यक नहीं।','Latest clinical records':'नवीनतम नैदानिक रिकॉर्ड',
    'Reproductive planning':'प्रजनन योजना','Keep every cycle on track':'हर चक्र को व्यवस्थित रखें',
    'A simple view of heat observations, checkups and follow-up milestones.':'हीट संकेत, जांच और आगे की निगरानी का सरल दृश्य।',
    'Next checkup':'अगली जांच','3 animals scheduled':'3 पशुओं की जांच निर्धारित',
    'Animals monitored':'निगरानी में पशु','Registered herd':'पंजीकृत झुंड','Heat observations':'हीट संकेत रिकॉर्ड',
    'This cycle · demo':'यह चक्र · डेमो','Checkups due':'जांच बाकी','Next 7 days':'अगले 7 दिन',
    'Confirmed pregnancies':'पुष्ट गर्भधारण','Demo records':'डेमो रिकॉर्ड','Observe':'अवलोकन',
    'Record heat':'हीट रिकॉर्ड करें','Veterinary check':'पशु चिकित्सक की जांच','Follow-up':'आगे की जांच',
    'Illustrative workflow — record confirmed events with your veterinarian.':'उदाहरण प्रक्रिया — पुष्ट घटनाएं पशु चिकित्सक के साथ रिकॉर्ड करें।',
    'Upcoming follow-ups':'आगामी जांच','Cycle review':'चक्र समीक्षा','Heat observation':'हीट संकेत अवलोकन',
    'Pregnancy check':'गर्भावस्था जांच','Feed and water at a glance':'चारा और पानी एक नज़र में',
    'Demo estimates · review intake against each animal’s normal routine.':'डेमो अनुमान · प्रत्येक पशु के सामान्य सेवन से तुलना करें।',
    'Feed intake · kg':'चारा सेवन · किग्रा','Water intake · L':'पानी सेवन · लीटर','Feed groups':'चारा समूह',
    'Forage':'चारा','Concentrate':'सांद्र आहार','Mineral mix':'खनिज मिश्रण',
    'Example ration mix only; confirm feed plans with a nutritionist.':'केवल उदाहरण आहार मिश्रण; पोषण विशेषज्ञ से योजना की पुष्टि करें।',
    'animals below usual intake':'पशु सामान्य से कम सेवन कर रहे हैं',
    'Review feed and water access, then check the animal profile.':'चारा और पानी की उपलब्धता देखें, फिर पशु प्रोफ़ाइल जांचें।',
    'Stay ahead of every due date':'हर नियत तिथि के लिए पहले से तैयार रहें',
    'Demo schedule · verify vaccine timing with your veterinarian.':'डेमो समय-सारणी · टीकाकरण का समय पशु चिकित्सक से सत्यापित करें।',
    'schedule completion':'समय-सारणी पूर्णता','Upcoming schedule':'आगामी समय-सारणी',
    'Due soon':'जल्द देय','Vaccination record':'टीकाकरण रिकॉर्ड','Next due':'अगली नियत तिथि',
    'LAST COMPLETED':'अंतिम बार पूरा हुआ',
    'Sample schedule only. Follow the vaccine label and veterinary advice.':'केवल नमूना समय-सारणी। टीके के लेबल और पशु चिकित्सक की सलाह का पालन करें।',
    'HERD CYCLE':'झुंड चक्र','DAILY HERD INTAKE':'झुंड का दैनिक सेवन','HERD IMMUNIZATION':'झुंड टीकाकरण',
    'Reproductive cycle':'प्रजनन चक्र','Intake watch':'सेवन निगरानी',
    'FMD booster':'FMD बूस्टर','HS vaccine':'HS टीका','BQ vaccine':'BQ टीका','Deworming':'कृमिनाशक उपचार'
  }
};

const LanguageContext=createContext({language:'English',setLanguage:()=>{},t:text=>text});
const AnimalsContext=createContext({animals:demoAnimals,setAnimals:()=>{},loading:false});
const ChatContext=createContext({messages:[],askChat:async()=>{},busy:false});
const defaultProjectSettings={
  name:'',
  email:'',
  profilePicture:'',
  farmName:'',
  district:'',
  temperatureUnit:'Celsius (°C)',
  weightUnit:'Kilograms (kg)',
  alerts:{health:true,vaccination:true,sensors:true}
};
function loadProjectSettings(){
  try{
    const saved=JSON.parse(localStorage.getItem('agrivet-settings')||'{}');
    return {...defaultProjectSettings,...saved,alerts:{...defaultProjectSettings.alerts,...saved.alerts}};
  }catch(error){
    console.error('Could not read saved project settings:',error);
    return defaultProjectSettings;
  }
}
function readAuthenticatedProfile(){
  try{
    const user=JSON.parse(localStorage.getItem('agrivet-user')||'null');
    return {
      name:typeof user?.name==='string'?user.name:'',
      profilePicture:typeof user?.profilePicture==='string'?user.profilePicture:''
    };
  }catch(error){
    console.error('Could not read the signed-in profile:',error);
    return {name:'',profilePicture:''};
  }
}
function getProfileInitials(name){
  const parts=String(name||'').trim().split(/\s+/).filter(Boolean);
  if(!parts.length)return 'U';
  const first=Array.from(parts[0])[0];
  const last=parts.length>1?Array.from(parts[parts.length-1])[0]:'';
  return `${first}${last}`.toLocaleUpperCase();
}
function prepareProfilePicture(file){
  return new Promise((resolve,reject)=>{
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){
      reject(new Error('Choose a JPEG, PNG, or WebP image.'));
      return;
    }
    if(file.size>5*1024*1024){
      reject(new Error('Profile pictures must be 5 MB or smaller.'));
      return;
    }
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error('Could not read the selected image.'));
    reader.onload=()=>{
      if(typeof reader.result!=='string'){
        reject(new Error('Could not read the selected image.'));
        return;
      }
      const image=new Image();
      image.onerror=()=>reject(new Error('Could not process profile picture.'));
      image.onload=()=>{
        const scale=Math.min(1,512/Math.max(image.naturalWidth,image.naturalHeight));
        const width=Math.max(1,Math.round(image.naturalWidth*scale));
        const height=Math.max(1,Math.round(image.naturalHeight*scale));
        const canvas=document.createElement('canvas');
        canvas.width=width;
        canvas.height=height;
        const context=canvas.getContext('2d');
        if(!context){
          reject(new Error('Could not process profile picture.'));
          return;
        }
        context.drawImage(image,0,0,width,height);
        const profilePicture=canvas.toDataURL('image/webp',0.82);
        if(profilePicture.length>1_500_000){
          reject(new Error('Profile picture is too large after compression.'));
          return;
        }
        resolve(profilePicture);
      };
      image.src=reader.result;
    };
    reader.readAsDataURL(file);
  });
}
const ProjectSettingsContext=createContext({settings:defaultProjectSettings,setSettings:()=>{}});
const useLanguage=()=>useContext(LanguageContext);
const useAnimals=()=>useContext(AnimalsContext);
const useChat=()=>useContext(ChatContext);
const useProjectSettings=()=>useContext(ProjectSettingsContext);
const apiAnimal=animal=>({...animal,id:animal.id||animal.animalId,animalId:animal.animalId||animal.id,photo:animal.photo||({Cow:'🐄',Buffalo:'🐃',Goat:'🐐',Sheep:'🐑',Poultry:'🐓'}[animal.species]||'🐄'),risk:animal.risk||(animal.healthStatus==='High risk'?'Critical':animal.healthStatus==='Under observation'?'Moderate':'Healthy'),status:animal.status||animal.healthStatus||'Healthy',age:formatAnimalAge(animal)});

const nav = [
  ['/','Dashboard',LayoutDashboard], ['/livestock','My Livestock',PawPrint], ['/livestock/add','Add Livestock',Plus],
  ['/ai-detection','AI Disease Detection',ShieldPlus], ['/health-monitoring','Health Monitoring',HeartPulse],
  ['/fertility','Fertility Management',Activity], ['/nutrition','Nutrition Monitoring',Leaf],
  ['/vaccination','Vaccination Tracker',Syringe], ['/outbreak-map','Disease Outbreak Map',MapPin],
  ['/veterinary','Veterinary Finder',Stethoscope], ['/ai-assistant','AI Assistant',MessageCircle],
  ['/analytics','Analytics',BarChart3], ['/reports','Health Reports',FileText],
  ['/sensors','Sensor Management',Cpu], ['/notifications','Notifications',Bell],
  ['/settings','Settings',SettingsIcon], ['/contact','Contact',ContactIcon], ['/support','Support',CircleHelp]
];

const globalSearchPages=[
  {label:'Dashboard',path:'/',keywords:'home overview'},
  {label:'My Livestock',path:'/livestock',keywords:'animal animals cattle herd'},
  {label:'Add Livestock',path:'/livestock/add',keywords:'register animal'},
  {label:'AI Disease Detection',path:'/ai-detection',keywords:'disease symptom diagnosis assessment'},
  {label:'Health Monitoring',path:'/health-monitoring',keywords:'health reading temperature clinical'},
  {label:'Fertility Management',path:'/fertility',keywords:'reproduction breeding pregnancy heat'},
  {label:'Nutrition Monitoring',path:'/nutrition',keywords:'feed food water diet'},
  {label:'Vaccination Tracker',path:'/vaccination',keywords:'vaccines immunization schedule'},
  {label:'Disease Outbreak Map',path:'/outbreak-map',keywords:'outbreak map suspected disease reports'},
  {label:'Veterinary Finder',path:'/veterinary',keywords:'vet doctor clinic'},
  {label:'AI Assistant',path:'/ai-assistant',keywords:'chat help ask question'},
  {label:'Analytics',path:'/analytics',keywords:'statistics metrics'},
  {label:'Health Reports',path:'/reports',keywords:'export pdf csv'},
  {label:'Settings',path:'/settings',keywords:'profile preferences farm'},
  {label:'Support',path:'/support',keywords:'help ticket contact'}
];

function Header({setMenu}) {
  const {language,setLanguage,t}=useLanguage();
  const {animals}=useAnimals();
  const {settings}=useProjectSettings();
  const navigate=useNavigate();
  const [authenticatedProfile,setAuthenticatedProfile]=useState(readAuthenticatedProfile);
  const [profileImageFailed,setProfileImageFailed]=useState(false);
  const [query,setQuery]=useState('');
  const [searchOpen,setSearchOpen]=useState(false);
  useEffect(()=>{
    const updateAuthenticatedProfile=()=>setAuthenticatedProfile(readAuthenticatedProfile());
    window.addEventListener('agrivet-auth-changed',updateAuthenticatedProfile);
    return ()=>window.removeEventListener('agrivet-auth-changed',updateAuthenticatedProfile);
  },[]);
  const normalizedQuery=query.trim().toLowerCase();
  const profileInitials=getProfileInitials(settings.name||authenticatedProfile.name);
  const profilePicture=settings.profilePicture||authenticatedProfile.profilePicture;
  useEffect(()=>setProfileImageFailed(false),[profilePicture]);
  const animalMatches=normalizedQuery?animals.filter(animal=>`${animal.name} ${animal.id} ${animal.species} ${animal.breed||''}`.toLowerCase().includes(normalizedQuery)).slice(0,5):[];
  const pageMatches=normalizedQuery?globalSearchPages.filter(item=>`${item.label} ${item.keywords}`.toLowerCase().includes(normalizedQuery)).slice(0,5):[];
  function chooseResult(path){
    setQuery('');
    setSearchOpen(false);
    navigate(path);
  }
  function submitSearch(event){
    event.preventDefault();
    if(animalMatches.length)chooseResult(`/livestock/${animalMatches[0].id}`);
    else if(pageMatches.length)chooseResult(pageMatches[0].path);
  }
  return <header className="topbar">
    <button className="icon-button mobile-menu" onClick={()=>setMenu(v=>!v)}><Menu size={20}/></button>
    <div className="brand"><div className="brand-mark"><PawPrint size={20}/></div><div><b>AgriVet</b><span>AI</span></div></div>
    <nav className="topnav">
      <NavLink to="/fertility">{t('Fertility')}</NavLink><NavLink to="/health-monitoring">{t('Health')}</NavLink>
      <NavLink to="/nutrition">{t('Nutrition')}</NavLink><NavLink to="/ai-detection">{t('AI Detection')}</NavLink>
      <NavLink to="/vaccination">{t('Vaccination')}</NavLink>
    </nav>
    <div className="header-actions">
      <div className="global-search-shell" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setSearchOpen(false)}}>
        <form className="global-search" role="search" onSubmit={submitSearch}><Search size={15}/><input aria-label={t('Search animals, reports...')} value={query} onFocus={()=>setSearchOpen(true)} onChange={event=>{setQuery(event.target.value);setSearchOpen(true)}} placeholder={t('Search animals, reports...')}/></form>
        {searchOpen&&normalizedQuery&&<div className="global-search-panel" role="listbox">
          {animalMatches.map(animal=><button type="button" role="option" key={animal.id} onClick={()=>chooseResult(`/livestock/${animal.id}`)}><span className="search-result-icon">{animal.photo}</span><span><b>{animal.name}</b><small>{animal.id} · {animal.species}</small></span></button>)}
          {pageMatches.map(item=><button type="button" role="option" key={item.path} onClick={()=>chooseResult(item.path)}><Search size={14}/><span><b>{t(item.label)}</b><small>{t('Open section')}</small></span></button>)}
          {!animalMatches.length&&!pageMatches.length&&<p>{t('No matching animals or pages')}</p>}
        </div>}
      </div>
      <select aria-label="Language" className="language-select" value={language} onChange={event=>setLanguage(event.target.value)}><option>English</option><option>Tamil</option><option>Hindi</option></select>
      <button className="icon-button" onClick={()=>navigate('/notifications')}><Bell size={17}/><i>3</i></button>
      <button className="icon-button" aria-label={t('Support')} onClick={()=>navigate('/support')}><CircleHelp size={17}/></button>
      <button className="profile" onClick={()=>navigate('/settings')} title={t('Settings')} aria-label={t('Open settings')}><div className="profile-avatar">{profilePicture&&!profileImageFailed?<img src={profilePicture} alt="" onError={()=>setProfileImageFailed(true)}/>:profileInitials}</div><ChevronDown size={13}/></button>
    </div>
  </header>;
}

function Sidebar({open,setOpen}) {
  const {t}=useLanguage();
  const navigate=useNavigate();
  return <aside className={`sidebar ${open?'open':''}`}>
    <button className="drawer-close" onClick={()=>setOpen(false)}><X size={18}/></button>
    <div className="sidebar-label">{t('LIVESTOCK MANAGEMENT')}</div>
    <nav>
      {nav.map(([to,label,Icon])=><NavLink key={to} to={to} end={to==='/'} onClick={()=>setOpen(false)}><Icon size={16}/><span>{t(label)}</span></NavLink>)}
    </nav>
    <button className="logout" onClick={()=>{clearAuth();toast.success(t('Signed out securely'));navigate('/login')}}><LogOut size={16}/>{t('Logout')}</button>
  </aside>;
}

function Layout(){
  const [menu,setMenu]=useState(false);
  return <div className="app-shell">
    <Header setMenu={setMenu}/><Sidebar open={menu} setOpen={setMenu}/>
    {menu&&<button aria-label="Close menu" className="backdrop" onClick={()=>setMenu(false)}/>}
    <main className="workspace"><Outlet/></main>
    <FloatingChat/>
  </div>
}

function PageHeader({title,subtitle,actions}) {
  const {t}=useLanguage();
  return <div className="page-header"><div><h1>{t(title)}</h1>{subtitle&&<p>{t(subtitle)}</p>}</div>{actions&&<div className="header-actions">{actions}</div>}</div>
}

function StatCard({title,value,detail,tone='maroon',icon:Icon}) {
  const {t}=useLanguage();
  return <article className="stat-card"><div><span>{t(title)}</span><strong>{value}</strong><small>{t(detail)}</small></div>{Icon&&<div className={`stat-icon ${tone}`}><Icon size={18}/></div>}</article>
}

function Card({title,children,action,footer}) {
  const {t}=useLanguage();
  return <article className="card"><div className="card-head"><h3>{t(title)}</h3>{action}</div>{children}{footer&&<div className="card-footer">{footer}</div>}</article>
}

function RiskBadge({risk}) {
  const {t}=useLanguage();
  const cls=risk==='Critical'?'critical':risk==='Moderate'?'moderate':risk==='Healthy'?'healthy':'neutral';
  return <span className={`badge ${cls}`}><i/> {t(risk)}</span>
}

function Dashboard(){
  const navigate=useNavigate();
  const {animals,setAnimals}=useAnimals();
  const {t,language}=useLanguage();
  const [farm,setFarm]=useState('All farms');
  const [species,setSpecies]=useState('All animals');
  const [animalQuery,setAnimalQuery]=useState('');
  const [updatedAt,setUpdatedAt]=useState(new Date());
  const [records,setRecords]=useState(null);
  const [recordsError,setRecordsError]=useState(false);
  useEffect(()=>{
    let active=true;
    Promise.all([
      getModuleRecords('health'),
      getModuleRecords('fertility'),
      getModuleRecords('nutrition'),
      getModuleRecords('vaccination'),
      getAssessments()
    ]).then(([health,fertility,nutrition,vaccination,assessments])=>{
      if(active)setRecords({health,fertility,nutrition,vaccination,assessments});
    }).catch(error=>{
      console.error('Could not load dashboard records:',error);
      if(active){setRecordsError(true);toast.error(t('Could not load dashboard records'))}
    });
    return ()=>{active=false};
  },[t]);
  const farms=[...new Set(animals.map(animal=>animal.farm).filter(Boolean))];
  const speciesList=[...new Set(animals.map(animal=>animal.species))];
  const visibleAnimals=animals.filter(animal=>
    (farm==='All farms'||animal.farm===farm)&&
    (species==='All animals'||animal.species===species)&&
    (!animalQuery||`${animal.id} ${animal.name}`.toLowerCase().includes(animalQuery.toLowerCase()))
  );
  const healthy=visibleAnimals.filter(animal=>animal.status==='Healthy').length;
  const observations=visibleAnimals.filter(animal=>['Observation','Under observation'].includes(animal.status)).length;
  const highRisk=visibleAnimals.filter(animal=>['At Risk','High risk'].includes(animal.status)||animal.risk==='Critical').length;
  const latestHealthByAnimal=new Map();
  for(const record of records?.health||[])if(!latestHealthByAnimal.has(record.animalId))latestHealthByAnimal.set(record.animalId,record);
  const healthTrend=(records?.health||[])
    .filter(record=>record.temperature!==null&&record.temperature!==undefined&&record.temperature!==''&&Number.isFinite(Number(record.temperature)))
    .sort((a,b)=>new Date(a.eventDate||a.createdAt)-new Date(b.eventDate||b.createdAt))
    .slice(-7)
    .map(record=>({day:new Date(record.eventDate||record.createdAt).toLocaleDateString(language==='Tamil'?'ta-IN':language==='Hindi'?'hi-IN':'en-IN',{month:'short',day:'numeric'}),temperature:Number(record.temperature)}));
  const nutritionFeed=(records?.nutrition||[]).reduce((total,record)=>total+(Number(record.fields?.feedAmount)||0),0);
  const nutritionWater=(records?.nutrition||[]).reduce((total,record)=>total+(Number(record.fields?.waterIntake)||0),0);
  const today=new Date().toISOString().slice(0,10);
  const vaccinationDue=(records?.vaccination||[]).filter(record=>record.fields?.nextDueDate&&String(record.fields.nextDueDate).slice(0,10)>=today).length;
  const vaccinationOverdue=(records?.vaccination||[]).filter(record=>record.fields?.nextDueDate&&String(record.fields.nextDueDate).slice(0,10)<today).length;
  return <>
    <PageHeader title="Dashboard" subtitle={new Date().toLocaleDateString(language==='Tamil'?'ta-IN':language==='Hindi'?'hi-IN':'en-IN')} actions={<button className="btn primary" onClick={async()=>{try{const rows=await getAnimals();setAnimals(rows.map(apiAnimal));setUpdatedAt(new Date());toast.success(t('Dashboard refreshed'))}catch(error){toast.error(error.response?.data?.message||t('Could not refresh dashboard'))}}}>{t('Refresh')}</button>}/>
    <div className="filter-row">
      <label>{t('Farm')}<select value={farm} onChange={event=>setFarm(event.target.value)}><option value="All farms">{t('All farms')}</option>{farms.map(name=><option key={name}>{name}</option>)}</select></label>
      <label>{t('Animal type')}<select value={species} onChange={event=>setSpecies(event.target.value)}><option value="All animals">{t('All animals')}</option>{speciesList.map(name=><option key={name} value={name}>{t(name)}</option>)}</select></label>
      <label>{t('Animal ID')}<input value={animalQuery} onChange={event=>setAnimalQuery(event.target.value)} placeholder="Search ID or name"/></label>
      <label>{t('Date range')}<input type="date" defaultValue={new Date().toISOString().slice(0,10)}/></label>
      <span>{t('Last updated')}: {updatedAt.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span>
    </div>
    <div className="dashboard-grid">
      <Card title="Fertility Monitoring" action={<button className="text-action" onClick={()=>navigate('/fertility')}>{t('View Details')}</button>}><div className="big-metric">{records?records.fertility.length:'—'} <span>{t('saved records')}</span></div><p>{recordsError?t('Could not load dashboard records'):t('Counts are based on saved fertility records.')}</p></Card>
      <Card title="AI Health Alerts" action={<button className="text-action" onClick={()=>navigate('/livestock')}>{t('View All')}</button>}>{highRisk+observations?<div className="alert-list">{visibleAnimals.filter(animal=>animal.risk!=='Healthy').slice(0,4).map(animal=><div key={animal.id}><b>{animal.name} ({animal.id})</b><span>{t(animal.status)}</span><RiskBadge risk={animal.risk}/></div>)}</div>:<p>{t('No animals need follow-up.')}</p>}</Card>
      <Card title="Sensor Status" action={<button className="text-action" onClick={()=>navigate('/sensors')}>{t('View Sensors')}</button>}><div className="risk-summary"><strong>—</strong><span>{t('No sensor hardware is configured')}</span></div></Card>
      <Card title="Animal Risk Alerts" action={<button className="text-action" onClick={()=>navigate('/livestock')}>{t('Review Queue')}</button>}><div className="risk-summary"><strong>{highRisk+observations}</strong><span>{t('Animals need attention')}</span></div><div className="risk-bars"><span><b>{highRisk}</b> {t('High Risk')}</span><span><b>{observations}</b> {t('Under Observation')}</span></div></Card>
      <Card title="Nutrition Records" action={<button className="text-action" onClick={()=>navigate('/nutrition')}>{t('View Nutrition')}</button>}><div className="mini-stats nutrition"><div><b>{records?nutritionFeed.toFixed(1):'—'} kg</b><span>{t('Recorded feed')}</span></div><div><b>{records?nutritionWater.toFixed(1):'—'} L</b><span>{t('Recorded water')}</span></div><div><b>{records?records.nutrition.length:'—'}</b><span>{t('Saved records')}</span></div></div></Card>
      <Card title="Overall Livestock Health"><div className="health-score"><div className="score-ring"><b>{visibleAnimals.length?Math.round(healthy/visibleAnimals.length*100):'—'}%</b></div><div><p><i className="dot green"/>{t('Healthy')} <b>{healthy}</b></p><p><i className="dot amber"/>{t('Under Observation')} <b>{observations}</b></p><p><i className="dot red"/>{t('High Risk')} <b>{highRisk}</b></p></div></div></Card>
      <Card title="AI Disease Detection" action={<button className="text-action" onClick={()=>navigate('/ai-detection')}>{t('Analyse Animal')}</button>}><div className="detection"><ShieldPlus size={28}/><div><b>{records?records.assessments.length:'—'} {t('saved assessments')}</b><span>{t('Preliminary triage only')}</span></div></div></Card>
      <Card title="Vaccination Tracker" action={<button className="text-action" onClick={()=>navigate('/vaccination')}>{t('View Schedule')}</button>}><div className="vac-list"><div><span>{t('Records')}</span><b>{records?records.vaccination.length:'—'}</b></div><div><span>{t('Upcoming')}</span><b>{records?vaccinationDue:'—'}</b></div><div><span>{t('Overdue')}</span><b>{records?vaccinationOverdue:'—'}</b></div></div></Card>
      <Card title="Health Trends">{healthTrend.length?<div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={healthTrend}><CartesianGrid stroke="#eee" vertical={false}/><XAxis dataKey="day" tick={{fontSize:10}}/><YAxis hide/><Tooltip/><Area type="monotone" dataKey="temperature" name="°C" stroke="#851D25" fill="#851D2515"/></AreaChart></ResponsiveContainer></div>:<div className="empty-state"><p>{recordsError?t('Could not load dashboard records'):t('No saved health readings yet.')}</p></div>}</Card>
    </div>
    <Card title="Recent Livestock Health Records" action={<button className="text-action" onClick={()=>navigate('/livestock')}>{t('View All')}</button>}><div className="table-wrap"><table><thead><tr><th>{t('Animal ID')}</th><th>{t('Name')}</th><th>{t('Species')}</th><th>{t('Health Status')}</th><th>{t('Temperature')}</th><th>{t('Risk')}</th><th>{t('Last Reading')}</th></tr></thead><tbody>{visibleAnimals.slice(0,8).map(animal=>{const reading=latestHealthByAnimal.get(animal.id);return <tr key={animal.id} onClick={()=>navigate(`/livestock/${animal.id}`)}><td>{animal.id}</td><td><b>{animal.name}</b></td><td>{t(animal.species)}</td><td>{t(animal.status)}</td><td>{reading?.temperature==null?'—':`${reading.temperature} °C`}</td><td><RiskBadge risk={animal.risk}/></td><td>{reading?.eventDate?new Date(reading.eventDate).toLocaleString():'—'}</td></tr>})}</tbody></table>{!visibleAnimals.length&&<div className="empty-state"><p>{t('No animals match these filters')}</p></div>}</div></Card>
  </>
}

function Livestock(){
  const navigate=useNavigate(); const [view,setView]=useState('table'); const [q,setQ]=useState('');
  const {animals,setAnimals}=useAnimals(); const {t}=useLanguage();
  const [deletingId,setDeletingId]=useState('');
  const [species,setSpecies]=useState('All species');const [breed,setBreed]=useState('All breeds');const [risk,setRisk]=useState('All risks');
  const filtered=animals.filter(a=>`${a.name}${a.id}${a.species}`.toLowerCase().includes(q.toLowerCase())&&
    (species==='All species'||a.species===species)&&(breed==='All breeds'||a.breed===breed)&&(risk==='All risks'||a.risk===risk));
  const healthyCount=animals.filter(a=>a.risk==='Healthy').length;
  const observedCount=animals.filter(a=>a.risk==='Moderate').length;
  const highRiskCount=animals.filter(a=>a.risk==='Critical').length;
  async function removeAnimal(animal){
    if(!window.confirm(`Delete ${animal.name}? This action cannot be undone.`))return;
    setDeletingId(animal.id);
    try{
      await deleteAnimalRequest(animal.id);
      setAnimals(previous=>previous.filter(item=>item.id!==animal.id));
      toast.success(`${animal.name} ${t('deleted successfully')}`);
    }catch(error){
      console.error(`Could not delete animal ${animal.id}:`,error);
      toast.error(error.response?.data?.message||t('Could not delete animal'));
    }finally{setDeletingId('')}
  }
  return <>
    <PageHeader title="My Livestock" subtitle="Manage and monitor your registered animals" actions={<button className="btn primary" onClick={()=>navigate('/livestock/add')}><Plus size={16}/> {t('Add Livestock')}</button>}/>
    <div className="stat-row"><StatCard title="Total Livestock" value={animals.length} detail="All registered animals" icon={PawPrint}/><StatCard title="Healthy" value={healthyCount} detail="Normal health status" tone="green" icon={HeartPulse}/><StatCard title="Under Observation" value={observedCount} detail="Requires monitoring" tone="amber" icon={Activity}/><StatCard title="High Risk" value={highRiskCount} detail="Veterinary review" tone="red" icon={ShieldPlus}/></div>
    <Card title=""><div className="toolbar"><label className="global-search"><Search size={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder={t('Search name or Animal ID')}/></label><select value={species} onChange={event=>setSpecies(event.target.value)}><option value="All species">{t('All species')}</option>{[...new Set(animals.map(a=>a.species))].map(item=><option key={item} value={item}>{t(item)}</option>)}</select><select value={breed} onChange={event=>setBreed(event.target.value)}><option value="All breeds">{t('All breeds')}</option>{[...new Set(animals.map(a=>a.breed).filter(Boolean))].map(item=><option key={item}>{item}</option>)}</select><select value={risk} onChange={event=>setRisk(event.target.value)}><option value="All risks">{t('All risks')}</option><option value="Healthy">{t('Healthy')}</option><option value="Moderate">{t('Moderate')}</option><option value="Critical">{t('Critical')}</option></select><div className="view-toggle"><button className={view==='table'?'active':''} onClick={()=>setView('table')}>{t('Table')}</button><button className={view==='grid'?'active':''} onClick={()=>setView('grid')}>{t('Grid')}</button></div></div>
      {view==='table'?<div className="table-wrap"><table><thead><tr><th>{t('Animal ID')}</th><th>{t('Photograph')}</th><th>{t('Animal Name')}</th><th>{t('Species')}</th><th>{t('Breed')}</th><th>{t('Age')}</th><th>{t('Health Status')}</th><th>{t('Vaccination')}</th><th>{t('Actions')}</th></tr></thead><tbody>{filtered.map(a=><tr key={a.id}><td>{a.id}</td><td><div className="animal-photo">{a.photo}</div></td><td><b>{a.name}</b></td><td>{t(a.species)}</td><td>{a.breed}</td><td>{a.age}</td><td><RiskBadge risk={a.risk}/></td><td><span className="badge healthy"><i/> {t('Up to date')}</span></td><td><button className="text-action" onClick={()=>navigate(`/livestock/${a.id}`)}>{t('View')}</button><button type="button" className="text-action danger-action" disabled={deletingId===a.id} onClick={()=>removeAnimal(a)}>{t(deletingId===a.id?'Deleting...':'Delete')}</button></td></tr>)}</tbody></table></div>:<div className="animal-grid">{filtered.map(a=><article className="animal-card" key={a.id}><div className="animal-photo large">{a.photo}</div><h3>{a.name}</h3><span>{a.id} · {t(a.species)}</span><RiskBadge risk={a.risk}/><button className="btn light" onClick={()=>navigate(`/livestock/${a.id}`)}>{t('View Profile')}</button><button type="button" className="btn light danger-action" disabled={deletingId===a.id} onClick={()=>removeAnimal(a)}><Trash2 size={13}/>{t(deletingId===a.id?'Deleting...':'Delete')}</button></article>)}</div>}
    </Card>
  </>
}

function AddLivestock(){
  const navigate=useNavigate();
  const {setAnimals}=useAnimals();const {t}=useLanguage();
  const {settings}=useProjectSettings();
  const [saving,setSaving]=useState(false);
  async function submit(e){
    e.preventDefault();setSaving(true);
    const form=new FormData(e.currentTarget);
    const enteredWeight=Number(form.get('weight'));
    const weightKg=Number.isFinite(enteredWeight)&&enteredWeight>0?(settings.weightUnit==='Pounds (lb)'?enteredWeight/2.20462:enteredWeight):undefined;
    const animal={name:String(form.get('name')||'').trim(),species:form.get('species'),breed:String(form.get('breed')||'').trim(),gender:form.get('gender'),dateOfBirth:form.get('dateOfBirth')||undefined,age:form.get('age')?Number(form.get('age')):undefined,weightKg,earTag:form.get('earTag'),farm:form.get('farm')||settings.farmName,group:form.get('group'),healthStatus:form.get('healthStatus'),temperature:Number(form.get('temperature'))||undefined,heartRate:Number(form.get('heartRate'))||undefined};
    try{const saved=apiAnimal(await createAnimal(animal));setAnimals(previous=>[...previous,saved]);toast.success(`${saved.name} (${saved.id}) ${t('saved successfully')}`);navigate('/livestock')}
    catch(error){toast.error(error.response?.data?.message||'Could not save this animal. Please check the server connection')}
    finally{setSaving(false)}
  }
  return <><PageHeader title="Add Livestock" subtitle="Register a new animal and initial health information"/><form className="form-grid" onSubmit={submit}>
    <Card title="Animal Information"><div className="fields"><label>{t('Animal name')}<input name="name" required placeholder="e.g. Lakshmi"/></label><label>{t('Animal ID')}<input value="Generated when saved" readOnly/></label><label>{t('Species')}<select name="species" required>{['Cow','Buffalo','Goat','Sheep','Poultry'].map(item=><option key={item} value={item}>{t(item)}</option>)}</select></label><label>{t('Breed')}<input name="breed" required placeholder={t('Breed')}/></label><label>{t('Gender')}<select name="gender"><option value="Female">{t('Female')}</option><option value="Male">{t('Male')}</option></select></label><label>{t('Age (years)')}<input name="age" type="number" min="0" step="0.1" placeholder={t('Optional if date of birth is known')}/></label><label>{t('Date of birth')}<input name="dateOfBirth" type="date"/></label><label>{t('Weight')} ({settings.weightUnit==='Pounds (lb)'?'lb':'kg'})<input name="weight" type="number" min="0" step="any"/></label><label>{t('Ear tag number')}<input name="earTag"/></label><label>{t('Farm name')}<input name="farm" defaultValue={settings.farmName}/></label><label>{t('Animal group or barn')}<input name="group" placeholder="Dairy group A"/></label></div></Card>
    <Card title="Initial Health Information"><div className="fields"><label>{t('Body temperature (°C)')}<input name="temperature" type="number" step="0.1"/></label><label>{t('Heart rate (BPM)')}<input name="heartRate" type="number"/></label><label>{t('Current health status')}<select name="healthStatus"><option>Healthy</option><option>Under observation</option><option>High risk</option></select></label><label>{t('Assigned sensor')}<select><option>None</option><option>Sensor AV-18</option></select></label><label className="full">{t('Existing medical conditions')}<textarea name="conditions"/></label><label className="full">{t('Additional notes')}<textarea name="notes"/></label></div></Card>
    <div className="form-actions"><button type="button" className="btn light" onClick={()=>navigate('/livestock')}>{t('Cancel')}</button><button type="reset" className="btn light">{t('Reset')}</button><button className="btn primary" type="submit" disabled={saving}>{saving?'Saving...':t('Save Livestock')}</button></div>
  </form></>
}

function AIDetection(){
  const {animals}=useAnimals();
  const {settings}=useProjectSettings();
  const [assessment,setAssessment]=useState(null);
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  async function analyse(event){
    event.preventDefault();
    setLoading(true);
    const form=new FormData(event.currentTarget);
    const enteredTemperature=form.get('temperature')?Number(form.get('temperature')):undefined;
    const inputs={
      animalId:String(form.get('animalId')||''),
      symptoms:form.getAll('symptoms'),
      temperature:enteredTemperature===undefined?undefined:settings.temperatureUnit==='Fahrenheit (°F)'?(enteredTemperature-32)*5/9:enteredTemperature,
      temperatureUnit:settings.temperatureUnit,
      heartRate:form.get('heartRate')?Number(form.get('heartRate')):undefined,
      feedIntake:form.get('feedIntake'),
      activity:form.get('activity'),
      description:String(form.get('description')||'').trim()
    };
    try{
      const response=await assessAnimal(inputs);
      setAssessment({animalId:inputs.animalId,inputs,result:response.data,saved:false});
      toast.success('Preliminary assessment complete');
    }catch(error){
      toast.error(error.response?.data?.message||'Could not complete the assessment. Check the server connection and try again.');
    }finally{setLoading(false)}
  }
  async function save(){
    if(!assessment||assessment.saved||saving)return;
    setSaving(true);
    try{
      await saveAssessment(assessment);
      setAssessment(previous=>({...previous,saved:true}));
      toast.success('Assessment saved');
    }catch(error){
      toast.error(error.response?.data?.message||'Could not save this assessment. Please try again.');
    }finally{setSaving(false)}
  }
  function downloadReport(){
    if(!assessment)return;
    const animal=animals.find(item=>item.id===assessment.animalId);
    const result=assessment.result;
    const report=[
      `Animal: ${animal?.name||assessment.animalId} (${assessment.animalId})`,
      `Species: ${animal?.species||'Not recorded'}`,
      `Assessment date: ${new Date().toLocaleString()}`,
      `Reported symptoms: ${assessment.inputs.symptoms.join(', ')||'None selected'}`,
      `Temperature: ${assessment.inputs.temperature===undefined?'Not recorded':settings.temperatureUnit==='Fahrenheit (°F)'?(assessment.inputs.temperature*9/5+32).toFixed(1):assessment.inputs.temperature} ${settings.temperatureUnit==='Fahrenheit (°F)'?'°F':'°C'}`,
      `Heart rate: ${assessment.inputs.heartRate??'Not recorded'} BPM`,
      `Feed intake: ${assessment.inputs.feedIntake}`,
      `Activity: ${assessment.inputs.activity}`,
      `Description: ${assessment.inputs.description||'None provided'}`,
      `Risk level: ${result.riskLevel}`,
      `Disease identification: ${result.possibleConditions?.join(', ')||'No diagnosis made'}`,
      `Assessment summary: ${result.summary||'Preliminary information only'}`,
      `Reasoning: ${result.reasoning}`,
      `Recommended next steps: ${result.recommendedNextSteps.join('; ')}`,
      '',
      'Preliminary information only — this is not a diagnosis. Consult a qualified veterinarian.'
    ].join('\n');
    const pdf=new jsPDF();
    pdf.setFontSize(18);
    pdf.text('AgriVet AI — Assessment Report',14,18);
    pdf.setFontSize(10);
    pdf.text(pdf.splitTextToSize(report,180),14,30);
    pdf.save(`agrivet-assessment-${assessment.animalId}.pdf`);
    toast.success('Assessment report downloaded');
  }
  const result=assessment?.result;
  return <><PageHeader title="AI Disease Detection" subtitle="Rule-based observation summary — not a trained diagnostic model or confirmed diagnosis"/><div className="assessment-grid"><Card title="Animal Assessment"><form onSubmit={analyse} className="assessment-form"><label>Registered animal<select name="animalId" required defaultValue=""><option value="" disabled>Select an animal</option>{animals.map(animal=><option key={animal.id} value={animal.id}>{animal.id} — {animal.name}</option>)}</select></label><div className="symptom-grid">{['Fever','Loss of appetite','Reduced movement','Coughing','Breathing difficulty','Skin lesions','Mouth lesions','Swelling','Diarrhoea','Reduced milk production','Abnormal behaviour'].map(symptom=><label key={symptom}><input name="symptoms" type="checkbox" value={symptom}/> {symptom}</label>)}</div><div className="fields"><label>Body temperature ({settings.temperatureUnit==='Fahrenheit (°F)'?'°F':'°C'})<input name="temperature" type="number" step="0.1"/></label><label>Heart rate (BPM)<input name="heartRate" type="number"/></label><label>Feed intake<select name="feedIntake"><option>Normal</option><option>Reduced</option><option>Not eating</option></select></label><label>Activity<select name="activity"><option>Normal</option><option>Reduced</option><option>Severe change</option></select></label></div><label>Additional description<textarea name="description" placeholder="Describe observed changes"/></label><button className="btn primary" disabled={loading||animals.length===0}>{loading?'Preparing summary...':'Generate Preliminary Summary'}</button></form></Card>
  <Card title="AI Assessment Result">{result?<div className="assessment-result"><span className="disclaimer">Preliminary information only — this tool does not diagnose or identify diseases.</span><h3>Assessment summary</h3><p>{result.summary}</p><h3>Disease identification</h3><p>{result.possibleConditions?.length?result.possibleConditions.join(', '):'No specific disease identified from the submitted observations.'}</p><h3>Review priority</h3><RiskBadge risk={result.riskLevel}/><h3>Reported observations</h3>{result.reportedDetails?.length?<ul>{result.reportedDetails.map((detail,index)=><li key={`${detail}-${index}`}>{detail}</li>)}</ul>:<p>No symptoms or measurements were entered.</p>}<h3>Reasoning</h3><p>{result.reasoning}</p><h3>Recommended next steps</h3><ul>{result.recommendedNextSteps.map(step=><li key={step}>{step}</li>)}</ul><div className="form-actions"><button className="btn light" disabled={saving||assessment.saved} onClick={save}>{assessment.saved?'Saved':saving?'Saving...':'Save Assessment'}</button><button className="btn primary" onClick={downloadReport}>Download Report</button></div></div>:<div className="empty-state"><ShieldPlus size={38}/><h3>No assessment yet</h3><p>Select an animal and complete the assessment form.</p></div>}</Card></div></>;
}

function GenericModule({title,subtitle,type='records'}){
  const navigate=useNavigate();
  const {animals}=useAnimals();
  const {t}=useLanguage();
  const [records,setRecords]=useState([]);
  const [showRecordForm,setShowRecordForm]=useState(false);
  const [savingRecord,setSavingRecord]=useState(false);
  useEffect(()=>{
    let active=true;
    getModuleRecords(type).then(rows=>{if(active)setRecords(rows)}).catch(error=>{
      console.error(`Could not load ${type} records:`,error);
      if(active)toast.error(t('Could not load records'));
    });
    return ()=>{active=false};
  },[type,t]);
  const addRecord=<button type="button" className="btn primary" onClick={()=>setShowRecordForm(true)}><Plus size={15}/> {t('Add Record')}</button>;
  async function saveRecord(event){
    event.preventDefault();
    setSavingRecord(true);
    const form=new FormData(event.currentTarget);
    const record={
      animalId:String(form.get('animalId')||''),
      eventDate:String(form.get('eventDate')||''),
      notes:String(form.get('notes')||'').trim()
    };
    const numberField=name=>form.get(name)===''?undefined:Number(form.get(name));
    if(type==='health'){
      Object.assign(record,{temperature:numberField('temperature'),heartRate:numberField('heartRate'),healthStatus:String(form.get('healthStatus')||'')});
    }else if(type==='fertility'){
      record.fields={eventType:String(form.get('eventType')||'')};
    }else if(type==='nutrition'){
      record.fields={feedType:String(form.get('feedType')||''),feedAmount:numberField('feedAmount'),waterIntake:numberField('waterIntake')};
    }else if(type==='vaccination'){
      record.fields={vaccineName:String(form.get('vaccineName')||''),batchNumber:String(form.get('batchNumber')||''),nextDueDate:String(form.get('nextDueDate')||''),administeredBy:String(form.get('administeredBy')||'')};
    }
    try{
      const saved=await createModuleRecord(type,record);
      setRecords(previous=>[saved,...previous]);
      setShowRecordForm(false);
      toast.success(t('Record saved successfully'));
    }catch(error){
      console.error(`Could not save ${type} record:`,error);
      toast.error(error.response?.data?.message||t('Could not save record'));
    }finally{
      setSavingRecord(false);
    }
  }
  const formFields=type==='health'
    ? <><label>{t('Temperature')} (°C)<input name="temperature" type="number" step="0.1" min="0" max="50" required/></label><label>{t('Heart rate (BPM)')}<input name="heartRate" type="number" min="0"/></label><label>{t('Health Status')}<select name="healthStatus"><option>Healthy</option><option>Under observation</option><option>High risk</option></select></label></>
    : type==='fertility'
      ? <label>{t('Event type')}<select name="eventType" required><option value="">{t('Select event')}</option><option>Heat observation</option><option>Breeding / insemination</option><option>Pregnancy check</option><option>Veterinary checkup</option><option>Calving</option></select></label>
      : type==='nutrition'
        ? <><label>{t('Feed type')}<select name="feedType" required><option value="">{t('Select feed')}</option><option>Forage</option><option>Concentrate</option><option>Mineral mix</option><option>Other</option></select></label><label>{t('Feed amount (kg)')}<input name="feedAmount" type="number" min="0" step="any" required/></label><label>{t('Water intake (L)')}<input name="waterIntake" type="number" min="0" step="any"/></label></>
        : <><label>{t('Vaccine name')}<input name="vaccineName" required/></label><label>{t('Batch / lot number')}<input name="batchNumber"/></label><label>{t('Next due date')}<input name="nextDueDate" type="date"/></label><label>{t('Administered by')}<input name="administeredBy"/></label></>;
  const recordForm=showRecordForm&&<div className="record-modal-backdrop">
    <section className="record-modal" role="dialog" aria-modal="true" aria-labelledby="record-modal-title">
      <div className="record-modal-head"><h2 id="record-modal-title">{t('Add Record')} · {t(title)}</h2><button type="button" className="icon-button" aria-label={t('Close')} onClick={()=>setShowRecordForm(false)}><X size={18}/></button></div>
      <form onSubmit={saveRecord}>
        <div className="fields">
          <label>{t('Animal')}<select name="animalId" required defaultValue=""><option value="" disabled>{t('Select animal')}</option>{animals.map(animal=><option key={animal.id} value={animal.id}>{animal.id} — {animal.name}</option>)}</select></label>
          <label>{t('Date')}<input name="eventDate" type="date" defaultValue={new Date().toISOString().slice(0,10)} required/></label>
          {formFields}
          <label className="full">{t('Notes')}<textarea name="notes" maxLength="1000"/></label>
        </div>
        <div className="form-actions"><button type="button" className="btn light" onClick={()=>setShowRecordForm(false)}>{t('Cancel')}</button><button type="submit" className="btn primary" disabled={savingRecord||animals.length===0}>{savingRecord?t('Saving...'):t('Save Record')}</button></div>
      </form>
    </section>
  </div>;
  const recordsCard=<Card title="Recent records"><div className="table-wrap"><table><thead><tr><th>{t('Animal')}</th><th>{t('Date')}</th><th>{t('Details')}</th><th>{t('Notes')}</th></tr></thead><tbody>{records.length?records.map(record=>{
    const animal=animals.find(item=>item.id===record.animalId);
    const details=type==='health'
      ? [['Temperature',record.temperature==null?'':`${record.temperature} °C`],['Heart rate',record.heartRate==null?'':`${record.heartRate} BPM`],['Status',record.healthStatus||'']].filter(([,value])=>value).map(([label,value])=>`${t(label)}: ${value}`).join(' · ')
      : Object.entries(record.fields||{}).filter(([,value])=>value!==''&&value!=null).map(([label,value])=>`${t(label)}: ${value}`).join(' · ');
    return <tr key={record._id}><td>{animal?.name||record.animalId}</td><td>{new Date(record.eventDate||record.createdAt).toLocaleDateString()}</td><td>{details||'—'}</td><td>{record.notes||'—'}</td></tr>;
  }):<tr><td colSpan="4">{t('No records available')}</td></tr>}</tbody></table></div></Card>;
  const needsAttention=animals.filter(animal=>animal.risk!=='Healthy');
  const dateLabel=date=>new Date(date).toLocaleDateString(undefined,{month:'short',day:'numeric'});
  const hasNumber=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value));
  const healthTrend=records.filter(record=>hasNumber(record.temperature)).slice().reverse().slice(-7).map(record=>({day:dateLabel(record.eventDate||record.createdAt),temperature:Number(record.temperature)}));
  const feedTrend=records.filter(record=>hasNumber(record.fields?.feedAmount)).slice().reverse().slice(-7).map(record=>({day:dateLabel(record.eventDate||record.createdAt),feed:Number(record.fields.feedAmount)}));
  const waterTrend=records.filter(record=>hasNumber(record.fields?.waterIntake)).slice().reverse().slice(-7).map(record=>({day:dateLabel(record.eventDate||record.createdAt),water:Number(record.fields.waterIntake)}));
  const todaysNutrition=records.filter(record=>String(record.eventDate||record.createdAt||'').slice(0,10)===today);
  const feedTotal=todaysNutrition.reduce((total,record)=>total+(Number(record.fields?.feedAmount)||0),0);
  const waterTotal=todaysNutrition.reduce((total,record)=>total+(Number(record.fields?.waterIntake)||0),0);
  const feedTypes=[...new Set(records.map(record=>record.fields?.feedType).filter(Boolean))].map(feedType=>({feedType,total:records.filter(record=>record.fields?.feedType===feedType).reduce((sum,record)=>sum+(Number(record.fields?.feedAmount)||0),0)}));
  const todayVaccinations=records.filter(record=>record.fields?.nextDueDate).map(record=>({...record,dueDate:String(record.fields.nextDueDate).slice(0,10)}));
  const dueVaccinations=todayVaccinations.filter(record=>record.dueDate>=today);
  const overdueVaccinations=todayVaccinations.filter(record=>record.dueDate<today);

  if(type==='health') return <>
    <PageHeader title={title} subtitle={subtitle} actions={addRecord}/>{recordForm}{recordsCard}
    <section className="health-hero">
      <div><span className="health-eyebrow">{t('Herd health overview')}</span><h2>{t('Clinical readings at a glance')}</h2><p>{t('Monitor wellness signals and follow up on animals that need attention.')}</p></div>
      <div className="health-score-pill"><strong>{records.length}</strong><span>{t('Saved health records')}</span></div>
    </section>
    <div className="health-dashboard">
      <Card title={t('Temperature trend (°C)')}>{healthTrend.length?<div className="health-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={healthTrend}><CartesianGrid stroke="#e8eef0" vertical={false}/><XAxis dataKey="day" tick={{fontSize:10}}/><YAxis domain={['auto','auto']} tick={{fontSize:9}}/><Tooltip/><Area type="monotone" dataKey="temperature" name="°C" stroke="#167f79" fill="#167f791c" strokeWidth={3}/></AreaChart></ResponsiveContainer></div>:<div className="empty-state"><p>{t('No saved temperature readings yet.')}</p></div>}</Card>
      <Card title={t('Needs attention')} action={<span className="health-alert-count">{needsAttention.length}</span>}>
        <div className="health-alert-list">{needsAttention.length?needsAttention.slice(0,4).map(animal=><div className="health-alert-row" key={animal.id}><span className="animal-photo">{animal.photo}</span><div><b>{animal.name}</b><small>{animal.id} · {t(animal.species)}</small></div><RiskBadge risk={animal.risk}/><button className="text-action" onClick={()=>navigate(`/livestock/${animal.id}`)}>{t('View')}</button></div>):<p className="health-empty">{t('No animals need follow-up.')}</p>}</div>
      </Card>
    </div>
    <Card title={t('Latest clinical records')}><div className="table-wrap"><table><thead><tr><th>{t('Animal')}</th><th>{t('Date')}</th><th>{t('Temperature')}</th><th>{t('Heart rate (BPM)')}</th><th>{t('Health Status')}</th></tr></thead><tbody>{records.slice(0,8).map(record=>{const animal=animals.find(item=>item.id===record.animalId);return <tr key={record._id}><td><b>{animal?.name||record.animalId}</b></td><td>{dateLabel(record.eventDate||record.createdAt)}</td><td>{record.temperature==null?'—':`${record.temperature} °C`}</td><td>{record.heartRate??'—'}</td><td>{record.healthStatus||'—'}</td></tr>})}{!records.length&&<tr><td colSpan="5">{t('No records available')}</td></tr>}</tbody></table></div></Card>
  </>;

  if(type==='fertility') return <>
    <PageHeader title={title} subtitle={subtitle} actions={addRecord}/>{recordForm}{recordsCard}
    <section className="fertility-hero">
      <div className="fertility-orbit"><HeartPulse size={32}/><span>{t('HERD CYCLE')}</span></div>
      <div className="fertility-hero-copy"><span className="fertility-eyebrow">{t('Reproductive planning')}</span><h2>{t('Saved fertility events')}</h2><p>{t('Events shown here come from records you have saved.')}</p></div>
      <div className="fertility-next"><small>{t('Events recorded')}</small><strong>{records.length}</strong><span>{t('Saved records')}</span></div>
    </section>
    <div className="fertility-stats">
      <div><span>{t('Animals monitored')}</span><strong>{animals.length}</strong><small>{t('Registered herd')}</small></div>
      <div><span>{t('Heat observations')}</span><strong>{records.filter(record=>record.fields?.eventType==='Heat observation').length}</strong><small>{t('Saved records')}</small></div>
      <div><span>{t('Checkups')}</span><strong>{records.filter(record=>record.fields?.eventType==='Veterinary checkup').length}</strong><small>{t('Saved records')}</small></div>
      <div><span>{t('Pregnancy checks')}</span><strong>{records.filter(record=>record.fields?.eventType==='Pregnancy check').length}</strong><small>{t('Saved records')}</small></div>
    </div>
    <Card title={t('Recent fertility records')}>{recordsCard}</Card>
  </>;

  if(type==='nutrition') return <>
    <PageHeader title={title} subtitle={subtitle} actions={addRecord}/>{recordForm}{recordsCard}
    <section className="nutrition-hero">
      <div><span className="nutrition-eyebrow">{t('DAILY HERD INTAKE')}</span><h2>{t('Saved feed and water records')}</h2><p>{t('Totals are calculated from the records entered for today.')}</p></div>
      <div className="intake-total"><Leaf size={22}/><strong>{feedTotal.toFixed(1)} <small>kg</small></strong><span>{t('Feed today')}</span></div>
      <div className="intake-total water"><Activity size={22}/><strong>{waterTotal.toFixed(1)} <small>L</small></strong><span>{t('Water today')}</span></div>
    </section>
    <div className="nutrition-dashboard">
      <Card title={t('Feed intake · kg')}>{feedTrend.length?<div className="nutrition-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={feedTrend}><CartesianGrid stroke="#e6eee4" vertical={false}/><XAxis dataKey="day" tick={{fontSize:10}}/><YAxis tick={{fontSize:9}}/><Tooltip/><Bar dataKey="feed" name="Feed (kg)" fill="#6c9d43" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div>:<div className="empty-state"><p>{t('No saved feed records yet.')}</p></div>}</Card>
      <Card title={t('Water intake · L')}>{waterTrend.length?<div className="nutrition-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={waterTrend}><CartesianGrid stroke="#e5edf2" vertical={false}/><XAxis dataKey="day" tick={{fontSize:10}}/><YAxis tick={{fontSize:9}}/><Tooltip/><Area type="monotone" dataKey="water" name="Water (L)" stroke="#3985b5" fill="#3985b51c" strokeWidth={3}/></AreaChart></ResponsiveContainer></div>:<div className="empty-state"><p>{t('No saved water records yet.')}</p></div>}</Card>
      <Card title={t('Feed groups')}>{feedTypes.length?<div className="feed-groups">{feedTypes.map(({feedType,total})=><div className="feed-group" key={feedType}><div><b>{t(feedType)}</b><span>{total.toFixed(1)} kg</span></div></div>)}</div>:<div className="empty-state"><p>{t('No saved feed records yet.')}</p></div>}</Card>
      <Card title={t('Intake records')}><div className="risk-summary"><strong>{records.length}</strong><span>{t('Saved nutrition records')}</span></div></Card>
    </div>
  </>;

  if(type==='vaccination') return <>
    <PageHeader title={title} subtitle={subtitle} actions={addRecord}/>{recordForm}{recordsCard}
    <section className="vaccination-hero">
      <div className="vaccination-shield"><Syringe size={28}/></div>
      <div><span className="vaccination-eyebrow">{t('HERD IMMUNIZATION')}</span><h2>{t('Saved vaccination records')}</h2><p>{t('Due dates below come from records you have entered.')}</p></div>
      <div className="vaccination-progress"><div><strong>{records.length}</strong><span>{t('saved records')}</span></div></div>
    </section>
    <div className="vaccination-stats"><div className="complete"><span>{t('Records')}</span><strong>{records.length}</strong></div><div className="upcoming"><span>{t('Upcoming')}</span><strong>{dueVaccinations.length}</strong></div><div className="overdue"><span>{t('Overdue')}</span><strong>{overdueVaccinations.length}</strong></div></div>
    <div className="vaccination-content">
      <Card title={t('Upcoming schedule')}><div className="vaccine-timeline">{dueVaccinations.slice().sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).map(record=>{const animal=animals.find(item=>item.id===record.animalId);return <div className="vaccine-event" key={record._id}><div className="vaccine-date"><b>{new Date(record.dueDate).getDate()}</b><span>{new Date(record.dueDate).toLocaleDateString(undefined,{month:'short'})}</span></div><div className="vaccine-event-body"><div><b>{record.fields.vaccineName||t('Vaccination')}</b><span>{animal?.name||record.animalId}</span></div><span className="vaccine-state">{record.dueDate===today?t('Due today'):t('Upcoming')}</span></div></div>})}{!dueVaccinations.length&&<div className="empty-state"><p>{t('No upcoming vaccination dates saved.')}</p></div>}</div></Card>
      <Card title={t('Overdue vaccinations')}><div className="vaccine-timeline">{overdueVaccinations.map(record=>{const animal=animals.find(item=>item.id===record.animalId);return <div className="vaccine-event soon" key={record._id}><div className="vaccine-date"><b>{new Date(record.dueDate).getDate()}</b><span>{new Date(record.dueDate).toLocaleDateString(undefined,{month:'short'})}</span></div><div className="vaccine-event-body"><div><b>{record.fields.vaccineName||t('Vaccination')}</b><span>{animal?.name||record.animalId}</span></div><span className="vaccine-state due-soon">{t('Overdue')}</span></div></div>})}{!overdueVaccinations.length&&<div className="empty-state"><p>{t('No overdue vaccination dates saved.')}</p></div>}</div></Card>
    </div>
  </>;

  return <><PageHeader title={title} subtitle={subtitle} actions={addRecord}/>{recordForm}{recordsCard}<div className="module-grid"><Card title={`${title} Overview`}><div className="empty-state"><p>{t('No records available')}</p></div></Card></div></>
}

function Analytics(){
  const {animals}=useAnimals();const {t}=useLanguage();
  const healthy=animals.filter(animal=>animal.risk==='Healthy').length;
  const healthAlerts=animals.filter(animal=>animal.risk!=='Healthy').length;
  const distribution=['Cow','Buffalo','Goat','Sheep','Poultry'].map(species=>({name:species,count:animals.filter(animal=>animal.species===species).length})).filter(row=>row.count);
  const health=[{name:'Healthy',count:healthy},{name:'Observation',count:animals.filter(animal=>animal.risk==='Moderate').length},{name:'High risk',count:animals.filter(animal=>animal.risk==='Critical').length}];
  const palette=['#851d25','#4caf50','#f59e0b','#7096c6','#a477b8'];
  function exportCsv(){const lines=['Metric,Value',`Total livestock,${animals.length}`,`Healthy animals,${healthy}`,`Health alerts,${healthAlerts}`,'Sensor connectivity,Not configured'];downloadFile('agrivet-analytics.csv',lines.join('\n'),'text/csv');}
  return <><PageHeader title="Analytics" subtitle="Farm-wide indicators calculated from registered animal records" actions={<button className="btn primary" onClick={exportCsv}>{t('Export analytics CSV')}</button>}/>
    <div className="analytics-kpis"><div className="analytics-kpi"><span>{t('Total livestock')}</span><strong>{animals.length}</strong><small>{t('Registered animals')}</small></div><div className="analytics-kpi"><span>{t('Healthy livestock')}</span><strong>{animals.length?`${Math.round(healthy/animals.length*100)}%`:'N/A'}</strong><small>{healthy} / {animals.length}</small></div><div className="analytics-kpi warning"><span>{t('Health alerts')}</span><strong>{healthAlerts}</strong><small>{t('Based on saved animal health status')}</small></div><div className="analytics-kpi"><span>{t('Sensor connectivity')}</span><strong>N/A</strong><small>{t('No sensor hardware is configured')}</small></div></div>
    <div className="analytics-grid">
      <Card title="Herd composition"><div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={distribution} dataKey="count" nameKey="name" innerRadius={62} outerRadius={94} paddingAngle={3}>{distribution.map((item,index)=><Cell key={item.name} fill={palette[index%palette.length]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div className="chart-legend">{distribution.map((item,index)=><span key={item.name}><i style={{background:palette[index%palette.length]}}/>{item.name}<b>{item.count}</b></span>)}</div></div></Card>
      <Card title="Health status distribution"><div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={health} layout="vertical" margin={{left:10,right:20}}><CartesianGrid stroke="#eee" horizontal={false}/><XAxis type="number" allowDecimals={false}/><YAxis dataKey="name" type="category" width={85}/><Tooltip/><Bar dataKey="count" radius={[0,4,4,0]}>{health.map((item,index)=><Cell key={item.name} fill={palette[[1,2,0][index]]}/>)}</Bar></BarChart></ResponsiveContainer></div></Card>
      <Card title="Farm records"><div className="analytics-records"><div><strong>{animals.filter(animal=>animal.species==='Cow').length}</strong><span>Dairy cattle</span></div><div><strong>{animals.filter(animal=>animal.species==='Buffalo').length}</strong><span>Buffalo</span></div><div><strong>{animals.filter(animal=>animal.species==='Goat'||animal.species==='Sheep').length}</strong><span>Small ruminants</span></div></div></Card>
      <Card title="Data quality"><div className="quality-panel"><div className="quality-meter"><span style={{width:animals.length?`${Math.round(animals.filter(a=>a.name&&a.species&&a.breed).length/animals.length*100)}%`:'0%'}}/></div><b>{animals.length?`${Math.round(animals.filter(a=>a.name&&a.species&&a.breed).length/animals.length*100)}%`:'N/A'} profile completeness</b><p>Based on animals with name, species, and breed recorded.</p></div></Card>
    </div>
  </>
}

function Reports(){
  const {animals}=useAnimals();const {t}=useLanguage();const [kind,setKind]=useState('Farm health report');const [animalId,setAnimalId]=useState('');const [from,setFrom]=useState('');const [to,setTo]=useState('');const [preview,setPreview]=useState(false);
  const selected=animals.find(animal=>animal.id===animalId);
  const records=selected?[selected]:animals;
  function reportText(){return [`AgriVet AI — ${kind}`,`Generated: ${new Date().toLocaleString()}`,`Report period: ${from||'All available'} to ${to||'Present'}`,'',...records.map(animal=>`${animal.id} | ${animal.name} | ${animal.species} | ${animal.breed||'Breed not recorded'} | ${animal.status}`),'','Veterinary disclaimer: This report summarizes recorded information and is not a diagnosis. Consult a qualified veterinarian.'].join('\n')}
  function makePdf(){const pdf=new jsPDF();pdf.setFontSize(18);pdf.text('AgriVet AI',14,18);pdf.setFontSize(13);pdf.text(kind,14,29);pdf.setFontSize(9);const lines=pdf.splitTextToSize(reportText().replace('AgriVet AI — '+kind+'\n',''),180);pdf.text(lines,14,38);pdf.save('agrivet-health-report.pdf');toast.success('PDF report downloaded')}
  function makeCsv(){const rows=[['Animal ID','Name','Species','Breed','Health status'],...records.map(a=>[a.id,a.name,a.species,a.breed||'',a.status])];downloadFile('agrivet-health-report.csv',rows.map(row=>row.map(escapeCsv).join(',')).join('\n'),'text/csv');toast.success('CSV report downloaded')}
  return <><PageHeader title="Health Reports" subtitle="Build downloadable reports from registered livestock records"/>
    <div className="report-builder"><Card title="Report configuration"><div className="report-form"><label>{t('Report type')}<select value={kind} onChange={event=>{setKind(event.target.value);setPreview(false)}}>{['Farm health report','Individual animal report','AI assessment report','Vaccination report','Nutrition report','Fertility report','Sensor report'].map(item=><option key={item}>{t(item)}</option>)}</select></label><label>{t('Animal')}<select value={animalId} onChange={event=>{setAnimalId(event.target.value);setPreview(false)}}><option value="">{t('All animals / farm report')}</option>{animals.map(animal=><option key={animal.id} value={animal.id}>{animal.id} — {animal.name}</option>)}</select></label><label>{t('From')}<input type="date" value={from} onChange={event=>setFrom(event.target.value)}/></label><label>{t('To')}<input type="date" value={to} onChange={event=>setTo(event.target.value)}/></label><button className="btn primary" onClick={()=>setPreview(true)}>{t('Generate report preview')}</button></div></Card>
      <Card title="Report preview"><div className="report-preview"><div className="report-brand"><div className="brand-mark"><PawPrint size={17}/></div><div><b>AgriVet AI</b><small>{t('Livestock health record')}</small></div></div>{preview?<><h2>{t(kind)}</h2><p>{t('Generated')} {new Date().toLocaleString()} · {records.length} {t('animal records')}</p><div className="table-wrap"><table><thead><tr><th>{t('Animal ID')}</th><th>{t('Name')}</th><th>{t('Species')}</th><th>{t('Breed')}</th><th>{t('Health Status')}</th></tr></thead><tbody>{records.map(animal=><tr key={animal.id}><td>{animal.id}</td><td>{animal.name}</td><td>{animal.species}</td><td>{animal.breed||'—'}</td><td>{t(animal.status)}</td></tr>)}</tbody></table></div><p className="report-disclaimer">{t('Veterinary disclaimer')}: {t('Recorded information only; this document is not a diagnosis. Consult a qualified veterinarian.')}</p></>:<div className="empty-state"><FileText size={34}/><p>{t('Choose report options, then generate a preview.')}</p></div>}</div><div className="report-actions"><button className="btn light" onClick={makeCsv} disabled={!preview}>{t('Export CSV')}</button><button className="btn light" onClick={()=>window.print()} disabled={!preview}>{t('Print')}</button><button className="btn primary" onClick={makePdf} disabled={!preview}>{t('Download PDF')}</button></div></Card>
    </div>
  </>
}

function Sensors(){
  const {t}=useLanguage();
  return <><PageHeader title="Sensor Management" subtitle="Connect a supported physical sensor to view its registered readings"/><Card title="Registered hardware"><div className="empty-state"><Cpu size={32}/><p>{t('No sensor hardware is connected to this account.')}</p><small>{t('No sample or simulated sensor readings are shown.')}</small></div></Card></>
}

function downloadFile(filename,content,type){
  const blob=new Blob([content],{type});
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function escapeCsv(value){return `"${String(value??'').replaceAll('"','""')}"`}

function Profile(){
  const {animals,setAnimals,loading:animalsLoading}=useAnimals();
  const {t}=useLanguage();
  const {settings}=useProjectSettings();
  const navigate=useNavigate();
  const [deleting,setDeleting]=useState(false);
  const id=window.location.pathname.split('/').pop();
  const animal=animals.find(a=>a.id===id);
  const [records,setRecords]=useState({health:[],vaccination:[]});
  useEffect(()=>{
    let active=true;
    Promise.all([getModuleRecords('health'),getModuleRecords('vaccination')]).then(([health,vaccination])=>{
      if(active)setRecords({health,vaccination});
    }).catch(error=>{
      console.error(`Could not load records for animal ${id}:`,error);
      if(active)toast.error(t('Could not load animal records'));
    });
    return ()=>{active=false};
  },[id,t]);
  if(!animal)return <><PageHeader title={t('Animal profile')} subtitle={animalsLoading?t('Loading livestock records'):t('Animal not found')}/><Card title={t('Livestock record')}><div className="empty-state"><p>{animalsLoading?t('Loading livestock records'):t('No matching animal was found in your account.')}</p></div></Card></>;
  const weightDisplay=animal.weightKg==null?'—':settings.weightUnit==='Pounds (lb)'?`${(animal.weightKg*2.20462).toFixed(1)} lb`:`${animal.weightKg} kg`;
  const healthRecords=records.health.filter(record=>record.animalId===animal.id);
  const vaccinationRecords=records.vaccination.filter(record=>record.animalId===animal.id);
  const nextVaccination=vaccinationRecords
    .filter(record=>record.fields?.nextDueDate)
    .sort((a,b)=>String(a.fields.nextDueDate).localeCompare(String(b.fields.nextDueDate)))[0];
  async function removeAnimal(){
    if(!window.confirm(`Delete ${animal.name}? This action cannot be undone.`))return;
    setDeleting(true);
    try{
      await deleteAnimalRequest(animal.id);
      setAnimals(previous=>previous.filter(item=>item.id!==animal.id));
      toast.success(`${animal.name} ${t('deleted successfully')}`);
      navigate('/livestock');
    }catch(error){
      console.error(`Could not delete animal ${animal.id}:`,error);
      toast.error(error.response?.data?.message||t('Could not delete animal'));
    }finally{setDeleting(false)}
  }
  async function downloadPassport(){
    try{
      const profileUrl=new URL(`/livestock/${encodeURIComponent(animal.id)}`,window.location.origin).href;
      const dataUrl=await QRCode.toDataURL(profileUrl,{width:512,margin:2,errorCorrectionLevel:'H'});
      const anchor=document.createElement('a');
      anchor.href=dataUrl;
      anchor.download=`${animal.id}-qr-passport.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      toast.success(t('QR health passport downloaded'));
    }catch(error){
      console.error('Could not generate the QR health passport:',error);
      toast.error(t('Could not download the QR health passport'));
    }
  }
  return <><PageHeader title={`${animal.name} — ${animal.id}`} subtitle={`${t(animal.species)} · ${animal.breed||t('Breed not recorded')}`} actions={<><button className="btn primary" onClick={downloadPassport}>{t('QR Passport')}</button><button type="button" className="btn light danger-action" disabled={deleting} onClick={removeAnimal}><Trash2 size={14}/>{deleting?t('Deleting...'):t('Delete')}</button></>}/><div className="stat-row"><StatCard title="Health Status" value={t(animal.status)} detail={`${healthRecords.length} ${t('saved records')}`}/><StatCard title="Age" value={formatAnimalAge(animal)} detail={t('From animal profile')}/><StatCard title="Weight" value={weightDisplay} detail={t('From animal profile')}/><StatCard title="Vaccination" value={nextVaccination?new Date(nextVaccination.fields.nextDueDate).toLocaleDateString():'—'} detail={nextVaccination?.fields.vaccineName||t('No due date recorded')}/></div><div className="module-grid"><Card title="Health History"><div className="table-wrap"><table><thead><tr><th>{t('Date')}</th><th>{t('Temperature')}</th><th>{t('Heart rate (BPM)')}</th><th>{t('Health Status')}</th></tr></thead><tbody>{healthRecords.map(record=><tr key={record._id}><td>{new Date(record.eventDate||record.createdAt).toLocaleDateString()}</td><td>{record.temperature==null?'—':`${record.temperature} °C`}</td><td>{record.heartRate??'—'}</td><td>{record.healthStatus||'—'}</td></tr>)}{!healthRecords.length&&<tr><td colSpan="4">{t('No health records available')}</td></tr>}</tbody></table></div></Card><Card title="Profile Details"><p><b>{t('Species')}:</b> {t(animal.species)}</p><p><b>{t('Breed')}:</b> {animal.breed||'—'}</p><p><b>{t('Farm')}:</b> {animal.farm||settings.farmName||'—'}</p><p><b>{t('Group')}:</b> {animal.group||'—'}</p></Card></div></>
}

const outbreakDistricts={
  Coimbatore:[11.0168,76.9558],
  Madurai:[9.9252,78.1198],
  Chennai:[13.0827,80.2707],
  Tiruppur:[11.1085,77.3411],
  Erode:[11.341,77.7172],
  Salem:[11.6643,78.146]
};

function MapPage(){
  const {animals}=useAnimals();
  const {t}=useLanguage();
  const [reports,setReports]=useState([]);
  const [showReportForm,setShowReportForm]=useState(false);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    let active=true;
    getOutbreakReports().then(rows=>{if(active)setReports(rows)}).catch(error=>{
      console.error('Could not load outbreak reports:',error);
      if(active)toast.error(t('Could not load outbreak reports'));
    });
    return ()=>{active=false};
  },[t]);
  const outbreakIcon=L.divIcon({className:'outbreak-marker',html:'<span>!</span>',iconSize:[26,26],iconAnchor:[13,13]});
  async function submitReport(event){
    event.preventDefault();
    setSaving(true);
    const form=new FormData(event.currentTarget);
    const report={
      district:String(form.get('district')||''),
      observedSigns:String(form.get('observedSigns')||'').trim(),
      animalId:String(form.get('animalId')||''),
      reportDate:String(form.get('reportDate')||'')
    };
    try{
      const saved=await createOutbreakReport(report);
      setReports(previous=>[saved,...previous]);
      setShowReportForm(false);
      toast.success(t('Report submitted for veterinary review'));
    }catch(error){
      console.error('Could not submit outbreak report:',error);
      toast.error(error.response?.data?.message||t('Could not submit report'));
    }finally{setSaving(false)}
  }
  return <>
    <PageHeader title="Disease Outbreak Map" subtitle="User-submitted observations are unverified and are not confirmed outbreak data" actions={<button className="btn primary" onClick={()=>setShowReportForm(true)}>{t('Report Suspected Case')}</button>}/>
    {showReportForm&&<div className="record-modal-backdrop"><section className="record-modal" role="dialog" aria-modal="true" aria-labelledby="outbreak-modal-title">
      <div className="record-modal-head"><h2 id="outbreak-modal-title">{t('Report Suspected Case')}</h2><button type="button" className="icon-button" aria-label={t('Close')} onClick={()=>setShowReportForm(false)}><X size={18}/></button></div>
      <form onSubmit={submitReport}><div className="fields">
        <label>{t('District')}<select name="district" required defaultValue=""><option value="" disabled>{t('Select district')}</option>{Object.keys(outbreakDistricts).map(district=><option key={district}>{district}</option>)}</select></label>
        <label>{t('Report date')}<input name="reportDate" type="date" defaultValue={new Date().toISOString().slice(0,10)} required/></label>
        <label>{t('Animal (optional)')}<select name="animalId" defaultValue=""><option value="">{t('Not linked')}</option>{animals.map(animal=><option key={animal.id} value={animal.id}>{animal.id} — {animal.name}</option>)}</select></label>
        <label className="full">{t('Observed signs')}<textarea name="observedSigns" maxLength="1000" required placeholder={t('Describe only what was observed; do not enter a diagnosis')}/></label>
        <p className="full report-disclaimer">{t('Reports are unverified observations. Contact a veterinarian or local animal-health authority to assess suspected outbreaks.')}</p>
      </div><div className="form-actions"><button type="button" className="btn light" onClick={()=>setShowReportForm(false)}>{t('Cancel')}</button><button type="submit" className="btn primary" disabled={saving}>{saving?t('Submitting...'):t('Submit Unverified Report')}</button></div></form>
    </section></div>}
    <div className="outbreak-layout">
      <Card title="Outbreak reports map"><div className="leaflet-container outbreak-map"><MapContainer center={[10.9,78.5]} zoom={7} scrollWheelZoom><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{reports.map(report=>{const coordinates=outbreakDistricts[report.district];return coordinates?<Marker key={report._id} position={coordinates} icon={outbreakIcon}><Popup><b>{report.district} · {t('Unverified')}</b><br/>{report.observedSigns}<br/>{new Date(report.reportDate).toLocaleDateString()}</Popup></Marker>:null})}</MapContainer></div><p className="privacy-note">{t('Map markers represent reported districts only; they do not indicate confirmed cases or disease prevalence.')}</p></Card>
      <Card title="Recent reports">{reports.length?<div className="outbreak-report-list">{reports.map(report=><article className="report-item" key={report._id}><div><b>{report.district}</b><span className="unverified-badge">{t('Unverified')}</span></div><p>{report.observedSigns}</p><small>{new Date(report.reportDate).toLocaleDateString()}{report.animalId?` · ${report.animalId}`:''}</small></article>)}</div>:<div className="empty-state"><MapPin size={32}/><p>{t('No reports submitted. Map markers appear for reported districts.')}</p></div>}</Card>
    </div>
  </>
}

function Veterinary(){
  const {t}=useLanguage();
  const [query,setQuery]=useState('Coimbatore, Tamil Nadu');
  const [center,setCenter]=useState([11.0168,76.9558]);
  const [address,setAddress]=useState('Coimbatore, Tamil Nadu');
  const [clinics,setClinics]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [locationResolved,setLocationResolved]=useState(false);
  const mapUrl=(lat,lon)=>`https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${center[0]}%2C${center[1]}%3B${lat}%2C${lon}`;
  async function searchNearby(latitude,longitude,place){
    setBusy(true);setError('');setCenter([latitude,longitude]);setAddress(place);setLocationResolved(true);
    try{
      const body=`[out:json][timeout:15];(node["amenity"="veterinary"](around:15000,${latitude},${longitude});way["amenity"="veterinary"](around:15000,${latitude},${longitude});relation["amenity"="veterinary"](around:15000,${latitude},${longitude}););out center tags;`;
      const response=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'text/plain'},body});
      if(!response.ok)throw new Error('The OpenStreetMap clinic directory is temporarily unavailable');
      const data=await response.json();
      const found=(data.elements||[]).map(item=>({
        id:item.id,name:item.tags?.name||item.tags?.['name:en']||'Veterinary clinic (name not listed)',
        lat:item.lat||item.center?.lat,lon:item.lon||item.center?.lon,tags:item.tags||{}
      })).filter(item=>Number.isFinite(item.lat)&&Number.isFinite(item.lon)).map(item=>({...item,distanceKm:distanceKm(latitude,longitude,item.lat,item.lon)})).sort((a,b)=>a.distanceKm-b.distanceKm).slice(0,12);
      setClinics(found);
      if(!found.length)setError('No veterinary clinics were found within 15 km. Try a nearby town or a different address.');
    }catch(err){setClinics([]);setError(`${err.message}. The map still shows the location you selected.`)}
    finally{setBusy(false)}
  }
  async function searchAddress(event){
    event.preventDefault();if(!query.trim())return;
    setBusy(true);setError('');
    try{
      const response=await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query.trim())}`,{headers:{'Accept-Language':'en'}});
      if(!response.ok)throw new Error('Could not search that address right now');
      const result=(await response.json())[0];
      if(!result)throw new Error('Address not found. Try a more specific place or postal code.');
      await searchNearby(Number(result.lat),Number(result.lon),result.display_name);
    }catch(err){setError(err.message);setBusy(false)}
  }
  function useMyLocation(){
    if(!navigator.geolocation){setError('Location access is not available in this browser. Enter an address instead.');return}
    navigator.geolocation.getCurrentPosition(
      position=>searchNearby(position.coords.latitude,position.coords.longitude,'Your current location'),
      error=>setError(error.code===1?'Location permission was denied. Enter an address to continue.':'Could not access your location. Enter an address to continue.'),
      {enableHighAccuracy:true,timeout:12000,maximumAge:60000}
    );
  }
  const locationIcon=L.divIcon({className:'location-marker',html:'<span></span>',iconSize:[20,20],iconAnchor:[10,10]});
  const clinicIcon=L.divIcon({className:'clinic-marker',html:'<span>+</span>',iconSize:[24,24],iconAnchor:[12,12]});
  return <><PageHeader title="Veterinary Finder" subtitle="Search by address or allow location access to find nearby clinics"/>
    <Card title="Your search location"><form className="location-search" onSubmit={searchAddress}><input value={query} onChange={event=>setQuery(event.target.value)} placeholder={t('Enter address or place')} aria-label={t('Enter address or place')}/><button className="btn primary" disabled={busy}>{busy?t('Searching...'):t('Find nearest doctors')}</button><button type="button" className="btn light" onClick={useMyLocation}>{t('Use My Location')}</button></form>{error&&<p className="inline-error">{t(error)}</p>}<p className="privacy-note">{t('Your precise location is used only after you search or grant permission. Clinic listings come from OpenStreetMap and may be incomplete; call to verify before travelling.')}</p></Card>
    <div className="vet-layout"><Card title="Nearby veterinary clinics">{clinics.length?<div className="clinic-list">{clinics.map(clinic=><article className="clinic-result" key={clinic.id}><div className="clinic-pin"><Stethoscope size={16}/></div><div><h3>{clinic.name}</h3><p>{clinic.distanceKm.toFixed(1)} km from {address}</p><small>{clinic.tags['addr:street']||clinic.tags['addr:city']||'Address not listed by OpenStreetMap'}</small><div className="clinic-links"><a href={`tel:${clinic.tags.phone||clinic.tags['contact:phone']||''}`} onClick={event=>{if(!clinic.tags.phone&&!clinic.tags['contact:phone']){event.preventDefault();toast.error('Phone number is not listed')}}}>Call</a><a href={mapUrl(clinic.lat,clinic.lon)} target="_blank" rel="noreferrer">Directions</a></div></div></article>)}</div>:<div className="empty-state"><Stethoscope size={32}/><p>{t('Search an address to find nearby clinics.')}</p>{locationResolved&&<a className="btn light" href={`https://www.google.com/maps/search/veterinary+clinic/@${center[0]},${center[1]},14z`} target="_blank" rel="noreferrer">{t('Search nearby veterinarians in Google Maps')}</a>}</div>}</Card>
      <Card title="Map"><div className="leaflet-container"><MapContainer center={center} zoom={12} scrollWheelZoom><MapUpdater center={center} zoom={12}/><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><Marker position={center} icon={locationIcon}><Popup>{address}</Popup></Marker>{clinics.map(clinic=><Marker key={clinic.id} position={[clinic.lat,clinic.lon]} icon={clinicIcon}><Popup><b>{clinic.name}</b><br/>{clinic.distanceKm.toFixed(1)} km away</Popup></Marker>)}</MapContainer></div></Card>
    </div>
  </>
}

function distanceKm(lat1,lon1,lat2,lon2){
  const radians=value=>value*Math.PI/180;
  const dLat=radians(lat2-lat1),dLon=radians(lon2-lon1);
  const a=Math.sin(dLat/2)**2+Math.cos(radians(lat1))*Math.cos(radians(lat2))*Math.sin(dLon/2)**2;
  return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
function MapUpdater({center,zoom}){const map=useMap();useEffect(()=>{map.setView(center,zoom)},[map,center,zoom]);return null}

function Chat(){
  const {language,t}=useLanguage();const {messages,askChat,busy}=useChat();const [message,setMessage]=useState('');
  async function send(event){event.preventDefault();if(!message.trim()||busy)return;const question=message;setMessage('');await askChat(question)}
  return <><PageHeader title="AgriVet AI Assistant" subtitle={`${language} · ${t('Offline help mode available when AI is not configured')}`}/><Card title="Conversation"><div className="chat-box">{messages.map((m,i)=><div key={i} className={`chat-message ${m.role==='assistant'?'bot':'user'}`}><div>{m.content==='Welcome! Ask me about livestock health, feeding, prevention, records, vaccinations, fertility or sensors.'?t(m.content):m.content}</div>{m.offline&&<small className="offline-label">{t('Offline help response')}</small>}</div>)}{busy&&<div className="chat-message bot typing-indicator">{t('AgriVet is preparing an answer…')}</div>}</div><form className="chat-input" onSubmit={send}><input value={message} onChange={event=>setMessage(event.target.value)} placeholder={t('Ask about livestock health...')} aria-label={t('Ask about livestock health...')}/><button className="btn primary" disabled={busy||!message.trim()}>{t('Send')}</button></form></Card></>
}

function FloatingChat(){
  const [open,setOpen]=useState(false);const [text,setText]=useState('');const {messages,askChat,busy}=useChat();const {t}=useLanguage();
  async function send(event){event.preventDefault();if(!text.trim()||busy)return;const question=text;setText('');await askChat(question)}
  return <div className="floating-chat">{open&&<div className="floating-panel"><div className="floating-head"><b>{t('AI Assistant')}</b><button onClick={()=>setOpen(false)}><X size={16}/></button></div><div className="floating-messages">{messages.slice(-4).map((message,index)=><div key={`${message.role}-${index}`} className={`chat-message ${message.role==='assistant'?'bot':'user'}`}>{message.content}</div>)}{busy&&<small>...</small>}</div><form className="chat-input" onSubmit={send}><input value={text} onChange={event=>setText(event.target.value)} placeholder={t('Ask about livestock health...')}/><button className="btn primary" disabled={busy||!text.trim()}>{t('Send')}</button></form></div>}<button className="chat-fab" aria-label={t('AI Assistant')} onClick={()=>setOpen(v=>!v)}><MessageCircle size={21}/></button></div>
}

let activeGoogleCredentialHandler=null;
function GoogleSignInButton({onCredential}){
  const container=useRef(null);
  const callback=useRef(onCredential);
  callback.current=onCredential;
  const clientId=import.meta.env.VITE_GOOGLE_CLIENT_ID;
  useEffect(()=>{
    if(!clientId||!container.current)return undefined;
    let script=document.querySelector('script[data-google-identity]');
    const render=()=>{
      if(!window.google?.accounts?.id||!container.current)return;
      activeGoogleCredentialHandler=credential=>callback.current(credential);
      const initializedIds=window.__agrivetGoogleInitializedClientIds||(window.__agrivetGoogleInitializedClientIds=new Set());
      if(!initializedIds.has(clientId)){
        window.google.accounts.id.initialize({client_id:clientId,callback:response=>{if(response.credential)activeGoogleCredentialHandler?.(response.credential)}});
        initializedIds.add(clientId);
      }
      window.google.accounts.id.renderButton(container.current,{theme:'outline',size:'large',shape:'rectangular',text:'signin_with',width:Math.min(container.current.clientWidth,320)});
    };
    if(window.google?.accounts?.id)render();
    else{
      if(!script){script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.defer=true;script.dataset.googleIdentity='true';document.head.appendChild(script)}
      script.addEventListener('load',render,{once:true});
    }
    return ()=>{script?.removeEventListener('load',render);activeGoogleCredentialHandler=null};
  },[clientId]);
  return clientId?<div className="google-signin" ref={container}/>:<button type="button" className="google-signin-unavailable" disabled>Google sign-in requires OAuth setup</button>;
}
function AuthDivider(){return <div className="auth-divider"><span>OR</span></div>}
function saveAuthResult(result){localStorage.setItem('agrivet-token',result.token);localStorage.setItem('agrivet-user',JSON.stringify(result.user));window.dispatchEvent(new Event('agrivet-auth-changed'))}
function clearAuth(){localStorage.removeItem('agrivet-token');localStorage.removeItem('agrivet-user');window.dispatchEvent(new Event('agrivet-auth-changed'))}
function authErrorMessage(error,fallback){
  if(error.response?.data?.message)return error.response.data.message;
  if(error.code==='ERR_NETWORK')return 'Sign-in service is unavailable. Check the backend and database connection.';
  return fallback;
}
function Login(){
  const navigate=useNavigate();
  const {language,setLanguage,t}=useLanguage();const [busy,setBusy]=useState(false);
  async function submit(event){event.preventDefault();setBusy(true);const form=new FormData(event.currentTarget);try{const result=await loginRequest(form.get('email'),form.get('password'));saveAuthResult(result);navigate('/')}catch(error){toast.error(error.response?.data?.message||'Unable to sign in')}finally{setBusy(false)}}
  async function googleSignIn(credential){setBusy(true);try{const result=await googleLoginRequest(credential);saveAuthResult(result);if(result.needsSetup)toast('Complete your farm details in Settings');navigate(result.needsSetup?'/settings':'/')}catch(error){toast.error(authErrorMessage(error,'Google sign-in failed'))}finally{setBusy(false)}}
  return <div className="login-page"><form className="login-card" onSubmit={submit}><div className="login-language"><label htmlFor="login-language">{t('Language')}</label><select id="login-language" value={language} onChange={event=>setLanguage(event.target.value)}><option>English</option><option>Tamil</option><option>Hindi</option></select></div><div className="brand login-brand"><div className="brand-mark"><PawPrint size={20}/></div><div><b>AgriVet</b><span>AI</span></div></div><h1>{t('Sign in')}</h1><label>{t('Email')}<input name="email" type="email" autoComplete="email" required/></label><label>{t('Password')}<input name="password" type="password" autoComplete="current-password" required/></label><button className="btn primary" disabled={busy}>{busy?'Signing in...':t('Sign in')}</button><AuthDivider/><GoogleSignInButton onCredential={googleSignIn}/><button type="button" className="text-action" onClick={()=>navigate('/register')}>{t('Create farmer account')}</button></form></div>
}
function Register(){
  const navigate=useNavigate();const {t}=useLanguage();const [busy,setBusy]=useState(false);
  async function submit(event){event.preventDefault();setBusy(true);const form=new FormData(event.currentTarget);try{const result=await createAccount({name:form.get('name'),email:form.get('email'),farm:form.get('farm'),password:form.get('password')});saveAuthResult(result);toast.success('Farmer account created');navigate('/')}catch(error){toast.error(error.response?.data?.message||'Could not create account')}finally{setBusy(false)}}
  async function googleSignUp(credential){setBusy(true);try{const result=await googleLoginRequest(credential);saveAuthResult(result);if(result.needsSetup)toast('Complete your farm details in Settings');navigate(result.needsSetup?'/settings':'/')}catch(error){toast.error(authErrorMessage(error,'Google sign-up failed'))}finally{setBusy(false)}}
  return <div className="login-page"><form className="login-card" onSubmit={submit}><h1>{t('Farmer Registration')}</h1><label>{t('Name')}<input name="name" autoComplete="name" required/></label><label>{t('Email')}<input name="email" type="email" autoComplete="email" required/></label><label>{t('Farm name')}<input name="farm" required/></label><label>{t('Password')}<input name="password" type="password" autoComplete="new-password" minLength="8" required/></label><button className="btn primary" disabled={busy}>{busy?'Creating...':t('Create Account')}</button><AuthDivider/><GoogleSignInButton onCredential={googleSignUp}/><button type="button" className="text-action" onClick={()=>navigate('/login')}>{t('Sign in')}</button></form></div>
}
function Contact(){
  const {t}=useLanguage();
  const [busy,setBusy]=useState(false);
  async function submit(event){
    event.preventDefault();
    const formElement=event.currentTarget;
    const form=new FormData(event.currentTarget);
    setBusy(true);
    try{
      await createContactMessage({subject:form.get('subject'),message:form.get('message')});
      formElement.reset();
      toast.success(t('Message sent to support'));
    }catch(error){
      console.error('Could not send contact message:',error);
      toast.error(error.response?.data?.message||t('Could not send contact message'));
    }finally{setBusy(false)}
  }
  return <><PageHeader title="Contact" subtitle="Send a message to support"/><Card title="Contact Form"><form className="fields" onSubmit={submit}><p className="full">{t('Your signed-in account details will be attached to this message.')}</p><label>{t('Subject')}<input name="subject" required/></label><label className="full">{t('Message')}<textarea name="message" required/></label><button className="btn primary" disabled={busy}>{busy?t('Submitting...'):t('Submit')}</button></form></Card></>
}
function Support(){
  const {t}=useLanguage();
  const [tickets,setTickets]=useState([]);
  const [creating,setCreating]=useState(false);
  useEffect(()=>{
    let active=true;
    getSupportTickets().then(rows=>{if(active)setTickets(rows)}).catch(error=>{
      console.error('Could not load support tickets:',error);
      if(active)toast.error(t('Could not load support tickets'));
    });
    return ()=>{active=false};
  },[t]);
  async function submit(event){
    event.preventDefault();
    setCreating(true);
    const formElement=event.currentTarget;
    const form=new FormData(formElement);
    try{
      const ticket=await createSupportTicket({category:form.get('category'),subject:form.get('subject'),description:form.get('description')});
      setTickets(previous=>[ticket,...previous]);
      formElement.reset();
      toast.success(`${t('Support ticket created')}: ${ticket.ticketId}`);
    }catch(error){
      console.error('Could not create support ticket:',error);
      toast.error(error.response?.data?.message||t('Could not create support ticket'));
    }finally{setCreating(false)}
  }
  return <><PageHeader title="Support Centre" subtitle="Guides and help tickets"/><div className="module-grid"><Card title="Getting Started"><ul><li>{t('Register livestock from My Livestock → Add Livestock.')}</li><li>{t('Use Add Record in health, fertility, nutrition and vaccination to save entries.')}</li><li>{t('Configure farm preferences and units in Settings.')}</li><li>{t('Use Health Reports to preview and export records.')}</li></ul></Card><Card title="Create Support Ticket"><form className="fields" onSubmit={submit}><label>{t('Category')}<select name="category"><option>Technical support</option><option>Livestock records</option><option>Account and settings</option><option>Other</option></select></label><label>{t('Subject')}<input name="subject" maxLength="160" required/></label><label className="full">{t('Description')}<textarea name="description" maxLength="2000" required/></label><button className="btn primary" disabled={creating}>{creating?t('Submitting...'):t('Create Ticket')}</button></form></Card></div><Card title="Your Support Tickets"><div className="table-wrap"><table><thead><tr><th>{t('Ticket')}</th><th>{t('Subject')}</th><th>{t('Category')}</th><th>{t('Status')}</th><th>{t('Created')}</th></tr></thead><tbody>{tickets.length?tickets.map(ticket=><tr key={ticket._id||ticket.ticketId}><td>{ticket.ticketId}</td><td>{ticket.subject}</td><td>{ticket.category}</td><td>{ticket.status}</td><td>{ticket.createdAt?new Date(ticket.createdAt).toLocaleDateString():'—'}</td></tr>):<tr><td colSpan="5">{t('No support tickets yet')}</td></tr>}</tbody></table></div></Card></>
}
function Settings(){
  const {language,setLanguage,t}=useLanguage();
  const {animals}=useAnimals();
  const {settings,setSettings}=useProjectSettings();
  const profilePictureInput=useRef(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    let active=true;
    getProjectSettings().then(profile=>{
      if(!active)return;
      setSettings(previous=>({...previous,...profile,alerts:{...previous.alerts,...profile.alerts}}));
      if(profile.language)setLanguage(profile.language);
    }).catch(error=>{
      console.error('Could not load account settings:',error);
      if(active)toast.error(error.response?.data?.message||t('Could not load settings'));
    }).finally(()=>{if(active)setLoading(false)});
    return ()=>{active=false};
  },[setSettings,setLanguage,t]);
  function update(event){
    const {name,value,type,checked}=event.target;
    if(name.startsWith('alert.')){
      const key=name.slice(6);
      setSettings(previous=>({...previous,alerts:{...previous.alerts,[key]:checked}}));
    }else setSettings(previous=>({...previous,[name]:type==='checkbox'?checked:value}));
  }
  async function chooseProfilePicture(event){
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file)return;
    try{
      const profilePicture=await prepareProfilePicture(file);
      setSettings(previous=>({...previous,profilePicture}));
    }catch(error){
      console.error('Could not prepare profile picture:',error);
      toast.error(t(error.message||'Could not process profile picture.'));
    }
  }
  async function save(event){
    event.preventDefault();
    setSaving(true);
    try{
      const saved=await saveProjectSettings({...settings,language});
      setSettings(previous=>({...previous,...saved,alerts:{...previous.alerts,...saved.alerts}}));
      localStorage.setItem('agrivet-settings',JSON.stringify({...settings,...saved}));
      toast.success(t('Settings saved'));
    }catch(error){
      console.error('Could not save account settings:',error);
      toast.error(error.response?.data?.message||t('Could not save settings'));
    }finally{setSaving(false)}
  }
  function exportLivestock(){
    downloadFile('agrivet-livestock-backup.json',JSON.stringify({exportedAt:new Date().toISOString(),animals},null,2),'application/json');
    toast.success(t('Livestock backup downloaded'));
  }
  return <><PageHeader title="Settings" subtitle="Manage your farm profile, project preferences and reminders"/><form onSubmit={save}><div className="settings-grid">
    <Card title="Profile & Preferences"><div className="fields"><label>{t('Name')}<input name="name" value={settings.name} onChange={update} required/></label><label>{t('Email')}<input name="email" type="email" value={settings.email} readOnly/></label><label>{t('Farm name')}<input name="farmName" value={settings.farmName} onChange={update} required/></label><label>{t('District or region')}<input name="district" value={settings.district} onChange={update}/></label><label>{t('Language')}<select value={language} onChange={event=>setLanguage(event.target.value)}><option>English</option><option>Tamil</option><option>Hindi</option></select></label><div className="profile-picture-field"><span>{t('Profile picture')}</span><div className="profile-picture-row"><div className="profile-picture-preview">{settings.profilePicture?<img src={settings.profilePicture} alt=""/>:getProfileInitials(settings.name)}</div><div className="profile-picture-actions"><input ref={profilePictureInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseProfilePicture} hidden/><button type="button" className="btn light" onClick={()=>profilePictureInput.current?.click()} disabled={loading||saving}>{t('Choose picture')}</button><small>{t('Use a JPG, PNG, or WebP image up to 5 MB. Save settings to apply.')}</small></div></div></div></div></Card>
    <Card title="Project defaults"><div className="fields"><label>{t('Temperature unit')}<select name="temperatureUnit" value={settings.temperatureUnit} onChange={update}><option>Celsius (°C)</option><option>Fahrenheit (°F)</option></select></label><label>{t('Weight unit')}<select name="weightUnit" value={settings.weightUnit} onChange={update}><option>Kilograms (kg)</option><option>Pounds (lb)</option></select></label></div><div className="settings-note"><b>{t('AI and health data')}</b><p>{t('Disease assessments are preliminary triage only. They are not a diagnosis and should be reviewed by a qualified veterinarian.')}</p></div></Card>
    <Card title="Alerts & reminders"><div className="settings-toggles"><label className="setting-toggle"><span><b>{t('Critical health alerts')}</b><small>{t('Show alerts when a livestock record needs urgent review.')}</small></span><input type="checkbox" name="alert.health" checked={settings.alerts.health} onChange={update}/></label><label className="setting-toggle"><span><b>{t('Vaccination reminders')}</b><small>{t('Keep vaccination due dates visible in project reminders.')}</small></span><input type="checkbox" name="alert.vaccination" checked={settings.alerts.vaccination} onChange={update}/></label><label className="setting-toggle"><span><b>{t('Sensor status alerts')}</b><small>{t('Include disconnected or low-battery devices in reminders.')}</small></span><input type="checkbox" name="alert.sensors" checked={settings.alerts.sensors} onChange={update}/></label></div></Card>
    <Card title="Livestock data"><div className="settings-note"><b>{t('Export your records')}</b><p>{t('Download a JSON backup of the livestock records currently available in this app.')}</p><button type="button" className="btn light" onClick={exportLivestock}>{t('Download livestock backup')}</button></div></Card>
    <div className="settings-actions"><button className="btn primary" type="submit" disabled={loading||saving}>{saving?t('Saving...'):t('Save Settings')}</button></div>
  </div></form></>
}
function Notifications(){
  const {settings}=useProjectSettings();
  const {animals}=useAnimals();
  const {t}=useLanguage();
  const notifications=animals.filter(animal=>settings.alerts.health&&animal.risk!=='Healthy');
  return <><PageHeader title="Notifications" subtitle="Health follow-up reminders based on your saved livestock records"/><Card title="Recent Notifications"><div className="notification-list">{notifications.length?notifications.map(animal=><div key={animal.id}><span className={`dot ${animal.risk==='Critical'?'red':'amber'}`}/> <b>{animal.name} ({animal.id})</b> — {t(animal.status)}</div>):<div>{t('No animals need follow-up.')}</div>}</div></Card></>
}

function PrivateRoute(){return localStorage.getItem('agrivet-token')?<Outlet/>:<Navigate to="/login" replace/>}
export default function App(){
  const [language,setLanguageState]=useState(()=>localStorage.getItem('agrivet-language')||'English');
  const [settings,setSettings]=useState(loadProjectSettings);
  const [animals,setAnimals]=useState(demoAnimals);
  const [animalsLoading,setAnimalsLoading]=useState(true);
  const [chatMessages,setChatMessages]=useState([{role:'assistant',content:'Welcome! Ask me about livestock health, feeding, prevention, records, vaccinations, fertility or sensors.'}]);
  const [chatBusy,setChatBusy]=useState(false);
  useEffect(()=>{
    const loadAnimals=()=>{
      if(!localStorage.getItem('agrivet-token')){setAnimals([]);setAnimalsLoading(false);return}
      setAnimalsLoading(true);
      getAnimals().then(rows=>setAnimals(rows.map(apiAnimal))).catch(error=>{setAnimals([]);if(error.response?.status!==401){console.error('Could not load livestock:',error);toast.error('Could not load your livestock records. Check your connection and sign-in.')}}).finally(()=>setAnimalsLoading(false));
    };
    loadAnimals();
    window.addEventListener('agrivet-auth-changed',loadAnimals);
    return ()=>window.removeEventListener('agrivet-auth-changed',loadAnimals);
  },[]);
  async function askChat(question){
    const userMessage={role:'user',content:question};
    const history=[...chatMessages,userMessage];
    setChatMessages(history);setChatBusy(true);
    try{const response=await sendChat(history,language);setChatMessages(previous=>[...previous,{role:'assistant',content:response.text,offline:response.offline}])}
    catch(error){const message=error.response?.data?.message||'The assistant could not reach its service. Please try again.';setChatMessages(previous=>[...previous,{role:'assistant',content:message}]);toast.error(message)}
    finally{setChatBusy(false)}
  }
  const languageValue=useMemo(()=>({language,setLanguage(value){localStorage.setItem('agrivet-language',value);setLanguageState(value)},t(text){return translations[language]?.[text]||text}}),[language]);
  const chatValue=useMemo(()=>({messages:chatMessages,askChat,busy:chatBusy}),[chatMessages,chatBusy,language]);
  return <LanguageContext.Provider value={languageValue}><ProjectSettingsContext.Provider value={{settings,setSettings}}><AnimalsContext.Provider value={{animals,setAnimals,loading:animalsLoading}}><ChatContext.Provider value={chatValue}><BrowserRouter><Toaster position="top-right"/><Routes>
    <Route path="/login" element={<Login/>}/><Route path="/register" element={<Register/>}/>
    <Route element={<PrivateRoute/>}><Route element={<Layout/>}>
      <Route path="/" element={<Dashboard/>}/><Route path="/livestock" element={<Livestock/>}/><Route path="/livestock/add" element={<AddLivestock/>}/><Route path="/livestock/:id" element={<Profile/>}/>
      <Route path="/ai-detection" element={<AIDetection/>}/>
      <Route path="/health-monitoring" element={<GenericModule title="Health Monitoring" subtitle="Clinical readings and trend analysis" type="health"/>}/>
      <Route path="/fertility" element={<GenericModule title="Fertility Management" subtitle="Reproductive records and checkups" type="fertility"/>}/>
      <Route path="/nutrition" element={<GenericModule title="Nutrition Monitoring" subtitle="Feed, water and weight records" type="nutrition"/>}/>
      <Route path="/vaccination" element={<GenericModule title="Vaccination Tracker" subtitle="Veterinarian-provided schedules" type="vaccination"/>}/>
      <Route path="/outbreak-map" element={<MapPage/>}/><Route path="/veterinary" element={<Veterinary/>}/>
      <Route path="/ai-assistant" element={<Chat/>}/><Route path="/analytics" element={<Analytics/>}/>
      <Route path="/reports" element={<Reports/>}/>
      <Route path="/sensors" element={<Sensors/>}/>
      <Route path="/notifications" element={<Notifications/>}/><Route path="/settings" element={<Settings/>}/><Route path="/contact" element={<Contact/>}/><Route path="/support" element={<Support/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Route></Route>
  </Routes></BrowserRouter></ChatContext.Provider></AnimalsContext.Provider></ProjectSettingsContext.Provider></LanguageContext.Provider>
}
