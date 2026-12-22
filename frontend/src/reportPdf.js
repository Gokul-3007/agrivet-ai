// Branded, multi-language report export.
//
// jsPDF's built-in fonts only cover Latin text and it cannot shape Indic scripts (Tamil vowel signs,
// Hindi conjuncts), so reports are laid out as HTML, drawn by the browser (which shapes every script
// correctly), captured with html2canvas and placed page by page into an A4 PDF.
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

export const REPORT_LOCALES={English:'en-IN',Tamil:'ta-IN',Hindi:'hi-IN'};

const REPORT_I18N={
  Tamil:{
    'Assessment Report':'மதிப்பீட்டு அறிக்கை',
    'AI Health Risk Assessment':'AI உடல்நல அபாய மதிப்பீடு',
    'AI-assisted preliminary health risk assessment · This is not a veterinary diagnosis.':'AI உதவியுடன் கூடிய முதற்கட்ட உடல்நல அபாய மதிப்பீடு · இது கால்நடை மருத்துவ நோயறிதல் அல்ல.',
    'Animal details':'விலங்கு விவரங்கள்','Animal':'விலங்கு','Animal ID':'விலங்கு எண்','Species':'இனம்',
    'Assessment date':'மதிப்பீட்டு தேதி','Risk level':'அபாய நிலை','Veterinary referral':'கால்நடை மருத்துவர் பரிந்துரை',
    'Required':'தேவை','Not currently indicated':'தற்போது தேவையில்லை',
    'Assessment summary':'மதிப்பீட்டு சுருக்கம்','Possible health concerns':'சாத்தியமான உடல்நல பிரச்சினைகள்',
    'Recommended immediate actions':'உடனடியாக செய்ய வேண்டியவை','Warning signs to watch':'கவனிக்க வேண்டிய எச்சரிக்கை அறிகுறிகள்',
    'Veterinary referral required':'கால்நடை மருத்துவரை அணுக வேண்டும்','Disclaimer':'பொறுப்புத் துறப்பு',
    'Generated':'உருவாக்கப்பட்டது','Page {page} of {pages}':'பக்கம் {page} / {pages}',
    'None provided':'எதுவும் வழங்கப்படவில்லை','No summary provided.':'சுருக்கம் வழங்கப்படவில்லை.',
    'AgriVet AI · AI-assisted information only — not a veterinary diagnosis':'AgriVet AI · AI உதவியுடன் கூடிய தகவல் மட்டுமே — கால்நடை மருத்துவ நோயறிதல் அல்ல',
    'Not recorded':'பதிவு செய்யப்படவில்லை','(continued)':'(தொடர்ச்சி)',
    'Low':'குறைவு','Moderate':'மிதமான','High':'அதிகம்','Emergency':'அவசரம்','Insufficient information':'போதிய தகவல் இல்லை','Unknown':'தெரியவில்லை',
    'This report is for information only and is not a veterinary diagnosis. Consult a qualified veterinarian.':'இந்த அறிக்கை தகவலுக்காக மட்டுமே; இது கால்நடை மருத்துவ நோயறிதல் அல்ல. தகுதியான கால்நடை மருத்துவரை அணுகவும்.',
    'Farm health report':'பண்ணை உடல்நல அறிக்கை','Individual animal report':'தனிப்பட்ட விலங்கு அறிக்கை',
    'AI assessment report':'AI மதிப்பீட்டு அறிக்கை','Vaccination report':'தடுப்பூசி அறிக்கை','Nutrition report':'ஊட்டச்சத்து அறிக்கை',
    'Fertility report':'இனப்பெருக்க அறிக்கை','Sensor report':'சென்சார் அறிக்கை',
    'Summary of recorded livestock information':'பதிவு செய்யப்பட்ட கால்நடை தகவல்களின் சுருக்கம்',
    'Report details':'அறிக்கை விவரங்கள்','Report type':'அறிக்கை வகை','Report period':'அறிக்கை காலம்',
    'Animals included':'சேர்க்கப்பட்ட விலங்குகள்','All available':'கிடைக்கும் அனைத்தும்','Present':'இன்று',
    '{from} to {to}':'{from} முதல் {to} வரை','Livestock records':'கால்நடை பதிவுகள்','Name':'பெயர்','Breed':'இன வகை',
    'Health status':'உடல்நிலை','Veterinary disclaimer':'கால்நடை மருத்துவ பொறுப்புத் துறப்பு',
    'This report summarizes recorded information and is not a diagnosis. Consult a qualified veterinarian.':'இந்த அறிக்கை பதிவு செய்யப்பட்ட தகவல்களின் சுருக்கம் மட்டுமே; இது நோயறிதல் அல்ல. தகுதியான கால்நடை மருத்துவரை அணுகவும்.',
    'No animals match this report.':'இந்த அறிக்கைக்கு பொருந்தும் விலங்குகள் இல்லை.',
    'Cow':'பசு','Buffalo':'எருமை','Goat':'ஆடு','Sheep':'செம்மறி ஆடு','Poultry':'கோழி',
    'Healthy':'ஆரோக்கியம்','Under observation':'கண்காணிப்பில்','High risk':'அதிக அபாயம்','Observation':'கண்காணிப்பு',
    'Metric':'அளவீடு','Value':'மதிப்பு','Total livestock':'மொத்த கால்நடைகள்','Healthy animals':'ஆரோக்கியமான விலங்குகள்',
    'Health alerts':'உடல்நல எச்சரிக்கைகள்','Sensor connectivity':'சென்சார் இணைப்பு','Not configured':'அமைக்கப்படவில்லை',
    'Preparing report...':'அறிக்கை தயாராகிறது...','Assessment report downloaded':'மதிப்பீட்டு அறிக்கை பதிவிறக்கப்பட்டது',
    'PDF report downloaded':'PDF அறிக்கை பதிவிறக்கப்பட்டது','CSV report downloaded':'CSV அறிக்கை பதிவிறக்கப்பட்டது',
    'Analytics CSV downloaded':'பகுப்பாய்வு CSV பதிவிறக்கப்பட்டது','Could not create the report':'அறிக்கையை உருவாக்க முடியவில்லை',
    'AI text could not be translated, so it is shown in English.':'AI உரையை மொழிபெயர்க்க முடியவில்லை; அது ஆங்கிலத்தில் காட்டப்பட்டுள்ளது.'
  },
  Hindi:{
    'Assessment Report':'मूल्यांकन रिपोर्ट',
    'AI Health Risk Assessment':'AI स्वास्थ्य जोखिम मूल्यांकन',
    'AI-assisted preliminary health risk assessment · This is not a veterinary diagnosis.':'AI-सहायित प्रारंभिक स्वास्थ्य जोखिम मूल्यांकन · यह पशु चिकित्सा निदान नहीं है।',
    'Animal details':'पशु विवरण','Animal':'पशु','Animal ID':'पशु आईडी','Species':'प्रजाति',
    'Assessment date':'मूल्यांकन तिथि','Risk level':'जोखिम स्तर','Veterinary referral':'पशु चिकित्सक रेफ़रल',
    'Required':'आवश्यक','Not currently indicated':'अभी आवश्यक नहीं',
    'Assessment summary':'मूल्यांकन सारांश','Possible health concerns':'संभावित स्वास्थ्य समस्याएँ',
    'Recommended immediate actions':'तुरंत किए जाने वाले कार्य','Warning signs to watch':'ध्यान देने योग्य चेतावनी संकेत',
    'Veterinary referral required':'पशु चिकित्सक को दिखाना आवश्यक है','Disclaimer':'अस्वीकरण',
    'Generated':'तैयार किया गया','Page {page} of {pages}':'पृष्ठ {page} / {pages}',
    'None provided':'कुछ नहीं दिया गया','No summary provided.':'कोई सारांश नहीं दिया गया।',
    'AgriVet AI · AI-assisted information only — not a veterinary diagnosis':'AgriVet AI · केवल AI-सहायित जानकारी — पशु चिकित्सा निदान नहीं',
    'Not recorded':'दर्ज नहीं','(continued)':'(जारी)',
    'Low':'कम','Moderate':'मध्यम','High':'उच्च','Emergency':'आपातकाल','Insufficient information':'अपर्याप्त जानकारी','Unknown':'अज्ञात',
    'This report is for information only and is not a veterinary diagnosis. Consult a qualified veterinarian.':'यह रिपोर्ट केवल जानकारी के लिए है और पशु चिकित्सा निदान नहीं है। योग्य पशु चिकित्सक से परामर्श करें।',
    'Farm health report':'फार्म स्वास्थ्य रिपोर्ट','Individual animal report':'व्यक्तिगत पशु रिपोर्ट',
    'AI assessment report':'AI मूल्यांकन रिपोर्ट','Vaccination report':'टीकाकरण रिपोर्ट','Nutrition report':'पोषण रिपोर्ट',
    'Fertility report':'प्रजनन रिपोर्ट','Sensor report':'सेंसर रिपोर्ट',
    'Summary of recorded livestock information':'दर्ज पशुधन जानकारी का सारांश',
    'Report details':'रिपोर्ट विवरण','Report type':'रिपोर्ट प्रकार','Report period':'रिपोर्ट अवधि',
    'Animals included':'शामिल पशु','All available':'सभी उपलब्ध','Present':'वर्तमान',
    '{from} to {to}':'{from} से {to} तक','Livestock records':'पशुधन रिकॉर्ड','Name':'नाम','Breed':'नस्ल',
    'Health status':'स्वास्थ्य स्थिति','Veterinary disclaimer':'पशु चिकित्सा अस्वीकरण',
    'This report summarizes recorded information and is not a diagnosis. Consult a qualified veterinarian.':'यह रिपोर्ट दर्ज जानकारी का सारांश है और निदान नहीं है। योग्य पशु चिकित्सक से परामर्श करें।',
    'No animals match this report.':'इस रिपोर्ट से मेल खाने वाले कोई पशु नहीं हैं।',
    'Cow':'गाय','Buffalo':'भैंस','Goat':'बकरी','Sheep':'भेड़','Poultry':'मुर्गी पालन',
    'Healthy':'स्वस्थ','Under observation':'निगरानी में','High risk':'उच्च जोखिम','Observation':'निगरानी',
    'Metric':'मापदंड','Value':'मान','Total livestock':'कुल पशुधन','Healthy animals':'स्वस्थ पशु',
    'Health alerts':'स्वास्थ्य चेतावनियाँ','Sensor connectivity':'सेंसर कनेक्टिविटी','Not configured':'कॉन्फ़िगर नहीं',
    'Preparing report...':'रिपोर्ट तैयार हो रही है...','Assessment report downloaded':'मूल्यांकन रिपोर्ट डाउनलोड हुई',
    'PDF report downloaded':'PDF रिपोर्ट डाउनलोड हुई','CSV report downloaded':'CSV रिपोर्ट डाउनलोड हुई',
    'Analytics CSV downloaded':'एनालिटिक्स CSV डाउनलोड हुई','Could not create the report':'रिपोर्ट नहीं बन सकी',
    'AI text could not be translated, so it is shown in English.':'AI पाठ का अनुवाद नहीं हो सका, इसलिए वह अंग्रेज़ी में दिखाया गया है।'
  }
};

