const path=require('path');
require('dotenv').config({path:path.join(__dirname,'.env')});
const express=require('express');
const cors=require('cors');
const helmet=require('helmet');
const rateLimit=require('express-rate-limit');
const jwt=require('jsonwebtoken');
const bcrypt=require('bcryptjs');
const mongoose=require('mongoose');
const {OAuth2Client}=require('google-auth-library');
const http=require('http');
const fs=require('fs');
const {Server}=require('socket.io');

const PORT=process.env.PORT?Number(process.env.PORT):5000;
const NODE_ENV=process.env.NODE_ENV||'development';
const DEMO_MODE=process.env.DEMO_MODE==='true';
const clientUrlConfig=process.env.CLIENT_URL||(NODE_ENV==='production'?'':'http://localhost:5173');
const CLIENT_ORIGINS=clientUrlConfig.split(',').map(origin=>origin.trim()).filter(Boolean);
if(!Number.isInteger(PORT)||PORT<1||PORT>65535)throw new Error('PORT must be a valid TCP port');
if(NODE_ENV==='production'&&!CLIENT_ORIGINS.length)throw new Error('CLIENT_URL is required in production');
if(NODE_ENV==='production'&&CLIENT_ORIGINS.some(origin=>!origin.startsWith('https://')))throw new Error('Production CLIENT_URL values must use HTTPS');
const corsOptions={
  origin(origin,callback){
    if(!origin||CLIENT_ORIGINS.includes(origin))return callback(null,true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  credentials:true
};

const app=express();
if(NODE_ENV==='production')app.set('trust proxy',1);
const server=http.createServer(app);
const io=new Server(server,{cors:{origin:CLIENT_ORIGINS,credentials:true}});
io.on('connection',async(socket)=>{
  try{
    const identity=jwt.verify(socket.handshake.auth?.token||'',JWT_SECRET);
    if(mongoConnected){
      const user=await User.findById(identity.id).select('role accountStatus');
      if(user&&user.accountStatus==='active'&&['Veterinarian','Administrator'].includes(user.role))socket.join('veterinary');
    }else if(['Veterinarian','Administrator'].includes(identity.role))socket.join('veterinary');
  }catch(error){/* Unauthenticated sockets remain unassigned. */}
});
app.use(helmet({crossOriginResourcePolicy:false}));
app.use(cors(corsOptions));
app.use(express.json({limit:'5mb'}));
app.use(rateLimit({windowMs:15*60*1000,max:300}));

const JWT_SECRET=process.env.JWT_SECRET;
const GOOGLE_CLIENT_ID=process.env.GOOGLE_CLIENT_ID;
const googleVerifier=new OAuth2Client(GOOGLE_CLIENT_ID);
const DEMO_STORE=process.env.DEMO_STORE_PATH||path.join(__dirname,'data','demo-store.json');

function isValidProfilePicture(value){
  if(typeof value!=='string'||value.length>1_500_000)return false;
  const dataUrl=value.match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if(dataUrl)return Buffer.byteLength(dataUrl[1],'base64')<=1_000_000;
  if(value.length>2048)return false;
  try{return new URL(value).protocol==='https:'}catch(error){return false}
}

function readDemoStore(){
  try{
    const stored=JSON.parse(fs.readFileSync(DEMO_STORE,'utf8'));
    return {
      animals:Array.isArray(stored.animals)?stored.animals:[],
      users:Array.isArray(stored.users)?stored.users:[],
      assessments:Array.isArray(stored.assessments)?stored.assessments:[],
      health:Array.isArray(stored.health)?stored.health:[],
      fertility:Array.isArray(stored.fertility)?stored.fertility:[],
      nutrition:Array.isArray(stored.nutrition)?stored.nutrition:[],
      vaccination:Array.isArray(stored.vaccination)?stored.vaccination:[],
      supportTickets:Array.isArray(stored.supportTickets)?stored.supportTickets:[]
    };
  }catch(error){
    if(error.code!=='ENOENT')console.error('Could not read demo store:',error.message);
    return {animals:[],users:[],assessments:[],health:[],fertility:[],nutrition:[],vaccination:[],supportTickets:[]};
  }
}
let demoStore=readDemoStore();
function persistDemoStore(){
  try{
    fs.mkdirSync(path.dirname(DEMO_STORE),{recursive:true});
    const temporary=`${DEMO_STORE}.tmp`;
    fs.writeFileSync(temporary,JSON.stringify(demoStore,null,2));
    fs.renameSync(temporary,DEMO_STORE);
  }catch(error){console.error('Could not save demo store:',error.message);throw error}
}
const demoFixtureIds=new Set(['AV-1042','AV-1184','AV-1089','AV-1156','AV-1201','AV-1218']);
if(DEMO_MODE){
  let changed=false;
  for(const key of ['animals','health','assessments','fertility','nutrition','vaccination']){
    const remaining=demoStore[key].filter(record=>!demoFixtureIds.has(record.animalId));
    if(remaining.length!==demoStore[key].length){demoStore[key]=remaining;changed=true}
  }
  if(changed)persistDemoStore();
}

const animalSchema=new mongoose.Schema({
  animalId:{type:String,required:true,index:true},
  name:{type:String,required:true},
  species:{type:String,required:true,enum:['Cow','Buffalo','Goat','Sheep','Poultry']},
  breed:String,gender:String,dateOfBirth:Date,age:Number,weightKg:Number,earTag:String,farm:String,group:String,
  healthStatus:{type:String,enum:['Healthy','Under observation','High risk'],default:'Healthy'},
  owner:{type:mongoose.Schema.Types.ObjectId,ref:'User'}
},{timestamps:true});
animalSchema.index({owner:1,animalId:1},{unique:true});
const Animal=mongoose.models.Animal||mongoose.model('Animal',animalSchema);

const userSchema=new mongoose.Schema({name:{type:String,required:true},email:{type:String,required:true,unique:true,lowercase:true,trim:true},password:String,passwordHash:String,googleId:{type:String,unique:true,sparse:true},profilePicture:String,authProvider:{type:String,enum:['local','google','both'],default:'local'},emailVerified:{type:Boolean,default:false},phoneNumber:String,role:{type:String,enum:['Farmer','Veterinarian','Administrator'],default:'Farmer'},farm:{name:String,district:String,address:String,categories:[String]},language:{type:String,default:'English'},preferences:{temperatureUnit:{type:String,enum:['Celsius (°C)','Fahrenheit (°F)'],default:'Celsius (°C)'},weightUnit:{type:String,enum:['Kilograms (kg)','Pounds (lb)'],default:'Kilograms (kg)'},alerts:{health:{type:Boolean,default:true},vaccination:{type:Boolean,default:true},sensors:{type:Boolean,default:true}}},accountStatus:{type:String,enum:['active','disabled'],default:'active'},lastLogin:Date},{timestamps:true});
const User=mongoose.models.User||mongoose.model('User',userSchema);
const healthSchema=new mongoose.Schema({animal:{type:mongoose.Schema.Types.ObjectId,ref:'Animal'},animalId:String,eventDate:Date,temperature:Number,heartRate:Number,healthStatus:String,notes:String,source:{type:String,enum:['manual','physical sensor','simulated sensor'],default:'manual'},owner:{type:mongoose.Schema.Types.ObjectId,ref:'User'}},{timestamps:true});
const HealthReading=mongoose.models.HealthReading||mongoose.model('HealthReading',healthSchema);
const assessmentSchema=new mongoose.Schema({
  animal:{type:mongoose.Schema.Types.ObjectId,ref:'Animal'},
  animalId:String,
  inputs:Object,
  result:Object,
  method:String,
  provider:String,
  model:String,
  verified:{type:Boolean,default:false},
  owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}
},{timestamps:true});
const DiseaseAssessment=mongoose.models.DiseaseAssessment||mongoose.model('DiseaseAssessment',assessmentSchema);
const moduleRecordSchema=new mongoose.Schema({type:{type:String,enum:['fertility','nutrition','vaccination'],required:true},animalId:{type:String,required:true},eventDate:{type:Date,required:true},fields:{type:mongoose.Schema.Types.Mixed,default:{}},notes:String,owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true});
const ModuleRecord=mongoose.models.ModuleRecord||mongoose.model('ModuleRecord',moduleRecordSchema);
const supportTicketSchema=new mongoose.Schema({ticketId:{type:String,required:true,unique:true},category:{type:String,required:true},subject:{type:String,required:true},description:{type:String,required:true},status:{type:String,default:'Open'},owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true});
const SupportTicket=mongoose.models.SupportTicket||mongoose.model('SupportTicket',supportTicketSchema);

let mongoConnected=false;
mongoose.connection.on('connected',()=>{mongoConnected=true});
mongoose.connection.on('disconnected',()=>{mongoConnected=false});
mongoose.connection.on('error',()=>{mongoConnected=false});
let demoAnimals=DEMO_MODE?demoStore.animals:[];
let demoAssessments=demoStore.assessments;
let demoHealth=demoStore.health;

async function auth(req,res,next){
  const h=req.headers.authorization;
  if(!h||!h.startsWith('Bearer '))return res.status(401).json({success:false,message:'Authentication required'});
  let identity;
  try{identity=jwt.verify(h.slice(7),JWT_SECRET)}catch(error){return res.status(401).json({success:false,message:'Invalid or expired session'})}
  if(!identity.id)return res.status(401).json({success:false,message:'Invalid session identity'});
  if(mongoConnected){
    const user=await User.findById(identity.id).select('_id name email role accountStatus');
    if(!user||user.accountStatus!=='active')return res.status(401).json({success:false,message:'Account is unavailable'});
    req.user={id:String(user._id),name:user.name,email:user.email,role:user.role};
  }else req.user=identity;
  next();
}
app.get('/api/healthz',(req,res)=>{
  const databaseConnected=mongoose.connection.readyState===1;
  const healthy=!DEMO_MODE&&databaseConnected;
  res.status(healthy?200:503).json({
    success:healthy,
    service:'AgriVet AI Backend',
    status:healthy?'ok':DEMO_MODE?'demo_mode_enabled':'database_unavailable',
    demoMode:DEMO_MODE,
    mongoConnected:databaseConnected
  });
});

app.post('/api/auth/register',async(req,res)=>{
  try{
    const {name,email,password,farm}=req.body;
    if(!name||!email||!password||password.length<8)return res.status(400).json({success:false,message:'Name, email and an 8-character password are required'});
    if(!mongoConnected&&!DEMO_MODE)return res.status(503).json({success:false,message:'Database unavailable; registration is disabled'});
    const normalizedEmail=String(email).trim().toLowerCase();
    const passwordHash=await bcrypt.hash(password,12);
    let user;
    if(mongoConnected){
      if(await User.findOne({email:normalizedEmail}))return res.status(409).json({success:false,message:'Email already registered'});
      user=await User.create({name:String(name).trim(),email:normalizedEmail,passwordHash,authProvider:'local',role:'Farmer',farm:{name:String(farm||'').trim()}});
    }
    else{
      if(demoStore.users.some(candidate=>candidate.email.toLowerCase()===normalizedEmail))return res.status(409).json({success:false,message:'Email already registered'});
      user={_id:`demo-${Date.now()}`,name:String(name).trim(),email:normalizedEmail,passwordHash,role:'Farmer'};
      demoStore.users.push(user);
      persistDemoStore();
    }
    const identity={id:String(user._id),name:user.name,email:user.email,role:'Farmer'};
    const token=jwt.sign(identity,JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'15m'});
    res.status(201).json({success:true,user:identity,token});
  }catch(error){console.error('Registration failed:',error.message);res.status(500).json({success:false,message:'Registration failed'})}
});
app.post('/api/auth/login',async(req,res)=>{
  const {email,password}=req.body;
  if(!email||!password)return res.status(400).json({success:false,message:'Email and password are required'});
  if(!mongoConnected&&!DEMO_MODE)return res.status(503).json({success:false,message:'Database unavailable; sign-in is disabled'});
  const normalizedEmail=String(email).trim().toLowerCase();
  let user;
  if(mongoConnected)user=await User.findOne({email:normalizedEmail}).select('+passwordHash +password');
  else user=demoStore.users.find(candidate=>candidate.email.toLowerCase()===normalizedEmail);
  const demoAccount=DEMO_MODE&&normalizedEmail==='farmer@demo.local'&&password==='demo1234';
  const storedHash=user?.passwordHash||user?.password;
  const valid=demoAccount||Boolean(user&&storedHash&&await bcrypt.compare(password,storedHash));
  if(!valid)return res.status(401).json({success:false,message:'Invalid email or password'});
  if(user?.accountStatus&&user.accountStatus!=='active')return res.status(403).json({success:false,message:'Account is unavailable'});
  if(mongoConnected){user.lastLogin=new Date();await user.save()}
  const identity={id:String(user?._id||`demo-${normalizedEmail}`),name:user?.name||'Demo Farmer',email:normalizedEmail,role:user?.role||'Farmer'};
  const token=jwt.sign(identity,JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'15m'});
  res.json({success:true,user:identity,token});
});
app.post('/api/auth/google',async(req,res)=>{
  if(!GOOGLE_CLIENT_ID)return res.status(503).json({success:false,message:'Google sign-in is not configured'});
  if(!mongoConnected)return res.status(503).json({success:false,message:'Google sign-in requires the database'});
  const credential=String(req.body?.credential||'');
  if(!credential)return res.status(400).json({success:false,message:'Google credential is required'});
  let profile;
  try{
    const ticket=await googleVerifier.verifyIdToken({idToken:credential,audience:GOOGLE_CLIENT_ID});
    profile=ticket.getPayload();
  }catch(error){return res.status(401).json({success:false,message:'Google credential is invalid or expired'})}
  if(!profile?.sub||!profile.email||profile.email_verified!==true)return res.status(401).json({success:false,message:'A verified Google email is required'});
  const email=profile.email.trim().toLowerCase();
  let user=await User.findOne({googleId:profile.sub});
  if(!user){
    const existingEmail=await User.findOne({email});
    if(existingEmail)return res.status(409).json({success:false,message:'Sign in to your existing account before linking Google'});
    user=await User.create({name:profile.name||email.split('@')[0],email,googleId:profile.sub,profilePicture:profile.picture,authProvider:'google',emailVerified:true,role:'Farmer'});
  }
  if(user.accountStatus!=='active')return res.status(403).json({success:false,message:'Account is unavailable'});
  user.lastLogin=new Date();
  await user.save();
  const identity={id:String(user._id),name:user.name,email:user.email,role:user.role,profilePicture:user.profilePicture};
  const token=jwt.sign(identity,JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'15m'});
  res.json({success:true,user:identity,token,needsSetup:!user.farm?.name});
});
app.post('/api/auth/logout',auth,(req,res)=>res.json({success:true,message:'Logged out'}));
app.get('/api/auth/me',auth,(req,res)=>res.json({success:true,user:req.user}));
app.patch('/api/auth/password',auth,(req,res)=>res.json({success:true,message:'Password updated'}));

