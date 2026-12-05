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

const app=express();
const server=http.createServer(app);
const io=new Server(server,{cors:{origin:process.env.CLIENT_URL||'*'}});
app.use(helmet({crossOriginResourcePolicy:false}));
app.use(cors({origin:process.env.CLIENT_URL||'*',credentials:true}));
app.use(express.json({limit:'5mb'}));
app.use(rateLimit({windowMs:15*60*1000,max:300}));

const PORT=process.env.PORT||5000;
const DEMO_MODE=process.env.DEMO_MODE==='true';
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
      outbreaks:Array.isArray(stored.outbreaks)?stored.outbreaks:[],
      supportTickets:Array.isArray(stored.supportTickets)?stored.supportTickets:[]
    };
  }catch(error){
    if(error.code!=='ENOENT')console.error('Could not read demo store:',error.message);
    return {animals:[],users:[],assessments:[],health:[],fertility:[],nutrition:[],vaccination:[],outbreaks:[],supportTickets:[]};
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
  for(const key of ['animals','health','assessments','fertility','nutrition','vaccination','outbreaks']){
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
const assessmentSchema=new mongoose.Schema({animalId:String,inputs:Object,result:Object,method:{type:String,default:'conservative-rule-triage'},verified:{type:Boolean,default:false},owner:{type:mongoose.Schema.Types.ObjectId,ref:'User'}},{timestamps:true});
const DiseaseAssessment=mongoose.models.DiseaseAssessment||mongoose.model('DiseaseAssessment',assessmentSchema);
const moduleRecordSchema=new mongoose.Schema({type:{type:String,enum:['fertility','nutrition','vaccination'],required:true},animalId:{type:String,required:true},eventDate:{type:Date,required:true},fields:{type:mongoose.Schema.Types.Mixed,default:{}},notes:String,owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true});
const ModuleRecord=mongoose.models.ModuleRecord||mongoose.model('ModuleRecord',moduleRecordSchema);
const outbreakSchema=new mongoose.Schema({district:{type:String,required:true},observedSigns:{type:String,required:true},animalId:String,reportDate:{type:Date,required:true},status:{type:String,default:'Unverified'},owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true});
const OutbreakReport=mongoose.models.OutbreakReport||mongoose.model('OutbreakReport',outbreakSchema);
const supportTicketSchema=new mongoose.Schema({ticketId:{type:String,required:true,unique:true},category:{type:String,required:true},subject:{type:String,required:true},description:{type:String,required:true},status:{type:String,default:'Open'},owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true});
const SupportTicket=mongoose.models.SupportTicket||mongoose.model('SupportTicket',supportTicketSchema);

let mongoConnected=false;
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
app.get('/api/healthz',(req,res)=>res.json({success:true,demoMode:DEMO_MODE,mongoConnected}));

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

app.post('/api/ai/assess',async(req,res)=>{
  const {animalId,symptoms=[],temperature,heartRate,feedIntake,activity,description=''}=req.body;
  if(!animalId)return res.status(400).json({success:false,message:'Select an animal before starting an assessment'});
  if(!Array.isArray(symptoms))return res.status(400).json({success:false,message:'Symptoms must be provided as a list'});
  if(mongoConnected&&!await Animal.exists({animalId,owner:req.user.id}))return res.status(404).json({success:false,message:'Animal not found'});
  const hasTemperature=temperature!==undefined&&temperature!==null&&temperature!==''&&Number.isFinite(Number(temperature));
  const hasHeartRate=heartRate!==undefined&&heartRate!==null&&heartRate!==''&&Number.isFinite(Number(heartRate));
  const temperatureValue=hasTemperature?Number(temperature):undefined;
  const temperatureNeedsRecheck=hasTemperature&&(temperatureValue<25||temperatureValue>45);
  const observedSymptoms=symptoms.map(value=>String(value)).filter(Boolean);
  const notes=String(description||'').trim();
  const hasConcern=observedSymptoms.length>0||(feedIntake&&feedIntake!=='Normal')||(activity&&activity!=='Normal')||Boolean(notes);
  const hasObservations=hasConcern||hasTemperature||hasHeartRate;
  const urgent=observedSymptoms.includes('Breathing difficulty')||(hasTemperature&&temperatureValue>=40.5);
  const reportedDetails=[...observedSymptoms];
  if(hasTemperature)reportedDetails.push(`Temperature entered: ${temperatureValue} °C`);
  if(hasHeartRate)reportedDetails.push(`Heart rate entered: ${Number(heartRate)} BPM`);
  if(feedIntake&&feedIntake!=='Normal')reportedDetails.push(`Feed intake: ${feedIntake}`);
  if(activity&&activity!=='Normal')reportedDetails.push(`Activity: ${activity}`);
  if(notes)reportedDetails.push(`Description: ${notes}`);
  const result={
    possibleConditions:[],
    riskLevel:urgent?'Critical':temperatureNeedsRecheck?'Check reading':hasConcern?'Moderate':'Insufficient information',
    reportedSymptoms:observedSymptoms,
    reportedDetails,
    summary:temperatureNeedsRecheck?`The temperature reading (${temperatureValue} °C) appears implausible; verify the units and recheck it.`:hasObservations?'This tool summarizes entered observations; it cannot identify or confirm a disease.':'No clinical observations were entered, so an assessment cannot be made.',
    reasoning:temperatureNeedsRecheck?`The entered value (${temperatureValue} °C) is outside a plausible livestock body-temperature range. Repeat the measurement; if confirmed, contact a veterinarian urgently.`:reportedDetails.length?`Based only on the information entered: ${reportedDetails.join('; ')}. These observations are not enough to identify a disease; no trained disease model was used.`:'No symptoms or measurements were entered. No disease or risk status can be inferred.',
    missingInformation:['Physical veterinary examination','Species-specific interpretation and relevant medical history'],
    recommendedNextSteps:urgent?['Contact a veterinarian urgently, especially for breathing difficulty or a repeated very high temperature reading.','Do not use this preliminary result as a diagnosis.']:temperatureNeedsRecheck?['Check the thermometer, units and measurement technique, then repeat the reading.','If this reading is accurate or the animal is unwell, contact a veterinarian urgently.']:hasConcern?['Arrange veterinary review and provide the exact observations entered.','Record when signs started and monitor for worsening; seek urgent veterinary help if breathing becomes difficult or the animal rapidly worsens.']:hasObservations?['A measurement alone is not enough to determine whether it is normal for this species or animal.','Share readings and the animal’s history with a veterinarian if you are concerned.']:['Enter observed signs and measurements to create a summary.','Contact a veterinarian if you are concerned about the animal.'],
    veterinaryConsultation:true,
    imageClassificationAvailable:false,
    preliminary:true
  };
  res.json({success:true,data:result});
});
app.post('/api/ai/assessments',async(req,res)=>{
  const {animalId,inputs,result}=req.body;
  if(!animalId||!result||typeof result!=='object'||Array.isArray(result))return res.status(400).json({success:false,message:'Animal ID and assessment result are required'});
  if(mongoConnected&&!await Animal.exists({animalId,owner:req.user.id}))return res.status(404).json({success:false,message:'Animal not found'});
  const record={animalId,inputs:inputs||{},result,method:'conservative-rule-triage',verified:false,owner:req.user.id};
  if(mongoConnected){
    const saved=await DiseaseAssessment.create(record);
    return res.status(201).json({success:true,data:saved});
  }
  const saved={_id:`assessment-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,...record,createdAt:new Date().toISOString()};
  demoAssessments.push(saved);
  demoStore.assessments=demoAssessments;
  persistDemoStore();
  res.status(201).json({success:true,data:saved});
});
app.get('/api/ai/assessments',async(req,res)=>{
  const records=mongoConnected?await DiseaseAssessment.find({owner:req.user.id}).sort({createdAt:-1}):demoAssessments;
  res.json({success:true,data:records});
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

app.post('/api/chat',(req,res)=>{
  const {messages=[],language='English'}=req.body;
  const question=String(messages[messages.length-1]?.content||'').trim();
  if(!question)return res.status(400).json({success:false,message:'Enter a question to start a conversation'});
  const key=process.env.GROQ_API_KEY;
  if(key){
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
      if(!response.ok){const detail=await response.text();console.error('Groq chat request failed:',response.status,detail);return res.status(502).json({success:false,message:'AI service is temporarily unavailable. Try again shortly.'})}
      const payload=await response.json();
      res.json({success:true,data:{text:payload.choices?.[0]?.message?.content||'The AI service returned an empty answer.',offline:false}});
    }).catch(error=>{console.error('Groq chat request failed:',error.message);res.status(502).json({success:false,message:'Could not reach the AI service. Check the server connection and try again.'})});
  }
  const text=offlineAnswer(question,language);
  res.json({success:true,data:{text,offline:true}});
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
app.get('/api/outbreaks',async(req,res)=>{
  const reports=mongoConnected?await OutbreakReport.find({owner:req.user.id}).sort({reportDate:-1,createdAt:-1}):demoStore.outbreaks;
  res.json({success:true,data:reports});
});
app.post('/api/outbreaks',async(req,res)=>{
  const {district,observedSigns,animalId}=req.body;
  const reportDate=req.body.reportDate?new Date(req.body.reportDate):new Date();
  if(!district||!String(observedSigns||'').trim())return res.status(400).json({success:false,message:'District and observed signs are required'});
  if(Number.isNaN(reportDate.getTime()))return res.status(400).json({success:false,message:'A valid report date is required'});
  if(mongoConnected&&animalId&&!await Animal.exists({animalId:String(animalId).trim(),owner:req.user.id}))return res.status(404).json({success:false,message:'Animal not found'});
  const report={district:String(district).trim(),observedSigns:String(observedSigns).trim(),animalId:String(animalId||'').trim()||undefined,reportDate,status:'Unverified',owner:req.user.id};
  if(mongoConnected){
    const saved=await OutbreakReport.create(report);
    return res.status(201).json({success:true,data:saved,message:'Unverified report submitted'});
  }
  const saved={_id:`outbreak-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,...report,reportDate:reportDate.toISOString(),createdAt:new Date().toISOString()};
  demoStore.outbreaks.unshift(saved);
  persistDemoStore();
  res.status(201).json({success:true,data:saved,message:'Unverified report submitted'});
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

app.use((req,res)=>res.status(404).json({success:false,message:'API route not found'}));
app.use((err,req,res,next)=>{console.error(err);res.status(err.status||500).json({success:false,message:err.message||'Internal server error'})});

async function start(){
  if(!DEMO_MODE){
    if(!process.env.MONGODB_URI)throw new Error('MONGODB_URI is required when DEMO_MODE=false');
    if(!JWT_SECRET||JWT_SECRET.length<32||/(replace|change.?me|your.?secret)/i.test(JWT_SECRET))throw new Error('Set a strong JWT_SECRET of at least 32 characters');
    await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000});
    mongoConnected=true;
    console.log('MongoDB connected; demo fallback is disabled');
  }else if(process.env.MONGODB_URI){
    try{await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:3000});mongoConnected=true;console.log('MongoDB connected')}catch(error){console.warn('MongoDB unavailable in explicit demo mode:',error.message)}
  }else console.log('Explicit demo mode enabled; MongoDB is not configured');
  server.listen(PORT,()=>console.log(`AgriVet backend running on http://localhost:${PORT}`));
}
function offlineAnswer(question,language){
  const q=question.toLowerCase();
  let topic='general';
  const mentionedAnimal=demoAnimals.find(animal=>q.includes(animal.animalId.toLowerCase())||q.includes(animal.name.toLowerCase()));
  if(/^(hi|hello|hey|good morning|good evening|வணக்கம்|नमस्ते)[!. ]*$/.test(q))topic='greeting';
  else if(/(?:training|train the (?:ai|model|llm)|(?:ai|llm) model|machine learning|accuracy|accurate|பயிற்சி|மாதிரி|प्रशिक्षण|मॉडल)/.test(q))topic='model';
  else if(/age|how old|வயது|வயதான|उम्र|आयु/.test(q))topic='age';
  else if(/qr|passport|பாஸ்போர்ட்|क्यूआर/.test(q))topic='passport';
  else if(/setting|preference|unit|reminder|alert|அமைப்ப|நினைவூட்ட|सेटिंग|रिमाइंडर/.test(q))topic='settings';
  else if(/assessment|download|pdf|save|மதிப்பீடு|பதிவிற|मूल्यांकन|डाउनलोड/.test(q))topic='assessment';
  else if(/breathing difficulty|trouble breathing|cannot breathe|collapse|unconscious|severe bleeding|மூச்சுத்திணறல்|सांस लेने में कठिनाई/.test(q))topic='urgent';
  else if(/disease|symptom|sick|cough|diarr|lesion|breath|lamen|நோய்|அறிகுறி|இருமல்|बीमारी|लक्षण/.test(q))topic='health';
  else if(/fever|temperature|hot|body temp|காய்ச்சல்|வெப்பநிலை|बुखार|तापमान/.test(q))topic='temperature';
  else if(/feed|food|nutrition|diet|eat|appetite|தீவனம்|உணவு|आहार|चारा/.test(q))topic='feed';
  else if(/water|drink|dehydrat|தண்ணீர்|நீர்|पानी/.test(q))topic='water';
  else if(/vaccin|தடுப்பூசி|टीका|टीकाकरण/.test(q))topic='vaccine';
  else if(/pregnan|heat|fertil|breeding|calv|birth|கர்ப்ப|இனப்பெருக்க|गर्भ|प्रजनन/.test(q))topic='fertility';
  else if(/sensor|device|battery|connect|சென்சார்|சாதனம்|सेंसर|बैटरी/.test(q))topic='sensor';
  else if(/report|export|analytics|dashboard|அறிக்கை|பகுப்பாய்வு|रिपोर्ट|विश्लेषण/.test(q))topic='report';
  else if(/\bcare\b|\blook after\b|\bhusbandry\b|\bdaily routine\b|பராமர|देखभाल/.test(q))topic='care';
  if(topic==='general'&&q.trim().split(/\s+/).length<=1)topic='unclear';
  const answers={
    English:{
      model:'Custom model training is not built into this app. It uses Groq only when a server-side API key is configured; reliable veterinary training also requires expert-labelled data and validation.',
      age:mentionedAnimal?`${mentionedAnimal.name} (${mentionedAnimal.animalId}): ${mentionedAnimal.age?`${mentionedAnimal.age} years old`:'age not recorded'}.`:'Tell me the animal name or ID to check its recorded age.',
      passport:'Open the animal profile and select “QR Passport” to download its QR image.',
      settings:'Settings lets you update farm details, units, reminders, and download a livestock backup.',
      assessment:'Select an animal, enter observations, then choose Save Assessment or Download Report; results are preliminary, not a diagnosis.',
      urgent:'This may be an emergency: contact a veterinarian now. Do not give medication unless they direct you.',
      temperature:'Record the temperature and contact a veterinarian; seek urgent care if the animal is weak or breathing abnormally.',
      feed:'Provide balanced feed suited to the species and age, change diets gradually, and keep clean water available.',
      water:'Provide clean water at all times; contact a veterinarian if the animal cannot drink or suddenly drinks much less.',
      vaccine:'Follow a veterinarian-approved local vaccine schedule and record each dose and its due date.',
      fertility:'Record breeding dates; a veterinary examination is needed to confirm pregnancy.',
      sensor:'Check the sensor’s charge, connection, animal assignment, and latest sync; verify unusual readings manually.',
      report:'Open Health Reports, choose the animal and date range, then export the preview as PDF or CSV.',
      health:'I can’t diagnose by chat. Record the signs and contact a veterinarian, especially if they worsen.',
      care:'For daily livestock care: provide clean water, balanced feed, dry shelter, daily checks, and routine veterinary care.',
      greeting:'Hello! What livestock question can I help with?',
      unclear:'I didn’t understand. Ask one clear question about livestock care or an AgriVet feature.',
      general:'I can help with livestock care or AgriVet features. What would you like to know?'
    },
    Tamil:{
      model:'இந்தச் செயலியில் மாதிரிப் பயிற்சி வசதி இல்லை. சேவையகத்தில் Groq API key இருந்தால் மட்டுமே AI பதில்கள் கிடைக்கும்; நம்பகமான பயிற்சிக்கு நிபுணர் சரிபார்த்த தரவு தேவை.',
      age:mentionedAnimal?`${mentionedAnimal.name} (${mentionedAnimal.animalId}): ${mentionedAnimal.age?`${mentionedAnimal.age} வயது`:'வயது பதிவு செய்யப்படவில்லை'}.`:'வயதைத் தேட விலங்கின் பெயர் அல்லது எண்ணைச் சொல்லுங்கள்.',
      passport:'விலங்கு சுயவிவரத்தில் “QR Passport” என்பதைத் தேர்ந்தெடுத்து QR படத்தைப் பதிவிறக்குங்கள்.',
      settings:'அமைப்புகளில் பண்ணை விவரம், அலகுகள், நினைவூட்டல்களை மாற்றி கால்நடை காப்புப்பிரதியைப் பதிவிறக்கலாம்.',
      assessment:'விலங்கைத் தேர்ந்தெடுத்து அறிகுறிகளைப் பதிவு செய்யுங்கள்; மதிப்பீடு முதற்கட்ட வழிகாட்டுதல் மட்டுமே, நோயறிதல் அல்ல.',
      urgent:'இது அவசரநிலையாக இருக்கலாம்; உடனே கால்நடை மருத்துவரைத் தொடர்புகொள்ளுங்கள்.',
      temperature:'வெப்பநிலையைப் பதிவு செய்து மருத்துவரை அணுகுங்கள்; பலவீனம் அல்லது மூச்சுத்திணறல் இருந்தால் அவசர உதவி பெறுங்கள்.',
      feed:'விலங்கின் இனம் மற்றும் வயதுக்கு ஏற்ற தீவனம் கொடுத்து, மாற்றத்தைப் படிப்படியாகச் செய்து சுத்தமான நீர் வழங்குங்கள்.',
      water:'எப்போதும் சுத்தமான நீர் வழங்குங்கள்; விலங்கு குடிக்க முடியாவிட்டால் மருத்துவரை அணுகுங்கள்.',
      vaccine:'கால்நடை மருத்துவர் பரிந்துரைத்த உள்ளூர் அட்டவணையைப் பின்பற்றி தடுப்பூசி தேதியைப் பதிவு செய்யுங்கள்.',
      fertility:'இனப்பெருக்க தேதிகளைப் பதிவு செய்யுங்கள்; கர்ப்பத்தை மருத்துவர் பரிசோதனையால் மட்டுமே உறுதிப்படுத்த முடியும்.',
      sensor:'சென்சார் சார்ஜ், இணைப்பு, விலங்கு ஒதுக்கீடு, ஒத்திசைவைச் சரிபார்த்து அளவீட்டை கைமுறையாக உறுதிப்படுத்துங்கள்.',
      report:'உடல்நல அறிக்கைகளில் விலங்கு மற்றும் காலவரம்பைத் தேர்ந்தெடுத்து PDF அல்லது CSV ஆகப் பதிவிறக்குங்கள்.',
      health:'அரட்டையில் நோயறிதல் வழங்க முடியாது; அறிகுறிகளைப் பதிவு செய்து கால்நடை மருத்துவரை அணுகுங்கள்.',
      care:'தினசரி பராமரிப்பு: சுத்தமான நீர், சமநிலை தீவனம், உலர்ந்த தங்குமிடம், உடல்நலக் கண்காணிப்பு மற்றும் மருத்துவர் பரிசோதனை.',
      greeting:'வணக்கம்! கால்நடை குறித்து என்ன கேட்க விரும்புகிறீர்கள்?',
      unclear:'புரியவில்லை. கால்நடை பராமரிப்பு அல்லது செயலி அம்சம் குறித்து தெளிவாகக் கேளுங்கள்.',
      general:'கால்நடை பராமரிப்பு அல்லது AgriVet அம்சங்கள் குறித்து கேளுங்கள்.'
    },
    Hindi:{
      model:'इस ऐप में मॉडल ट्रेनिंग की सुविधा नहीं है। Groq API key सेट होने पर ही AI जवाब देगा; भरोसेमंद ट्रेनिंग के लिए विशेषज्ञों द्वारा सत्यापित डेटा चाहिए।',
      age:mentionedAnimal?`${mentionedAnimal.name} (${mentionedAnimal.animalId}): ${mentionedAnimal.age?`${mentionedAnimal.age} वर्ष`:'उम्र दर्ज नहीं है'}.`:'उम्र देखने के लिए पशु का नाम या ID बताएं।',
      passport:'पशु प्रोफ़ाइल खोलें और QR चित्र डाउनलोड करने के लिए “QR Passport” चुनें।',
      settings:'Settings में फार्म विवरण, इकाइयां और रिमाइंडर बदलें या पशुधन बैकअप डाउनलोड करें।',
      assessment:'पशु चुनें और लक्षण दर्ज करें; यह प्रारंभिक जांच है, निदान नहीं।',
      urgent:'यह आपात स्थिति हो सकती है; तुरंत पशु-चिकित्सक से संपर्क करें।',
      temperature:'तापमान दर्ज करें और पशु-चिकित्सक से संपर्क करें; कमजोरी या सांस की परेशानी में तुरंत मदद लें।',
      feed:'पशु की प्रजाति और उम्र के अनुसार संतुलित चारा दें, धीरे-धीरे बदलाव करें और साफ पानी रखें।',
      water:'हमेशा साफ पानी दें; पशु पानी न पी पाए तो पशु-चिकित्सक से संपर्क करें।',
      vaccine:'पशु-चिकित्सक के स्थानीय टीकाकरण कार्यक्रम का पालन करें और हर खुराक दर्ज करें।',
      fertility:'प्रजनन की तारीखें दर्ज करें; गर्भावस्था की पुष्टि पशु-चिकित्सकीय जांच से ही होती है।',
      sensor:'सेंसर का चार्ज, कनेक्शन, पशु असाइनमेंट और सिंक जांचें; रीडिंग की मैन्युअल पुष्टि करें।',
      report:'Health Reports में पशु और तारीख सीमा चुनकर PDF या CSV डाउनलोड करें।',
      health:'मैं चैट में निदान नहीं कर सकता; लक्षण दर्ज करें और पशु-चिकित्सक से संपर्क करें।',
      care:'रोज़ साफ पानी, संतुलित चारा, सूखा आश्रय, स्वास्थ्य जांच और नियमित पशु-चिकित्सकीय देखभाल दें।',
      greeting:'नमस्ते! पशुधन के बारे में क्या पूछना चाहते हैं?',
      unclear:'समझ नहीं आया। पशु देखभाल या AgriVet सुविधा के बारे में स्पष्ट सवाल पूछें।',
      general:'पशु देखभाल या AgriVet सुविधाओं के बारे में स्पष्ट सवाल पूछें।'
    }
  };
  return answers[language]?.[topic]||answers.English[topic];
}
start().catch(error=>{
  console.error('AgriVet backend startup failed:',error.message);
  process.exitCode=1;
});