// Report wording for the selected language; falls back to the app's own dictionary, then English.
export function reportTranslator(language,appTranslations={}){
  return (text,values)=>{
    let out=REPORT_I18N[language]?.[text]??appTranslations[language]?.[text]??text;
    if(values)for(const [key,value] of Object.entries(values))out=out.replaceAll(`{${key}}`,String(value));
    return out;
  };
}

// Same palette as the dashboard badges.
export function riskTone(risk){
  const value=String(risk||'').toLowerCase();
  if(['low','healthy','normal','none'].includes(value))return 'healthy';
  if(['moderate','medium','observation','under observation','insufficient_information'].includes(value))return 'moderate';
  return 'critical';
}
export function riskLabel(risk){
  const value=String(risk||'').toLowerCase();
  return {low:'Low',moderate:'Moderate',high:'High',emergency:'Emergency',insufficient_information:'Insufficient information'}[value]||risk||'Unknown';
}

export function escapeHtml(value){
  return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}

const PAGE_WIDTH=794;   // A4 at 96 dpi
const PAGE_HEIGHT=1123;
const STYLES=`
.rpt-root{position:fixed;left:-20000px;top:0;width:${PAGE_WIDTH}px;z-index:-1;pointer-events:none}
.rpt-page{width:${PAGE_WIDTH}px;height:${PAGE_HEIGHT}px;background:#fff;position:relative;overflow:hidden;display:flex;flex-direction:column;
  font-family:Inter,"Segoe UI","Nirmala UI","Noto Sans Tamil","Noto Sans Devanagari","Latha","Mangal",Arial,sans-serif;color:#222;margin-bottom:20px}
.rpt-head{height:90px;flex:none;background:#64151b;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;padding:0 53px;color:#fff}
.rpt-stripe{position:absolute;left:250px;top:0;width:150px;height:100%;background:#7a1a21;transform:skewX(-34deg)}
.rpt-brand,.rpt-head-right{position:relative;z-index:1}
.rpt-brand{display:flex;align-items:center;gap:12px}
.rpt-mark{width:42px;height:42px;border-radius:6px;background:#fff;color:#851d25;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px}
.rpt-brand b{font-size:22px}.rpt-brand .rpt-ai{font-size:21px;color:#efcfd1;margin-left:-6px}
.rpt-head-right{text-align:right}.rpt-head-right b{display:block;font-size:15px}.rpt-head-right span{display:block;font-size:11px;color:#efcfd1;margin-top:5px}
.rpt-body{flex:none;height:${PAGE_HEIGHT-90-46}px;padding:24px 53px 8px;box-sizing:border-box;overflow:hidden}
.rpt-foot{height:46px;flex:none;margin:0 53px;border-top:1px solid #e2e4e7;display:flex;align-items:center;justify-content:space-between;font-size:10px;color:#6b7280}
.rpt-title{margin:0 0 4px;font-size:23px;font-weight:700}.rpt-subtitle{margin:0 0 18px;font-size:11.5px;color:#6b7280}
.rpt-card{border:1px solid #e2e4e7;border-radius:5px;margin-bottom:14px;background:#fff;overflow:hidden}
.rpt-card-head{height:34px;border-bottom:1px solid #eee;display:flex;align-items:center;padding:0 14px;font-size:13px;font-weight:700;position:relative}
.rpt-card-head:before{content:"";position:absolute;left:0;top:10px;width:3px;height:14px;background:#851d25}
.rpt-card-body{padding:12px 14px;font-size:12.5px;line-height:1.65;color:#444}
.rpt-grid{display:flex;padding:12px 14px}.rpt-grid>div{flex:1;min-width:0;padding-right:10px}
.rpt-label{font-size:10px;color:#6b7280;text-transform:uppercase;letter-spacing:.3px;margin-bottom:5px}
.rpt-value{font-size:13px;font-weight:700;color:#222;overflow-wrap:anywhere}
.rpt-strip{display:flex;border:1px solid #e2e4e7;border-radius:5px;margin-bottom:14px;overflow:hidden}
.rpt-strip>div{flex:1;padding:11px 16px}.rpt-strip-accent{flex:none!important;width:5px;padding:0!important}
.rpt-badge{display:inline-block;line-height:22px;height:22px;border-radius:11px;padding:0 11px;font-size:11px;font-weight:700;text-transform:uppercase;white-space:nowrap}
.rpt-healthy{background:#edf7ee;color:#2d7a32}.rpt-accent-healthy{background:#4caf50}
.rpt-moderate{background:#fff6df;color:#9a6500}.rpt-accent-moderate{background:#f59e0b}
.rpt-critical{background:#fdebec;color:#b4232c}.rpt-accent-critical{background:#dc2626}
.rpt-list{list-style:none;margin:0;padding:8px 14px 10px}
.rpt-list li{position:relative;padding:4px 0 4px 16px;font-size:12.5px;line-height:1.55;color:#444}
.rpt-list li:before{content:"";position:absolute;left:2px;top:11px;width:6px;height:6px;border-radius:50%;background:#851d25}
.rpt-callout{border-radius:5px;padding:12px 16px;margin-bottom:14px;font-size:12px;line-height:1.6}
.rpt-callout b{display:block;font-size:12.5px;margin-bottom:3px}
.rpt-callout-danger{background:#fdebec;border:1px solid #f0bec2;color:#b4232c}
.rpt-callout-ok{background:#edf7ee;border:1px solid #bee0c1;color:#2d7a32}
.rpt-callout-note{background:#fff6df;border:1px solid #ecd99e;color:#7a5200}
.rpt-table{width:100%;border-collapse:collapse;font-size:12px}
.rpt-table th{text-align:left;background:#fafafa;color:#777;font-weight:600;height:32px;padding:0 12px;border-bottom:1px solid #eee}
.rpt-table td{height:38px;padding:0 12px;border-bottom:1px solid #eee;color:#222}
.rpt-table td:first-child{color:#851d25;font-weight:700}
`;