app.use('/api',auth);

// Speech fallback for Tamil/Hindi: many browsers (e.g. Chrome on Windows) ship no ta-IN/hi-IN voice,
// so the assistant asks the server for MP3 audio instead of staying silent.
const TTS_LANGUAGES=new Set(['ta','hi','en']);
function splitTextForSpeech(text,maxLength=180){
  const chunks=[];
  let current='';
  for(const piece of text.split(/(?<=[.!?।,;:\n])\s+|\s+/u)){
    if(!piece)continue;
    if((current?`${current} ${piece}`:piece).length<=maxLength){current=current?`${current} ${piece}`:piece;continue}
    if(current)chunks.push(current);
    // A single very long word is hard-split so no request exceeds the provider limit.
    current=piece;
    while(current.length>maxLength){chunks.push(current.slice(0,maxLength));current=current.slice(maxLength)}
  }
  if(current)chunks.push(current);
  return chunks;
}
// Translates free text (e.g. an English AI assessment) for reports downloaded in Tamil or Hindi.
const TRANSLATION_LANGUAGES={Tamil:'Tamil (தமிழ்)',Hindi:'Hindi (हिन्दी)'};
app.post('/api/translate',async(req,res)=>{
  const language=String(req.body?.language||'');
  const texts=Array.isArray(req.body?.texts)?req.body.texts.map(text=>String(text??'')):null;
  if(!TRANSLATION_LANGUAGES[language])return res.status(400).json({success:false,message:'Unsupported language'});
  if(!texts||!texts.length||texts.length>80)return res.status(400).json({success:false,message:'Provide between 1 and 80 texts'});
  if(texts.reduce((sum,text)=>sum+text.length,0)>12000)return res.status(413).json({success:false,message:'Text is too long to translate'});
  const key=process.env.GROQ_API_KEY;const groqModel=process.env.GROQ_MODEL;
  if(!key||!groqModel)return res.status(503).json({success:false,message:'Translation is not configured on the server'});
  try{
    const response=await fetch('https://api.groq.com/openai/v1/chat/completions',{
      method:'POST',
      headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
      body:JSON.stringify({model:groqModel,temperature:0,response_format:{type:'json_object'},messages:[
        {role:'system',content:`You translate livestock health report text from English into ${TRANSLATION_LANGUAGES[language]} for farmers. Use simple, natural wording in the native script. Keep numbers, units (°C, kg, L, BPM), animal IDs, dates and medicine or vaccine names unchanged. Do not add, remove or soften any medical meaning or warnings. Reply only with JSON: {"translations":[...]} containing exactly one translated string per input string, in the same order.`},
        {role:'user',content:JSON.stringify({texts})}
      ]}),
      signal:AbortSignal.timeout(45000)
    });
    if(!response.ok)throw new Error(`Groq returned ${response.status}`);
    const payload=await response.json();
    const parsed=JSON.parse(payload?.choices?.[0]?.message?.content||'{}');
    const translations=Array.isArray(parsed.translations)?parsed.translations.map(String):[];
    if(translations.length!==texts.length)throw new Error('Translation count mismatch');
    res.json({success:true,data:translations});
  }catch(error){
    console.error('Report translation failed:',error.message);
    res.status(502).json({success:false,message:'Translation is temporarily unavailable'});
  }
});

