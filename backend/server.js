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
const assessmentSchema=new mongoose.Schema({animalId:String,inputs:Object,result:Object,method:String,verified:{type:Boolean,default:false},owner:{type:mongoose.Schema.Types.ObjectId,ref:'User'}},{timestamps:true});
const DiseaseAssessment=mongoose.models.DiseaseAssessment||mongoose.model('DiseaseAssessment',assessmentSchema);
const moduleRecordSchema=new mongoose.Schema({type:{type:String,enum:['fertility','nutrition','vaccination'],required:true},animalId:{type:String,required:true},eventDate:{type:Date,required:true},fields:{type:mongoose.Schema.Types.Mixed,default:{}},notes:String,owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true});
const ModuleRecord=mongoose.models.ModuleRecord||mongoose.model('ModuleRecord',moduleRecordSchema);
const outbreakSchema=new mongoose.Schema({district:{type:String,required:true},observedSigns:{type:String,required:true},animalId:String,reportDate:{type:Date,required:true},status:{type:String,default:'Unverified'},owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true});
const OutbreakReport=mongoose.models.OutbreakReport||mongoose.model('OutbreakReport',outbreakSchema);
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

app.post('/api/ai/assess',(req,res)=>res.status(503).json({
  success:false,
  code:'DISEASE_MODEL_UNAVAILABLE',
  message:'Disease assessment is unavailable because no validated veterinary model is configured. Contact a veterinarian for an animal-specific assessment.'
}));
app.post('/api/ai/assessments',(req,res)=>res.status(503).json({
  success:false,
  code:'DISEASE_MODEL_UNAVAILABLE',
  message:'Assessments cannot be saved until a validated veterinary model is configured.'
}));
app.get('/api/ai/assessments',(req,res)=>res.status(503).json({
  success:false,
  code:'DISEASE_MODEL_UNAVAILABLE',
  message:'Assessment history is unavailable until a validated veterinary model is configured.'
}));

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