// ---- Small HTML builders used by callers ----
export const html={
  title:(title,subtitle)=>`<h1 class="rpt-title">${escapeHtml(title)}</h1>${subtitle?`<p class="rpt-subtitle">${escapeHtml(subtitle)}</p>`:''}`,
  badge:(text,tone)=>`<span class="rpt-badge rpt-${tone}">${escapeHtml(text)}</span>`,
  infoCard:(title,fields)=>`<div class="rpt-card"><div class="rpt-card-head">${escapeHtml(title)}</div><div class="rpt-grid">${fields.map(field=>`<div><div class="rpt-label">${escapeHtml(field.label)}</div><div class="rpt-value">${escapeHtml(field.value||'—')}</div></div>`).join('')}</div></div>`,
  paragraphCard:(title,text)=>`<div class="rpt-card"><div class="rpt-card-head">${escapeHtml(title)}</div><div class="rpt-card-body">${escapeHtml(text)}</div></div>`,
  callout:(title,text,kind)=>`<div class="rpt-callout rpt-callout-${kind}"><b>${escapeHtml(title)}</b>${escapeHtml(text)}</div>`,
  strip:(accentTone,cells)=>`<div class="rpt-strip"><div class="rpt-strip-accent rpt-accent-${accentTone}"></div>${cells.map(cell=>`<div><div class="rpt-label">${escapeHtml(cell.label)}</div>${cell.html}</div>`).join('')}</div>`
};