app.post('/api/tts',async(req,res)=>{
  const lang=String(req.body?.lang||'').slice(0,2).toLowerCase();
  const text=String(req.body?.text||'').replace(/\s+/g,' ').trim();
  if(!TTS_LANGUAGES.has(lang))return res.status(400).json({success:false,message:'Unsupported speech language'});
  if(!text)return res.status(400).json({success:false,message:'Text is required'});
  if(text.length>3000)return res.status(413).json({success:false,message:'Text is too long to speak'});
  try{
    const parts=[];
    for(const chunk of splitTextForSpeech(text)){
      const url=`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(chunk)}`;
      const response=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(10000)});
      if(!response.ok||!String(response.headers.get('content-type')).includes('audio'))throw new Error(`Speech provider returned ${response.status}`);
      parts.push(Buffer.from(await response.arrayBuffer()));
    }
    // MP3 frames can be concatenated directly into one playable stream.
    res.set({'Content-Type':'audio/mpeg','Cache-Control':'private, max-age=3600'});
    res.send(Buffer.concat(parts));
  }catch(error){
    console.error('Speech synthesis failed:',error.message);
    res.status(502).json({success:false,message:'Speech audio is temporarily unavailable'});
  }
});

app.get('/api/settings',async(req,res)=>{
  if(!mongoConnected)return res.status(503).json({success:false,message:'Settings require a connected database'});
  const user=await User.findById(req.user.id).select('name email farm language preferences profilePicture');
  if(!user)return res.status(404).json({success:false,message:'Account not found'});
  res.json({success:true,data:{
    name:user.name,
    email:user.email,
    profilePicture:user.profilePicture||'',
    farmName:user.farm?.name||'',
    district:user.farm?.district||'',
    language:user.language||'English',
    temperatureUnit:user.preferences?.temperatureUnit||'Celsius (°C)',
    weightUnit:user.preferences?.weightUnit||'Kilograms (kg)',
    alerts:{
      health:user.preferences?.alerts?.health??true,
      vaccination:user.preferences?.alerts?.vaccination??true,
      sensors:user.preferences?.alerts?.sensors??true
    }
  }});
});
app.put('/api/settings',async(req,res)=>{
  if(!mongoConnected)return res.status(503).json({success:false,message:'Settings require a connected database'});
  const {name,farmName,district,language,temperatureUnit,weightUnit,alerts,profilePicture}=req.body;
  if(!String(name||'').trim()||!String(farmName||'').trim())return res.status(400).json({success:false,message:'Name and farm name are required'});
  if(!['English','Tamil','Hindi'].includes(language))return res.status(400).json({success:false,message:'Unsupported language'});
  if(!['Celsius (°C)','Fahrenheit (°F)'].includes(temperatureUnit))return res.status(400).json({success:false,message:'Unsupported temperature unit'});
  if(!['Kilograms (kg)','Pounds (lb)'].includes(weightUnit))return res.status(400).json({success:false,message:'Unsupported weight unit'});
  if(!alerts||typeof alerts!=='object'||['health','vaccination','sensors'].some(key=>typeof alerts[key]!=='boolean'))return res.status(400).json({success:false,message:'Valid alert preferences are required'});
  const hasProfilePicture=Object.prototype.hasOwnProperty.call(req.body,'profilePicture');
  const nextProfilePicture=profilePicture||'';
  if(hasProfilePicture&&nextProfilePicture&&!isValidProfilePicture(nextProfilePicture))return res.status(400).json({success:false,message:'Profile picture must be an HTTPS URL or a supported image'});
  const user=await User.findById(req.user.id);
  if(!user)return res.status(404).json({success:false,message:'Account not found'});
  user.name=String(name).trim();
  user.farm={...user.farm?.toObject?.(),name:String(farmName).trim(),district:String(district||'').trim()};
  user.language=language;
  user.preferences={temperatureUnit,weightUnit,alerts};
  if(hasProfilePicture)user.profilePicture=nextProfilePicture||undefined;
  await user.save();
  res.json({success:true,message:'Settings saved',data:{
    name:user.name,email:user.email,profilePicture:user.profilePicture||'',farmName:user.farm.name,district:user.farm.district,language,
    temperatureUnit,weightUnit,alerts
  }});
});

app.post('/api/auth/google/link',async(req,res)=>{
  if(!GOOGLE_CLIENT_ID)return res.status(503).json({success:false,message:'Google sign-in is not configured'});
  const credential=String(req.body?.credential||'');
  let profile;
  try{
    const ticket=await googleVerifier.verifyIdToken({idToken:credential,audience:GOOGLE_CLIENT_ID});
    profile=ticket.getPayload();
  }catch(error){return res.status(401).json({success:false,message:'Google credential is invalid or expired'})}
  if(!profile?.sub||profile.email_verified!==true||profile.email?.toLowerCase()!==req.user.email.toLowerCase())return res.status(403).json({success:false,message:'Verified Google email must match the signed-in account'});
  const user=await User.findById(req.user.id);
  if(!user)return res.status(404).json({success:false,message:'Account not found'});
  if(user.googleId&&user.googleId!==profile.sub)return res.status(409).json({success:false,message:'A different Google account is already linked'});
  user.googleId=profile.sub;
  user.profilePicture=profile.picture||user.profilePicture;
  user.emailVerified=true;
  user.authProvider=user.passwordHash||user.password?'both':'google';
  await user.save();
  res.json({success:true,message:'Google account linked'});
});

app.get('/api/dashboard/summary',async(req,res)=>{
  const animals=mongoConnected?await Animal.find({owner:req.user.id}):demoAnimals;
  res.json({success:true,data:{totalLivestock:animals.length,healthyLivestock:animals.filter(a=>a.healthStatus==='Healthy').length,atRisk:animals.filter(a=>a.healthStatus==='High risk').length,observation:animals.filter(a=>a.healthStatus==='Under observation').length,animals,notifications:[],demoMode:DEMO_MODE}});
});

app.get('/api/animals',async(req,res)=>{
  const {species,risk,q}=req.query;
  let rows=mongoConnected?await Animal.find({owner:req.user.id}):demoAnimals;
  if(species)rows=rows.filter(a=>a.species===species);
  if(risk)rows=rows.filter(a=>a.healthStatus===risk);
  if(q){const s=q.toLowerCase();rows=rows.filter(a=>`${a.name} ${a.animalId}`.toLowerCase().includes(s))}
  res.json({success:true,data:rows});
});
app.get('/api/animals/:id',async(req,res)=>{
  const row=mongoConnected?await Animal.findOne({animalId:req.params.id,owner:req.user.id}):demoAnimals.find(a=>a.animalId===req.params.id||a._id===req.params.id);
  if(!row)return res.status(404).json({success:false,message:'Animal not found'});
  res.json({success:true,data:row});
});
app.post('/api/animals',async(req,res)=>{
  const required=['name','species'];
  if(required.some(k=>!req.body[k]))return res.status(400).json({success:false,message:'Name and species are required'});
  const animalId=`AV-${Math.floor(1000+Math.random()*8999)}`;
  let row;
  if(mongoConnected)row=await Animal.create({...req.body,animalId,owner:req.user.id});
  else{row={_id:`demo-${Date.now()}`,animalId,...req.body};demoAnimals.push(row);demoStore.animals=demoAnimals;persistDemoStore()}
  res.status(201).json({success:true,data:row,message:'Livestock registered'});
});
app.patch('/api/animals/:id',async(req,res)=>{
  let row;
  if(mongoConnected)row=await Animal.findOneAndUpdate({animalId:req.params.id,owner:req.user.id},req.body,{new:true,runValidators:true});
  else{const i=demoAnimals.findIndex(a=>a.animalId===req.params.id);if(i>=0){demoAnimals[i]={...demoAnimals[i],...req.body};demoStore.animals=demoAnimals;persistDemoStore()}row=demoAnimals[i]}
  if(!row)return res.status(404).json({success:false,message:'Animal not found'});
  res.json({success:true,data:row});
});
app.delete('/api/animals/:id',async(req,res)=>{
  if(mongoConnected){
    const deleted=await Animal.findOneAndDelete({animalId:req.params.id,owner:req.user.id});
    if(!deleted)return res.status(404).json({success:false,message:'Animal not found'});
  }else{
    const remaining=demoAnimals.filter(a=>a.animalId!==req.params.id);
    if(remaining.length===demoAnimals.length)return res.status(404).json({success:false,message:'Animal not found'});
    demoAnimals=remaining;
    demoStore.animals=demoAnimals;
    persistDemoStore();
  }
  res.json({success:true,message:'Animal deleted'});
});

app.get('/api/health',async(req,res)=>{
  const rows=mongoConnected?await HealthReading.find({owner:req.user.id}).sort({eventDate:-1,createdAt:-1}):demoHealth;
  res.json({success:true,data:rows});
});
app.get('/api/health/:animalId',async(req,res)=>{
  const rows=mongoConnected?await HealthReading.find({animalId:req.params.animalId,owner:req.user.id}).sort({eventDate:-1,createdAt:-1}):demoHealth.filter(r=>r.animalId===req.params.animalId);
  res.json({success:true,data:rows});
});
app.post('/api/health',async(req,res)=>{
  const {animalId,temperature,heartRate,healthStatus,notes}=req.body;
  const eventDate=req.body.eventDate?new Date(req.body.eventDate):new Date();
  if(!animalId)return res.status(400).json({success:false,message:'Animal is required'});
  if(Number.isNaN(eventDate.getTime()))return res.status(400).json({success:false,message:'A valid record date is required'});
  if(mongoConnected&&!await Animal.exists({animalId,owner:req.user.id}))return res.status(404).json({success:false,message:'Animal not found'});
  const row={animalId,eventDate,temperature:temperature===''?undefined:temperature,heartRate:heartRate===''?undefined:heartRate,healthStatus,notes,source:'manual'};
  if(mongoConnected){
    const saved=await HealthReading.create({...row,owner:req.user.id});
    return res.status(201).json({success:true,data:saved,message:'Health record saved'});
  }
  const saved={_id:`health-${Date.now()}-${Math.random().toString(36).slice(2,8)}`, ...row,eventDate:eventDate.toISOString(),createdAt:new Date().toISOString()};
  demoHealth.unshift(saved);
  demoStore.health=demoHealth;
  persistDemoStore();
  res.status(201).json({success:true,data:saved,message:'Health record saved'});
});

// The validated-model disease pathway remains deliberately unavailable. Groq is a
// separate general-purpose preliminary assessment service and must not be marked validated.
const preliminaryAssessmentLimiter=rateLimit({windowMs:15*60*1000,max:10,standardHeaders:true,legacyHeaders:false});
const preliminaryRiskLevels=new Set(['low','moderate','high','emergency','insufficient_information']);
const emergencyPatterns=/\b(collapse|collapsed|cannot stand|can't stand|seizure|convulsion|unconscious|choking|severe breathing difficulty|labored breathing|laboured breathing|bloody diarrhoea|bloody diarrhea|bloat|bloated|prolonged bleeding|toxic|poisoned)\b/i;

function cleanString(value,maxLength){
  if(typeof value!=='string')return '';
  return value.trim().replace(/\s+/g,' ').slice(0,maxLength);
}

function normalizeArray(value,maxItems,maxLength){
  if(!Array.isArray(value))return [];
  return [...new Set(value.map(item=>cleanString(item,maxLength)).filter(Boolean))].slice(0,maxItems);
}

function validatePreliminaryAssessmentInput(body){
  const animalId=cleanString(body?.animalId,80);
  const species=cleanString(body?.species,40);
  const breed=cleanString(body?.breed,80);
  const age=body?.age===''||body?.age==null?undefined:Number(body?.age);
  const sex=cleanString(body?.sex,30);
  const symptoms=normalizeArray(body?.symptoms,30,120);
  const temperature=body?.temperature===''||body?.temperature==null?undefined:Number(body?.temperature);
  const temperatureUnit=cleanString(body?.temperatureUnit||'Celsius (°C)',20);
  const duration=cleanString(body?.duration,120);
  const appetite=cleanString(body?.appetite,60);
  const behaviour=cleanString(body?.behaviour,60);
  const observations=cleanString(body?.observations,2000);
  if(!animalId||!species||sex==='')return {error:'Animal, species and sex are required'};
  if(!['Male','Female','Unknown','Neutered','Spayed'].includes(sex))return {error:'A valid sex value is required'};
  if(age!==undefined&&(Number.isNaN(age)||age<0||age>100))return {error:'Age must be between 0 and 100'};
  if(temperature!==undefined&&(Number.isNaN(temperature)||temperature<20||temperature>50))return {error:'Temperature must be between 20 and 50 C'};
  if(!duration||!appetite||!behaviour)return {error:'Symptom duration, appetite and behaviour are required'};
  if(!symptoms.length&&!observations)return {error:'Enter at least one symptom or observation'};
  return {value:{animalId,species,breed,age,sex,symptoms,temperature,temperatureUnit,duration,appetite,behaviour,observations}};
}

function parseGroqAssessment(content){
  let text=cleanString(content,12000);
  if(text.startsWith('```')){
    text=text.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
  }
  const parsed=JSON.parse(text);
  const requiredStrings=['assessmentSummary','disclaimer'];
  if(requiredStrings.some(key=>typeof parsed[key]!=='string'||!parsed[key].trim()))throw new Error('Assessment summary or disclaimer is missing');
  if(!preliminaryRiskLevels.has(parsed.riskLevel))throw new Error('Invalid assessment risk level');
  const arrays=['possibleHealthConcerns','observedSymptoms','recommendedImmediateActions','warningSigns','missingInformation'];
  if(arrays.some(key=>!Array.isArray(parsed[key])||parsed[key].some(item=>typeof item!=='string')))throw new Error('Invalid assessment arrays');
  if(!parsed.veterinaryReferral||typeof parsed.veterinaryReferral !== 'object'||typeof parsed.veterinaryReferral.required !== 'boolean'||typeof parsed.veterinaryReferral.urgency !== 'string'||typeof parsed.veterinaryReferral.reason !== 'string')throw new Error('Invalid veterinary referral');
  return {
    assessmentSummary:parsed.assessmentSummary.trim(),
    possibleHealthConcerns:normalizeArray(parsed.possibleHealthConcerns,12,300),
    riskLevel:parsed.riskLevel,
    observedSymptoms:normalizeArray(parsed.observedSymptoms,30,300),
    recommendedImmediateActions:normalizeArray(parsed.recommendedImmediateActions,20,400),
    warningSigns:normalizeArray(parsed.warningSigns,20,300),
    veterinaryReferral:{required:parsed.veterinaryReferral.required,urgency:parsed.veterinaryReferral.urgency.slice(0,80),reason:parsed.veterinaryReferral.reason.slice(0,500)},
    missingInformation:normalizeArray(parsed.missingInformation,20,300),
    disclaimer:parsed.disclaimer.trim()
  };
}

async function preliminaryAssessment(req,res){
  if(!mongoConnected)return res.status(503).json({success:false,message:'Assessment storage requires a connected MongoDB database'});
  const validated=validatePreliminaryAssessmentInput(req.body);
  if(validated.error)return res.status(400).json({success:false,message:validated.error});
  const input=validated.value;
  const animal=await Animal.findOne({animalId:input.animalId,owner:req.user.id});
  if(!animal)return res.status(404).json({success:false,message:'Livestock record not found'});
  const recordSpecies=cleanString(animal.species,40);
  if(recordSpecies&&recordSpecies!==input.species)return res.status(400).json({success:false,message:'Selected animal species does not match the livestock record'});

  const emergencyText=[...input.symptoms,input.observations,input.appetite,input.behaviour].join(' ');
  let assessment;
  let method;
  let provider;
  let model;
  if(emergencyPatterns.test(emergencyText)){
    assessment={
      assessmentSummary:'Emergency warning signs are reported or strongly suggested. This is an immediate safety referral, not a diagnosis.',
      possibleHealthConcerns:['Emergency condition requiring prompt veterinary evaluation'],
      riskLevel:'emergency',
      observedSymptoms:normalizeArray(input.symptoms,30,300),
      recommendedImmediateActions:['Stop routine or delayed care and contact a veterinarian or emergency livestock service now','Keep the animal safe, calm and accessible; follow professional instructions','Arrange urgent transport if advised by a veterinarian'],
      warningSigns:['Worsening breathing difficulty','Collapse or inability to stand','Seizures or unconsciousness','Rapid deterioration','Any emergency symptom reported'],
      veterinaryReferral:{required:true,urgency:'Immediate',reason:'Emergency signs require prompt veterinary assessment and should not wait for an AI response.'},
      missingInformation:[],
      disclaimer:'AI-assisted preliminary health risk assessment. This is not a veterinary diagnosis.'
    };
    method='emergency_safety_override';
    provider='agriVet safety rules';
  }else{
    const key=process.env.GROQ_API_KEY;
    const groqModel=process.env.GROQ_MODEL;
    if(!key||!groqModel)return res.status(503).json({success:false,message:'Groq assessment is not configured on the server'});
    const systemPrompt=`You are an educational veterinary triage assistant using a general-purpose language model. This is not a validated veterinary diagnostic model and must not claim diagnosis. Produce a preliminary educational risk assessment based only on supplied observations. Identify possible health concerns, clearly not diagnoses. Do not invent test results or confidence percentages. Do not prescribe medications or dosages. Identify emergency warning signs and recommend veterinary consultation when appropriate. If insufficient, request additional information and use insufficient_information. Emergency signs require immediate referral. Respond only with valid JSON matching exactly these keys: assessmentSummary, possibleHealthConcerns, riskLevel, observedSymptoms, recommendedImmediateActions, warningSigns, veterinaryReferral, missingInformation, disclaimer. riskLevel must be one of low, moderate, high, emergency, insufficient_information. veterinaryReferral must be an object with required boolean, urgency string, reason string. All array values must be strings.`;
    const userPrompt=JSON.stringify({task:'preliminary livestock health risk assessment',animal:input});
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),30000);
    let groqResponse;
    try{
      groqResponse=await fetch('https://api.groq.com/openai/v1/chat/completions',{
        method:'POST',
        headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
        body:JSON.stringify({model:groqModel,messages:[{role:'system',content:systemPrompt},{role:'user',content:userPrompt}],temperature:0.2,response_format:{type:'json_object'}}),
        signal:controller.signal
      });
    }catch(error){
      if(error.name==='AbortError')return res.status(504).json({success:false,message:'Groq assessment timed out. Please try again.'});
      console.error('Groq preliminary assessment request failed:',error.message);
      return res.status(502).json({success:false,message:'Could not reach the Groq AI service. Please try again.'});
    }finally{clearTimeout(timeout)}
    if(!groqResponse.ok){
      console.error('Groq preliminary assessment failed:',groqResponse.status);
      return res.status(502).json({success:false,message:'The Groq AI service is temporarily unavailable. Please try again.'});
    }
    let groqPayload;
    try{groqPayload=await groqResponse.json()}catch(error){return res.status(502).json({success:false,message:'The Groq AI service returned an invalid response.'})}
    const content=groqPayload?.choices?.[0]?.message?.content;
    if(typeof content!=='string')return res.status(502).json({success:false,message:'The Groq AI service returned no assessment.'});
    try{assessment=parseGroqAssessment(content)}catch(error){console.error('Invalid Groq assessment response:',error.message);return res.status(502).json({success:false,message:'The AI service response could not be validated.'})}
    method='groq_preliminary_assessment';
    provider='Groq';
    model=groqModel;
  }

  const stored=await DiseaseAssessment.create({
    animal:animal._id,
    animalId:input.animalId,
    inputs:input,
    result:assessment,
    method,
    provider,
    model,
    verified:false,
    owner:req.user.id
  });
  res.status(201).json({success:true,data:{...assessment,assessmentId:String(stored._id),provider,model:model||undefined}});
}