// A card whose items can be split across pages (bullet lists, table rows).
export function listBlock(title,items,continuedLabel=''){
  return {split:true,title,continuedLabel,wrap:body=>`<div class="rpt-card"><div class="rpt-card-head">${escapeHtml(body.title)}</div><ul class="rpt-list" data-items></ul></div>`,
    items:items.map(item=>`<li>${escapeHtml(item)}</li>`),itemTag:'ul'};
}
export function tableBlock(title,columns,rows,continuedLabel=''){
  const head=`<tr>${columns.map(column=>`<th style="width:${column.width||'auto'}">${escapeHtml(column.label)}</th>`).join('')}</tr>`;
  return {split:true,title,continuedLabel,wrap:body=>`<div class="rpt-card"><div class="rpt-card-head">${escapeHtml(body.title)}</div><table class="rpt-table"><thead>${head}</thead><tbody data-items></tbody></table></div>`,
    items:rows.map(cells=>`<tr>${cells.map(cell=>`<td>${cell}</td>`).join('')}</tr>`),itemTag:'tbody'};
}

function element(markup,tag='div'){
  const holder=document.createElement(tag);
  holder.innerHTML=markup.trim();
  return holder.firstElementChild;
}

/**
 * Lays out blocks on A4 pages and downloads the PDF.
 * blocks: HTML strings, or split blocks from listBlock()/tableBlock().
 */