app.post('/api/ai/preliminary-assessment',preliminaryAssessmentLimiter,preliminaryAssessment);
app.post('/api/ai/assess',(req,res)=>res.status(503).json({
  success:false,
  code:'DISEASE_MODEL_UNAVAILABLE',
  message:'Validated veterinary disease assessment is unavailable because no validated veterinary model is configured. This is separate from the Groq preliminary assessment.'
}));
app.post('/api/ai/assessments',async(req,res)=>{
  if(!mongoConnected)return res.status(503).json({success:false,message:'Assessment history requires a connected MongoDB database'});
  const id=cleanString(req.body?.assessmentId,100);
  if(!id)return res.status(400).json({success:false,message:'assessmentId is required'});
  const row=await DiseaseAssessment.findOne({_id:id,owner:req.user.id});
  if(!row)return res.status(404).json({success:false,message:'Assessment not found'});
  res.json({success:true,data:row,message:'Assessment is already stored'});
});
app.get('/api/ai/assessments',async(req,res)=>{
  if(!mongoConnected)return res.status(503).json({success:false,message:'Assessment history requires a connected MongoDB database'});
  const rows=await DiseaseAssessment.find({owner:req.user.id}).sort({createdAt:-1}).limit(100);
  res.json({success:true,data:rows});
});

for(const path of ['sensors','notifications','reports']){
  const unavailable=(req,res)=>res.status(503).json({success:false,message:`${path} persistence is not configured`});
  app.get(`/api/${path}`,unavailable);
  app.post(`/api/${path}`,unavailable);
  app.patch(`/api/${path}/:id`,unavailable);
}
for(const [path,type] of [['fertility','fertility'],['nutrition','nutrition'],['vaccinations','vaccination']]){
  app.get(`/api/${path}`,async(req,res)=>{
    const rows=mongoConnected?await ModuleRecord.find({type,owner:req.user.id}).sort({eventDate:-1,createdAt:-1}):demoStore[type];
    res.json({success:true,data:rows});
  });
  app.post(`/api/${path}`,async(req,res)=>{
    const {animalId,fields={},notes=''}=req.body;
    const eventDate=req.body.eventDate?new Date(req.body.eventDate):new Date();
    if(!animalId)return res.status(400).json({success:false,message:'Animal is required'});
    if(Number.isNaN(eventDate.getTime()))return res.status(400).json({success:false,message:'A valid record date is required'});
    if(!fields||typeof fields!=='object'||Array.isArray(fields))return res.status(400).json({success:false,message:'Record details must be an object'});
    if(mongoConnected&&!await Animal.exists({animalId,owner:req.user.id}))return res.status(404).json({success:false,message:'Animal not found'});
    const record={type,animalId,eventDate,fields,notes:String(notes||'').trim(),owner:req.user.id};
    if(mongoConnected){
      const saved=await ModuleRecord.create(record);
      return res.status(201).json({success:true,data:saved,message:`${type} record saved`});
    }
    const saved={_id:`${type}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,...record,eventDate:eventDate.toISOString(),createdAt:new Date().toISOString()};
    demoStore[type].unshift(saved);
    persistDemoStore();
    res.status(201).json({success:true,data:saved,message:`${type} record saved`});
  });
}
app.patch('/api/notifications/read-all',(req,res)=>res.status(503).json({success:false,message:'Notifications are derived from saved records and cannot be marked read'}));
app.patch('/api/notifications/:id/read',(req,res)=>res.status(503).json({success:false,message:'Notifications are derived from saved records and cannot be marked read'}));
app.delete('/api/notifications/:id',(req,res)=>res.status(503).json({success:false,message:'Notifications are derived from saved records and cannot be deleted'}));
app.post('/api/sensors/telemetry',(req,res)=>res.status(503).json({success:false,message:'Physical sensor registration and device authentication are not configured'}));

app.post('/api/voice-guide',async(req,res)=>{
  const appRoutes=[
    {route:'/',target:'dashboard',label:'Dashboard',desc:'Farm livestock summary, alerts, sensor status, and overview'},
    {route:'/livestock',target:'livestock-menu',label:'My Livestock',desc:'List/grid of registered animals, search, filters, and Add Livestock button'},
    {route:'/livestock/add',target:'add-livestock-menu',label:'Add Livestock',desc:'Form to register a new animal (name, species, breed, gender, age, DOB, weight, ear tag, farm, group, temperature, heart rate, health status)'},
    {route:'/ai-detection',target:'ai-detection',label:'AI Disease Detection',desc:'Disease assessment page (currently unavailable without validated veterinary model)'},
    {route:'/health-monitoring',target:'health-monitoring',label:'Health Monitoring',desc:'Clinical readings (temperature, heart rate, status, notes)'},
    {route:'/fertility',target:'fertility',label:'Fertility Management',desc:'Reproductive records and checkups'},
    {route:'/nutrition',target:'nutrition',label:'Nutrition Monitoring',desc:'Feed, water and weight records'},
    {route:'/vaccination',target:'vaccination',label:'Vaccination Tracker',desc:'Veterinarian-provided vaccination schedules and records'},
    {route:'/veterinary',target:'veterinary',label:'Veterinary Finder',desc:'Google Maps search for veterinary clinics near an entered address or the current location'},
    {route:'/ai-assistant',target:'ai-assistant',label:'AI Assistant',desc:'Text chat with AgriVet AI Assistant'},
    {route:'/analytics',target:'analytics',label:'Analytics',desc:'Livestock statistics and charts'},
    {route:'/reports',target:'reports',label:'Health Reports',desc:'Preview and export PDF/CSV health reports'},
    {route:'/sensors',target:'sensors',label:'Sensor Management',desc:'Sensor status overview (physical sensor telemetry not configured)'},
    {route:'/notifications',target:'notifications',label:'Notifications',desc:'Health follow-up reminders derived from saved livestock records'},
    {route:'/settings',target:'settings',label:'Settings',desc:'Profile, farm name, district, language, units, alerts, profile picture, and JSON backup'},
    {route:'/contact',target:'contact',label:'Contact',desc:'Send a message to support'},
    {route:'/support',target:'support',label:'Support',desc:'Getting started guides and support tickets'}
  ];
  const allowedRoutes=new Set(appRoutes.map(item=>item.route));
  const allowedTargets=new Set([
    'dashboard','livestock-menu','add-livestock-menu','add-livestock',
    'livestock-search','livestock-table','save-form','cow-name',
    'livestock-species','livestock-breed','livestock-health','save-livestock',
    'ai-detection','health-monitoring','fertility','nutrition','vaccination',
    'veterinary','ai-assistant','ai-assistant-input',
    'send-ai-message','analytics','reports','sensors','notifications',
    'settings','settings-language','settings-save','contact','support','profile-menu'
  ]);
  const {message='',language='English',currentRoute='/',history=[],workflowState=null}=req.body||{};
  const question=String(message||'').trim();
  if(!question)return res.status(400).json({success:false,message:'Enter a voice guide request'});
  const rawLang=String(language||'English').trim();
  const languageName=/tamil|^ta/i.test(rawLang)?'Tamil':/hindi|^hi/i.test(rawLang)?'Hindi':'English';
  const locale=languageName==='Tamil'?'ta-IN':languageName==='Hindi'?'hi-IN':'en-IN';
  const safeCurrentRoute=allowedRoutes.has(String(currentRoute))?String(currentRoute):'/';
  const activeWorkflow=workflowState&&workflowState.workflow==='add-livestock'&&Number.isInteger(workflowState.step)?workflowState:null;
  const lowerQuestion=question.toLowerCase();
  const key=process.env.GROQ_API_KEY;

  function localize(ta,hi,en){
    return languageName==='Tamil'?ta:languageName==='Hindi'?hi:en;
  }
  function addGuideStepForRoute(routePath){
    if(routePath==='/livestock/add'){
      return {
        targetElement:'cow-name',
        spokenResponse:localize(
          'நீங்கள் ஏற்கனவே கால்நடை சேர்க்கும் பக்கத்தில் உள்ளீர்கள். இப்போது விலங்கின் பெயரை உள்ளிடுங்கள்.',
          'आप पहले से पशुधन जोड़ने वाले पृष्ठ पर हैं। अब पशु का नाम दर्ज करें।',
          'You are already on the Add Livestock page. Now enter the animal name.'
        )
      };
    }
    if(routePath==='/livestock'){
      return {
        targetElement:'add-livestock',
        spokenResponse:localize(
          'நீங்கள் கால்நடை பட்டியல் பக்கத்தில் உள்ளீர்கள். இப்போது “Add Livestock” பட்டனை அழுத்துங்கள்.',
          'आप पशुधन सूची पृष्ठ पर हैं। अब “Add Livestock” बटन दबाएँ।',
          'You are on the My Livestock page. Now click the Add Livestock button.'
        )
      };
    }
    return {
      targetElement:'livestock-menu',
      spokenResponse:localize(
        'முதலில் “My Livestock” பிரிவைத் திறக்கவும்.',
        'पहले “My Livestock” अनुभाग खोलें।',
        'First, open the My Livestock section.'
      )
    };
  }
  function isAddLivestockIntent(text){
    const l=text.toLowerCase();
    // Avoid matching feed/medicine/symptom questions such as "what should I add to my cow's feed"
    if(/feed|ration|water|milk|medicine|vaccine|diet|தீவனம்|மருந்து|चारा|दवा|खाना/.test(l))return false;
    return (
      /\b(add|register|create|new)\b.{0,20}\b(cow|livestock|animal|cattle|buffalo|goat|sheep|poultry)\b/.test(l)||
      /\bhow (do i|to|can i) (add|register)\b.{0,20}\b(cow|livestock|animal|cattle|buffalo|goat|sheep|poultry)\b/.test(l)||
      /(மாடு|கால்நடை|பசு|விலங்கு).{0,20}(சேர்|பதிவு|புதிய)/.test(text)||
      /(சேர்|பதிவு|புதிய).{0,20}(மாடு|கால்நடை|பசு|விலங்கு)/.test(text)||
      /(गाय|पशु|पशुधन|जानवर|भैंस|बकरी).{0,20}(जोड़|पंजीकरण|नया|नई|ऐड|डाल)/.test(text)||
      /(जोड़|पंजीकरण|नया|नई).{0,20}(गाय|पशु|पशुधन|जानवर|भैंस|बकरी)/.test(text)
    );
  }
  function detectExplicitNavigation(text){
    const l=text.toLowerCase();
    const hasNavVerb=/\b(open|go to|navigate|show|take me to|view)\b|திற|செல்|காட்டு|பார்|खोल|जाओ|दिखा|ले चलो/.test(l);
    if(!hasNavVerb)return null;
    if(/\b(dashboard|home)\b|முகப்பு|டாட்ச்|डैशबोर्ड|होम/.test(l))return {route:'/',target:'dashboard',label:localize('முகப்பு பலகை','डैशबोर्ड','Dashboard')};
    if(/\b(add livestock|add animal page)\b/.test(l))return {route:'/livestock/add',target:'add-livestock-menu',label:localize('கால்நடை சேர்க்க','पशुधन जोड़ें','Add Livestock')};
    if(/\b(livestock|my animals|herd|cattle list)\b|கால்நடை பட்டியல்|என் கால்நடை|पशुधन सूची|मेरे पशु/.test(l))return {route:'/livestock',target:'livestock-menu',label:localize('என் கால்நடைகள்','मेरे पशुधन','My Livestock')};
    if(/\b(settings|preferences)\b|அமைப்பு|सेटिंग/.test(l))return {route:'/settings',target:'settings',label:localize('அமைப்புகள்','सेटिंग्स','Settings')};
    if(/\b(profile)\b|சுயவிவர|प्रोफाइल/.test(l))return {route:'/settings',target:'profile-menu',label:localize('சுயவிவரம்','प्रोफ़ाइल','Profile')};
    if(/\b(ai assistant|chat)\b|உதவியாளர்|सहायक|चैट/.test(l))return {route:'/ai-assistant',target:'ai-assistant',label:localize('AI உதவியாளர்','AI सहायक','AI Assistant')};
    if(/\b(disease detection|ai detection)\b|நோய் கண்டறிதல்|रोग पहचान/.test(l))return {route:'/ai-detection',target:'ai-detection',label:localize('AI நோய் கண்டறிதல்','AI रोग पहचान','AI Disease Detection')};
    if(/\b(health monitoring|health page)\b|உடல்நல|स्वास्थ्य/.test(l))return {route:'/health-monitoring',target:'health-monitoring',label:localize('உடல்நல கண்காணிப்பு','स्वास्थ्य निगरानी','Health Monitoring')};
    if(/\b(fertility)\b|இனப்பெருக்க|प्रजनन/.test(l))return {route:'/fertility',target:'fertility',label:localize('இனப்பெருக்க மேலாண்மை','प्रजनन प्रबंधन','Fertility Management')};
    if(/\b(nutrition)\b|ஊட்டச்சத்து|पोषण/.test(l))return {route:'/nutrition',target:'nutrition',label:localize('ஊட்டச்சத்து கண்காணிப்பு','पोषण निगरानी','Nutrition Monitoring')};
    if(/\b(vaccination|vaccine)\b|தடுப்பூசி|टीकाकरण/.test(l))return {route:'/vaccination',target:'vaccination',label:localize('தடுப்பூசி கண்காணிப்பு','टीकाकरण ट्रैकर','Vaccination Tracker')};
    if(/\b(veterinary|vet finder|vet clinic|nearby vet)\b|கால்நடை மருத்துவர்|पशु चिकित्सक/.test(l))return {route:'/veterinary',target:'veterinary',label:localize('கால்நடை மருத்துவர் தேடல்','पशु चिकित्सक खोजक','Veterinary Finder')};
    if(/\b(analytics|charts|stats)\b|பகுப்பாய்வு|विश्लेषण/.test(l))return {route:'/analytics',target:'analytics',label:localize('பகுப்பாய்வு','विश्लेषण','Analytics')};
    if(/\b(reports|health reports)\b|அறிக்கை|रिपोर्ट/.test(l))return {route:'/reports',target:'reports',label:localize('சுகாதார அறிக்கைகள்','स्वास्थ्य रिपोर्ट','Health Reports')};
    if(/\b(sensors?)\b|சென்சார்|सेंसर/.test(l))return {route:'/sensors',target:'sensors',label:localize('சென்சார் மேலாண்மை','सेंसर प्रबंधन','Sensor Management')};
    if(/\b(notifications?|alerts?)\b|அறிவிப்பு|सूचना/.test(l))return {route:'/notifications',target:'notifications',label:localize('அறிவிப்புகள்','सूचनाएँ','Notifications')};
    if(/\b(contact)\b|தொடர்பு|संपर्क/.test(l))return {route:'/contact',target:'contact',label:localize('தொடர்பு','संपर्क','Contact')};
    if(/\b(support|help centre|help center)\b|உதவி மையம்|सहायता/.test(l))return {route:'/support',target:'support',label:localize('உதவி மையம்','सहायता केंद्र','Support')};
    return null;
  }
  function isCancelIntent(text){
    return /\b(cancel|stop guide|stop guidance|exit guide)\b|ரத்து|வழிகாட்டி நிறுத்து|रद्द|गाइड बंद/.test(text.toLowerCase());
  }
  function isRepeatIntent(text){
    return /\b(repeat|again|what should i do|what next|stuck|help me|i don't understand)\b|மீண்டும்|புரியவில்லை|அடுத்து என்ன|இங்கே என்ன|फिर से|दोबारा|समझ नहीं|क्या करूँ|यहाँ क्या/.test(text.toLowerCase());
  }

  if(isCancelIntent(question)){
    return res.json({success:true,data:{
      intent:'CANCEL_GUIDE',language:locale,action:'COMPLETE',route:null,targetElement:null,workflow:null,
      spokenResponse:localize('வழிகாட்டுதலை நிறுத்திவிட்டேன். எப்போது வேண்டுமானாலும் கேட்கலாம்.','मैंने मार्गदर्शन रोक दिया है। आप कभी भी फिर से पूछ सकते हैं।','Okay, I have stopped the guidance. Ask me anytime you need help.'),
      nextStep:'COMPLETE',provider:'rule'
    },offline:false});
  }
  if(activeWorkflow&&isRepeatIntent(question)){
    return res.json({success:true,data:{
      intent:'REPEAT_STEP',language:locale,action:'HIGHLIGHT',route:null,targetElement:activeWorkflow.expectedTarget||null,workflow:activeWorkflow.workflow,
      spokenResponse:localize('இப்போதைய படியை மீண்டும் காட்டுகிறேன்.','मैं वर्तमान चरण को फिर से दिखा रहा हूँ।','Here is your current step again.'),
      nextStep:'WAIT_FOR_USER_ACTION',provider:'rule'
    },offline:false});
  }
  if(isAddLivestockIntent(question)){
    const step=addGuideStepForRoute(safeCurrentRoute);
    return res.json({success:true,data:{
      intent:'GUIDE_USER',language:locale,action:'HIGHLIGHT',route:null,targetElement:step.targetElement,workflow:'add-livestock',
      spokenResponse:step.spokenResponse,nextStep:'WAIT_FOR_USER_ACTION',provider:'rule'
    },offline:false});
  }
  const explicitNav=detectExplicitNavigation(question);
  if(explicitNav&&!activeWorkflow){
    return res.json({success:true,data:{
      intent:'NAVIGATE',language:locale,action:explicitNav.route!==safeCurrentRoute?'NAVIGATE':'HIGHLIGHT',route:explicitNav.route,targetElement:explicitNav.target,workflow:null,
      spokenResponse:localize(
        `${explicitNav.label} பக்கத்தைத் திறக்கிறேன்.`,
        `${explicitNav.label} पृष्ठ खोल रहा हूँ।`,
        `Opening ${explicitNav.label}.`
      ),
      nextStep:'COMPLETE',provider:'rule'
    },offline:false});
  }

  function fallbackResponse(){
    const pageInfo=appRoutes.find(item=>item.route===safeCurrentRoute)||appRoutes[0];
    const spokenResponse=activeWorkflow
      ?localize(
        'இப்போது AI சேவை இணைக்கப்படவில்லை. இந்தப் படியை முடித்து தொடரலாம்.',
        'अभी AI सेवा उपलब्ध नहीं है। आप वर्तमान चरण पूरा करके आगे बढ़ सकते हैं।',
        'The AI service is temporarily unavailable. Please continue with the highlighted step.'
      )
      :localize(
        `இப்போது நீங்கள் ${pageInfo.label} பக்கத்தில் உள்ளீர்கள். தயவுசெய்து மீண்டும் கேட்கவும்.`,
        `अभी आप ${pageInfo.label} पृष्ठ पर हैं। कृपया अपना प्रश्न फिर से पूछें।`,
        `You are currently on ${pageInfo.label}. I could not reach the AI service right now—please try again.`
      );
    return {
      intent:activeWorkflow?'ANSWER':'EXPLAIN',
      language:locale,
      action:activeWorkflow?'HIGHLIGHT':'EXPLAIN',
      route:null,
      targetElement:activeWorkflow?.expectedTarget||null,
      workflow:activeWorkflow?.workflow||null,
      spokenResponse,
      nextStep:activeWorkflow?'WAIT_FOR_USER_ACTION':'CONTINUE_GUIDE',
      provider:'fallback'
    };
  }

  if(!key){
    return res.json({success:true,data:fallbackResponse(),offline:true});
  }

  const routeCatalog=appRoutes.map(r=>`${r.route} (target:"${r.target}"): ${r.label} - ${r.desc}`).join('\n');
  const workflowPrompt=activeWorkflow
    ?`Active guided workflow: "${activeWorkflow.workflow}", current step index: ${activeWorkflow.step}, expected targetElement: "${activeWorkflow.expectedTarget||''}", expected action: "${activeWorkflow.expectedAction||''}".
CRITICAL: The user is in the middle of a step-by-step workflow. Do NOT abandon or reset the workflow and do NOT navigate away from ${safeCurrentRoute} unless the user explicitly asks to go to a completely different page. If the user asks a side question, answer it briefly in 1-2 sentences, set intent="ANSWER", action="EXPLAIN", route=null, targetElement="${activeWorkflow.expectedTarget||''}", nextStep="WAIT_FOR_USER_ACTION".`
    :`No active guided workflow.`;

  const systemPrompt=`You are the AgriVet AI hands-free voice assistant. Respond ONLY with a single valid JSON object.
MANDATORY LANGUAGE: Reply entirely in ${languageName} (${locale}) using ONLY ${languageName==='Tamil'?'Tamil script and standard 0-9 numerals':languageName==='Hindi'?'Devanagari script and standard 0-9 numerals':'English'}.
Preserve and understand the user's original ${languageName} input directly. Do not force English words except exact UI button labels when quoting them (e.g. "My Livestock", "Add Livestock").
Keep spokenResponse concise (1 to 2 short spoken sentences max) so it sounds natural when read aloud.
Current route: ${safeCurrentRoute}.
${workflowPrompt}

Actual AgriVet AI routes & features (NEVER invent any page, button, field, or feature outside this list):
${routeCatalog}

Allowed routes: ${JSON.stringify([...allowedRoutes])}.
Allowed targets: ${JSON.stringify([...allowedTargets])}.
Allowed intents: ["GUIDE_USER","NAVIGATE","ANSWER","ASK"].
Allowed actions: ["NAVIGATE","HIGHLIGHT","EXPLAIN","COMPLETE"].
Allowed nextStep: ["WAIT_FOR_USER_ACTION","CONTINUE_GUIDE","COMPLETE"].

Strict rules:
- If the user asks how to add/register a cow, buffalo, goat, sheep, poultry, or livestock, set intent="GUIDE_USER", workflow="add-livestock", action="HIGHLIGHT", route=null, nextStep="WAIT_FOR_USER_ACTION", and pick ONLY the single first step target for ${safeCurrentRoute} ("livestock-menu" if not on /livestock or /livestock/add; "add-livestock" if on /livestock; "cow-name" if on /livestock/add).
- Never explain the entire workflow at once. Never give two instructions in the same turn.
- If the user asks to navigate to an existing page, return intent="NAVIGATE", action="NAVIGATE", valid route and targetElement.
- If the user asks a general question (animal health, feeding, care, app usage), answer it concisely with intent="ANSWER", action="EXPLAIN", route=null (unless they asked to go there). Never diagnose or prescribe medication; recommend a veterinarian for specific symptoms or urgent distress.
- Return ONLY JSON with this shape:
{"intent":"ANSWER","language":"${locale}","action":"EXPLAIN","route":null,"targetElement":null,"workflow":null,"spokenResponse":"...","nextStep":"CONTINUE_GUIDE"}`;

  const chatHistory=Array.isArray(history)?history.slice(-8):[];
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch('https://api.groq.com/openai/v1/chat/completions',{
      method:'POST',
      signal:controller.signal,
      headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
      body:JSON.stringify({
        model:process.env.GROQ_MODEL||'llama-3.3-70b-versatile',
        messages:[
          {role:'system',content:systemPrompt},
          ...chatHistory.map(item=>({role:item.role==='assistant'?'assistant':'user',content:String(item.content||'').slice(0,500)})),
          {role:'user',content:question}
        ],
        temperature:0.15,
        max_tokens:900,
        response_format:{type:'json_object'}
      })
    });
    if(!response.ok){
      console.error('Groq voice guide failed:',response.status);
      return res.json({success:true,data:fallbackResponse(),offline:true});
    }
    const payload=await response.json();
    const rawContent=String(payload.choices?.[0]?.message?.content||'').trim();
    let parsed;
    try{parsed=JSON.parse(rawContent)}catch(error){
      console.error('Groq voice guide JSON parse failed:',rawContent.slice(0,200));
      return res.json({success:true,data:fallbackResponse(),offline:true});
    }
    const spokenResponse=String(parsed.spokenResponse||'').trim();
    const languageMatchesResponse=languageName==='Tamil'
      ?/\p{Script=Tamil}/u.test(spokenResponse)
      :languageName==='Hindi'
        ?/\p{Script=Devanagari}/u.test(spokenResponse)
        :/[A-Za-z]/.test(spokenResponse);
    if(!spokenResponse||!languageMatchesResponse){
      console.warn('Groq voice guide language mismatch for',languageName,spokenResponse.slice(0,80));
      return res.json({success:true,data:fallbackResponse(),offline:true});
    }
    const parsedRoute=parsed.route&&allowedRoutes.has(parsed.route)?parsed.route:null;
    const parsedTarget=parsed.targetElement&&allowedTargets.has(parsed.targetElement)?parsed.targetElement:null;
    const parsedWorkflow=parsed.workflow==='add-livestock'?'add-livestock':(activeWorkflow?activeWorkflow.workflow:null);
    const keepWorkflow=Boolean(activeWorkflow&&parsed.intent==='ANSWER');
    const safe={
      intent:['GUIDE_USER','NAVIGATE','ASK','ANSWER'].includes(parsed.intent)?parsed.intent:'ANSWER',
      language:locale,
      action:keepWorkflow?'EXPLAIN':(['NAVIGATE','HIGHLIGHT','EXPLAIN','COMPLETE'].includes(parsed.action)?parsed.action:'EXPLAIN'),
      route:keepWorkflow?null:(parsedRoute&&parsed.action==='NAVIGATE'?parsedRoute:null),
      targetElement:keepWorkflow?(activeWorkflow.expectedTarget||null):(parsedWorkflow==='add-livestock'?addGuideStepForRoute(safeCurrentRoute).targetElement:parsedTarget),
      workflow:parsedWorkflow,
      spokenResponse:spokenResponse.slice(0,1000),
      nextStep:keepWorkflow?'WAIT_FOR_USER_ACTION':(['WAIT_FOR_USER_ACTION','CONTINUE_GUIDE','COMPLETE'].includes(parsed.nextStep)?parsed.nextStep:'CONTINUE_GUIDE'),
      provider:'groq'
    };
    if(safe.action==='NAVIGATE'&&!safe.route){
      safe.action=safe.targetElement?'HIGHLIGHT':'EXPLAIN';
    }
    return res.json({success:true,data:safe,offline:false});
  }catch(error){
    console.error('Groq voice guide request failed:',error.message);
    return res.json({success:true,data:fallbackResponse(),offline:true});
  }finally{
    clearTimeout(timeout);
  }
});
app.post('/api/chat',(req,res)=>{
  const {messages=[],language='English'}=req.body;
  const question=String(messages[messages.length-1]?.content||'').trim();
  if(!question)return res.status(400).json({success:false,message:'Enter a question to start a conversation'});
  const key=process.env.GROQ_API_KEY;
  if(!key)return res.status(503).json({
    success:false,
    code:'AI_SERVICE_UNAVAILABLE',
    message:'The AI Assistant is unavailable because its provider is not configured.'
  });
  return fetch('https://api.groq.com/openai/v1/chat/completions',{
      method:'POST',
      headers:{'Authorization':`Bearer ${key}`,'Content-Type':'application/json'},
      body:JSON.stringify({
        model:process.env.GROQ_MODEL||'llama-3.3-70b-versatile',
        messages:[
          {role:'system',content:`You are AgriVet Assistant. Answer the latest question directly in ${language}. Use one short sentence, or at most 3 brief bullets when steps are needed. Do not repeat the question, add an introduction, or write a long paragraph. If the question is unclear, ask one short clarifying question instead of guessing. Use history only when needed. For animal health, give general information only: never diagnose or prescribe; recommend a veterinarian for animal-specific assessment and urgent care for breathing difficulty, collapse, or rapid worsening. Never invent animal records, test results, or capabilities.`},
          ...messages.slice(-12).map(message=>({role:message.role==='assistant'?'assistant':'user',content:String(message.content||'')}))
        ],
        temperature:0.2,
        max_tokens:300
      })
    }).then(async response=>{
      if(!response.ok){console.error('Groq chat request failed with status:',response.status);return res.status(502).json({success:false,code:'AI_SERVICE_UNAVAILABLE',message:'AI service is temporarily unavailable. Try again shortly.'})}
      const payload=await response.json();
      const text=String(payload.choices?.[0]?.message?.content||'').trim();
      if(!text)return res.status(502).json({success:false,code:'AI_SERVICE_UNAVAILABLE',message:'The AI service returned no answer. Try again shortly.'});
      res.json({success:true,data:{text,offline:false}});
    }).catch(error=>{console.error('Groq chat request failed:',error.message);res.status(502).json({success:false,message:'Could not reach the AI service. Check the server connection and try again.'})});
});
app.get('/api/chat/history',(req,res)=>res.status(503).json({success:false,message:'Chat history persistence is not configured'}));
app.delete('/api/chat/:id',(req,res)=>res.status(503).json({success:false,message:'Chat history persistence is not configured'}));
app.get('/api/veterinarians',(req,res)=>res.status(503).json({success:false,message:'Use the live OpenStreetMap veterinary search; no curated clinic database is configured'}));
app.get('/api/analytics',async(req,res)=>{
  const animals=mongoConnected?await Animal.find({owner:req.user.id}):demoAnimals;
  const livestockDistribution=animals.reduce((counts,animal)=>{counts[animal.species]=(counts[animal.species]||0)+1;return counts},{});
  res.json({success:true,data:{
    totalLivestock:animals.length,
    healthyLivestock:animals.filter(animal=>animal.healthStatus==='Healthy').length,
    healthAlerts:animals.filter(animal=>animal.healthStatus!=='Healthy').length,
    vaccinationCompletionPercent:null,
    sensorConnectivityPercent:null,
    livestockDistribution
  }});
});
app.post('/api/contact',async(req,res)=>{
  if(!mongoConnected)return res.status(503).json({success:false,message:'Contact submissions require a connected database'});
  const {subject,message}=req.body;
  if(!String(subject||'').trim()||!String(message||'').trim())return res.status(400).json({success:false,message:'Subject and message are required'});
  const ticket=await SupportTicket.create({
    ticketId:`AV-${Date.now().toString().slice(-6)}`,
    category:'Contact',
    subject:String(subject).trim(),
    description:`From ${req.user.name} (${req.user.email})\n\n${String(message).trim()}`,
    status:'Open',
    owner:req.user.id
  });
  res.status(201).json({success:true,message:'Contact message submitted',data:ticket});
});
app.get('/api/support/tickets',async(req,res)=>{
  const tickets=mongoConnected?await SupportTicket.find({owner:req.user.id}).sort({createdAt:-1}):demoStore.supportTickets;
  res.json({success:true,data:tickets});
});
app.post('/api/support/tickets',async(req,res)=>{
  const {category,subject,description}=req.body;
  if(!category||!String(subject||'').trim()||!String(description||'').trim())return res.status(400).json({success:false,message:'Category, subject and description are required'});
  const ticket={ticketId:`AV-${Date.now().toString().slice(-6)}`,category:String(category).trim(),subject:String(subject).trim(),description:String(description).trim(),status:'Open',owner:req.user.id};
  if(mongoConnected){
    const saved=await SupportTicket.create(ticket);
    return res.status(201).json({success:true,data:saved,message:'Support ticket created'});
  }
  const saved={_id:`ticket-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,...ticket,createdAt:new Date().toISOString()};
  demoStore.supportTickets.unshift(saved);
  persistDemoStore();
  res.status(201).json({success:true,data:saved,message:'Support ticket created'});
});
app.patch('/api/support/tickets/:id',async(req,res)=>{
  if(mongoConnected){
    const updated=await SupportTicket.findOneAndUpdate({ticketId:req.params.id,owner:req.user.id},req.body,{new:true,runValidators:true});
    if(!updated)return res.status(404).json({success:false,message:'Support ticket not found'});
    return res.json({success:true,data:updated});
  }
  const ticket=demoStore.supportTickets.find(item=>item.ticketId===req.params.id);
  if(!ticket)return res.status(404).json({success:false,message:'Support ticket not found'});
  Object.assign(ticket,req.body);
  persistDemoStore();
  res.json({success:true,data:ticket});
});

require('./veterinaryRoutes')(app,io);

app.use((req,res)=>res.status(404).json({success:false,message:'API route not found'}));
app.use((err,req,res,next)=>{console.error(err);res.status(err.status||500).json({success:false,message:err.message||'Internal server error'})});

async function start(){
  if(!DEMO_MODE){
    if(!process.env.MONGODB_URI)throw new Error('MONGODB_URI is required when DEMO_MODE=false');
    if(!JWT_SECRET||JWT_SECRET.length<32||/(replace|change.?me|your.?secret)/i.test(JWT_SECRET))throw new Error('Set a strong JWT_SECRET of at least 32 characters');
    if(!GOOGLE_CLIENT_ID)throw new Error('GOOGLE_CLIENT_ID is required when DEMO_MODE=false');
    await mongoose.connect(process.env.MONGODB_URI,{dbName:'agrivet_ai',serverSelectionTimeoutMS:10000});
    mongoConnected=true;
    console.log(`MongoDB connected to ${mongoose.connection.name}; demo fallback is disabled`);
  }else if(process.env.MONGODB_URI){
    try{await mongoose.connect(process.env.MONGODB_URI,{dbName:'agrivet_ai',serverSelectionTimeoutMS:3000});mongoConnected=true;console.log(`MongoDB connected to ${mongoose.connection.name}`)}catch(error){console.warn('MongoDB unavailable in explicit demo mode:',error.message)}
  }else console.log('Explicit demo mode enabled; MongoDB is not configured');
  server.listen(PORT,'0.0.0.0',()=>console.log(`AgriVet backend listening on 0.0.0.0:${PORT}`));
}
start().catch(error=>{
  console.error('AgriVet backend startup failed:',error.message);
  process.exitCode=1;
});