export async function downloadReportPdf({filename,headerTitle,headerSubtitle,footerText,pageLabel,blocks}){
  const root=document.createElement('div');
  root.className='rpt-root';
  root.setAttribute('aria-hidden','true');
  root.innerHTML=`<style>${STYLES}</style>`;
  document.body.appendChild(root);
  try{
    const pages=[];
    const newPage=()=>{
      const page=element(`<div class="rpt-page">
        <div class="rpt-head"><div class="rpt-stripe"></div>
          <div class="rpt-brand"><span class="rpt-mark">AV</span><b>AgriVet</b><span class="rpt-ai">AI</span></div>
          <div class="rpt-head-right"><b>${escapeHtml(headerTitle)}</b><span>${escapeHtml(headerSubtitle)}</span></div></div>
        <div class="rpt-body"></div>
        <div class="rpt-foot"><span>${escapeHtml(footerText)}</span><span class="rpt-pageno"></span></div></div>`);
      root.appendChild(page);pages.push(page);
      return page.querySelector('.rpt-body');
    };
    const overflows=body=>body.scrollHeight>body.clientHeight+1;
    let body=newPage();
    for(const block of blocks){
      if(!block)continue;
      if(typeof block==='string'){
        const node=element(block);
        body.appendChild(node);
        if(overflows(body)&&body.children.length>1){node.remove();body=newPage();body.appendChild(node)}
        continue;
      }
      // Split block: add items one by one, continuing on a new page (with a "continued" header) when full.
      let card=element(block.wrap({title:block.title}));body.appendChild(card);
      let container=card.querySelector('[data-items]');
      if(overflows(body)&&body.children.length>1){card.remove();body=newPage();body.appendChild(card)}
      block.items.forEach(itemMarkup=>{
        const item=element(itemMarkup,block.itemTag==='tbody'?'tbody':'ul');
        container.appendChild(item);
        if(overflows(body)&&container.children.length>1){
          item.remove();
          body=newPage();
          card=element(block.wrap({title:`${block.title} ${block.continuedLabel||''}`.trim()}));body.appendChild(card);
          container=card.querySelector('[data-items]');
          container.appendChild(item);
        }
      });
    }
    pages.forEach((page,index)=>{page.querySelector('.rpt-pageno').textContent=pageLabel(index+1,pages.length)});
    if(document.fonts?.ready)await document.fonts.ready;
    const pdf=new jsPDF({unit:'mm',format:'a4',compress:true});
    for(const [index,page] of pages.entries()){
      const canvas=await html2canvas(page,{scale:2,backgroundColor:'#ffffff',logging:false,useCORS:true,windowWidth:PAGE_WIDTH});
      if(index>0)pdf.addPage();
      pdf.addImage(canvas.toDataURL('image/jpeg',0.92),'JPEG',0,0,210,297,undefined,'FAST');
    }
    pdf.save(filename);
  }finally{
    root.remove();
  }
}

// CSV with a UTF-8 byte-order mark so Excel shows Tamil/Hindi text correctly.
export function csvWithBom(rows){
  const escape=value=>`"${String(value??'').replaceAll('"','""')}"`;
  return '\uFEFF'+rows.map(row=>row.map(escape).join(',')).join('\r\n');
}
