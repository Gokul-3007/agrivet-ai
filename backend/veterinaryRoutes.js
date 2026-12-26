const mongoose=require('mongoose');

function model(name,schema){
  return mongoose.models[name]||mongoose.model(name,schema);
}

const consultationSchema=new mongoose.Schema({
  farmer:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  animal:{type:mongoose.Schema.Types.ObjectId,ref:'Animal'},
  animalId:String,
  issue:{type:String,required:true,trim:true},
  description:String,
  status:{type:String,enum:['Pending','Accepted','Scheduled','In review','Completed','Rejected','Cancelled'],default:'Pending',index:true},
  priority:{type:String,enum:['Low','Medium','High','Critical'],default:'Medium'},
  veterinarian:{type:mongoose.Schema.Types.ObjectId,ref:'User'},
  appointmentAt:Date,
  location:{address:String,district:String,coordinates:{lat:Number,lng:Number}},
  prescriptions:[{medicine:String,dosage:String,duration:String,instructions:String,createdAt:{type:Date,default:Date.now}}],
  treatmentNotes:[{note:String,author:{type:mongoose.Schema.Types.ObjectId,ref:'User'},createdAt:{type:Date,default:Date.now}}],
  history:[{status:String,note:String,actor:{type:mongoose.Schema.Types.ObjectId,ref:'User'},at:{type:Date,default:Date.now}}],
  rejectionReason:String
},{timestamps:true});
consultationSchema.index({status:1,createdAt:-1});

const medicalRecordSchema=new mongoose.Schema({
  animal:{type:mongoose.Schema.Types.ObjectId,ref:'Animal',required:true,index:true},
  farmer:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  veterinarian:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  recordDate:{type:Date,required:true,default:Date.now},
  symptoms:[String],diagnosis:String,treatment:String,notes:String,
  status:{type:String,enum:['Active','Monitoring','Resolved'],default:'Active'}
},{timestamps:true});

const diseaseReportSchema=new mongoose.Schema({
  reporter:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  animal:{type:mongoose.Schema.Types.ObjectId,ref:'Animal'},
  disease:{type:String,required:true,trim:true},
  category:String,
  description:String,
  coordinates:{lat:{type:Number,required:true},lng:{type:Number,required:true}},
  district:{type:String,required:true,index:true},
  location:String,
  severity:{type:String,enum:['Low','Moderate','High','Critical'],default:'Moderate',index:true},
  status:{type:String,enum:['Submitted','Investigating','Verified','Rejected'],default:'Submitted',index:true},
  verifiedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User'},
  verifiedAt:Date
},{timestamps:true});
diseaseReportSchema.index({status:1,district:1,createdAt:-1});

const veterinaryFacilitySchema=new mongoose.Schema({
  name:{type:String,required:true,trim:true},type:{type:String,enum:['Hospital','Clinic','Veterinarian'],required:true},
  address:{type:String,required:true},district:{type:String,required:true,index:true},pinCode:{type:String,required:true,index:true},
  phone:String,email:String,
  location:{lat:Number,lng:Number},
  services:[String],active:{type:Boolean,default:true}
},{timestamps:true});

const fieldVisitSchema=new mongoose.Schema({
  veterinarian:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  farmer:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  animals:[{type:mongoose.Schema.Types.ObjectId,ref:'Animal'}],
  scheduledAt:{type:Date,required:true,index:true},
  location:{address:String,district:String,coordinates:{lat:Number,lng:Number}},
  purpose:String,status:{type:String,enum:['Scheduled','Completed','Cancelled'],default:'Scheduled',index:true},
  notes:String,cancelReason:String
},{timestamps:true});

const warningAlertSchema=new mongoose.Schema({
  title:{type:String,required:true},district:{type:String,required:true,index:true},
  disease:{type:String,required:true},severity:{type:String,enum:['Low','Moderate','High','Critical'],default:'Moderate'},
  status:{type:String,enum:['Review','Published','Dismissed'],default:'Review',index:true},
  reason:String,sourceReportCount:{type:Number,default:0},
  reviewedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User'},publishedAt:Date
},{timestamps:true});

const vetNotificationSchema=new mongoose.Schema({
  recipient:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  type:{type:String,required:true},title:{type:String,required:true},message:String,
  resource:{kind:String,id:mongoose.Schema.Types.ObjectId},
  read:{type:Boolean,default:false,index:true}
},{timestamps:true});

const Consultation=model('Consultation',consultationSchema);
const MedicalRecord=model('MedicalRecord',medicalRecordSchema);
const DiseaseReport=model('DiseaseReport',diseaseReportSchema);
const VeterinaryFacility=model('VeterinaryFacility',veterinaryFacilitySchema);
const FieldVisit=model('FieldVisit',fieldVisitSchema);
const WarningAlert=model('WarningAlert',warningAlertSchema);
const VetNotification=model('VetNotification',vetNotificationSchema);

function pagination(req){
  const page=Math.max(1,Number.parseInt(req.query.page,10)||1);
  const limit=Math.min(100,Math.max(1,Number.parseInt(req.query.limit,10)||20));
  return {page,limit,skip:(page-1)*limit};
}
async function paged(res,query,req){
  const {page,limit,skip}=pagination(req);
  const [items,total]=await Promise.all([query.skip(skip).limit(limit),query.model.countDocuments(query._conditions||{})]);
  return res.json({success:true,data:items,page,limit,total,pages:Math.ceil(total/limit)});
}
function vetOnly(req,res,next){
  if(!['Veterinarian','Administrator'].includes(req.user.role))return res.status(403).json({success:false,message:'Veterinarian access required'});
  next();
}
function asyncRoute(fn){return (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next)}
function oid(value,res){
  if(!mongoose.isValidObjectId(value)){res.status(400).json({success:false,message:'Invalid identifier'});return null}
  return value;
}
function notify(io,event,payload,room='veterinary'){
  io.to(room).emit(event,payload);
}

module.exports=function mountVeterinaryRoutes(app,io){
  app.use('/api/veterinary',vetOnly);
  async function createVeterinaryNotifications(type,title,message,resource){
    const recipients=await mongoose.model('User').find({role:{$in:['Veterinarian','Administrator']},accountStatus:'active'}).select('_id');
    if(recipients.length)await VetNotification.insertMany(recipients.map(recipient=>({recipient:recipient._id,type,title,message,resource:{kind:resource?.kind||type,id:resource?.id}})));
  }

  app.get('/api/veterinary/dashboard',asyncRoute(async(req,res)=>{
    const [farmers,livestock,pending,active,completed,reports,verified,visits,notifications]=await Promise.all([
      mongoose.model('User').countDocuments({role:'Farmer'}),
      mongoose.model('Animal').countDocuments(),
      Consultation.countDocuments({status:'Pending'}),
      Consultation.countDocuments({status:{'$in':['Accepted','Scheduled','In review']}}),
      Consultation.countDocuments({status:'Completed'}),
      DiseaseReport.countDocuments({status:{'$ne':'Rejected'}}),
      DiseaseReport.countDocuments({status:'Verified'}),
      FieldVisit.countDocuments({status:'Scheduled'}),
      VetNotification.countDocuments({recipient:req.user.id,read:false})
    ]);
    const [recentConsultations,recentReports,recentVisits]=await Promise.all([
      Consultation.find().sort({createdAt:-1}).limit(8).populate('farmer','name email').populate('animal','name animalId').lean(),
      DiseaseReport.find({status:{'$ne':'Rejected'}}).sort({createdAt:-1}).limit(8).lean(),
      FieldVisit.find({status:'Scheduled'}).sort({scheduledAt:1}).limit(8).populate('farmer','name farm').lean()
    ]);
    res.json({success:true,data:{statistics:{registeredFarmers:farmers,livestock,activeConsultations:active,pendingConsultations:pending,completedConsultations:completed,diseaseReports:reports,verifiedOutbreaks:verified,scheduledFieldVisits:visits,unreadNotifications:notifications},recentConsultations,recentReports,recentVisits}});
  }));

  app.get('/api/veterinary/consultations',asyncRoute(async(req,res)=>{
    const {page,limit,skip}=pagination(req);
    const filter={};
    if(req.query.status)filter.status=req.query.status;
    if(req.query.priority)filter.priority=req.query.priority;
    if(req.query.search){
      const text=String(req.query.search).trim();
      filter.$or=[{issue:new RegExp(text,'i')},{animalId:new RegExp(text,'i')},{description:new RegExp(text,'i')}];
    }
    const [items,total]=await Promise.all([
      Consultation.find(filter).sort({createdAt:-1}).skip(skip).limit(limit).populate('farmer','name email phoneNumber farm').populate('animal','name animalId species').populate('veterinarian','name'),
      Consultation.countDocuments(filter)
    ]);
    res.json({success:true,data:items,page,limit,total,pages:Math.ceil(total/limit)});
  }));
  app.post('/api/veterinary/consultations',asyncRoute(async(req,res)=>{
    const {farmer,animal,animalId,issue,description,priority,location}=req.body;
    if(!mongoose.isValidObjectId(farmer)||!issue)return res.status(400).json({success:false,message:'Farmer and issue are required'});
    const data={farmer,issue:String(issue).trim(),description,priority,animalId,location};
    if(animal){if(!mongoose.isValidObjectId(animal))return res.status(400).json({success:false,message:'Invalid animal'});data.animal=animal}
    const item=await Consultation.create(data);
    createVeterinaryNotifications('consultation', 'New consultation request', `${item.issue} requires veterinary review`, {kind:'consultation',id:item._id}).catch(error=>console.error('Notification creation failed:',error.message));
    notify(io,'consultation:new',{id:item._id,status:item.status});
    res.status(201).json({success:true,data:item});
  }));
  app.get('/api/veterinary/consultations/:id',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    const item=await Consultation.findById(id).populate('farmer','name email phoneNumber farm').populate('animal','name animalId species').populate('veterinarian','name');
    if(!item)return res.status(404).json({success:false,message:'Consultation not found'});
    res.json({success:true,data:item});
  }));
  app.patch('/api/veterinary/consultations/:id',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    const allowed=['status','appointmentAt','priority','rejectionReason'];
    const update={};
    allowed.forEach(key=>{if(req.body[key]!==undefined)update[key]=req.body[key]});
    if(update.status&&!['Pending','Accepted','Scheduled','In review','Completed','Rejected','Cancelled'].includes(update.status))return res.status(400).json({success:false,message:'Invalid status'});
    if(update.appointmentAt)update.appointmentAt=new Date(update.appointmentAt);
    if(!update.status&&update.appointmentAt===undefined&&!Object.keys(update).length)return res.status(400).json({success:false,message:'No supported fields supplied'});
    update.veterinarian=req.user.id;
    const item=await Consultation.findByIdAndUpdate(id,{$set:update,$push:{history:{status:update.status||'Updated',note:req.body.note||'',actor:req.user.id}}},{new:true,runValidators:true});
    if(!item)return res.status(404).json({success:false,message:'Consultation not found'});
    notify(io,'consultation:update',{id:item._id,status:item.status});
    res.json({success:true,data:item});
  }));
  app.post('/api/veterinary/consultations/:id/prescriptions',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    const {medicine,dosage,duration,instructions}=req.body;
    if(!medicine||!dosage)return res.status(400).json({success:false,message:'Medicine and dosage are required'});
    const item=await Consultation.findByIdAndUpdate(id,{$push:{prescriptions:{medicine,dosage,duration,instructions}}},{new:true,runValidators:true});
    if(!item)return res.status(404).json({success:false,message:'Consultation not found'});
    res.status(201).json({success:true,data:item});
  }));
  app.post('/api/veterinary/consultations/:id/notes',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    if(!String(req.body.note||'').trim())return res.status(400).json({success:false,message:'Note is required'});
    const item=await Consultation.findByIdAndUpdate(id,{$push:{treatmentNotes:{note:String(req.body.note).trim(),author:req.user.id}}},{new:true,runValidators:true});
    if(!item)return res.status(404).json({success:false,message:'Consultation not found'});
    res.status(201).json({success:true,data:item});
  }));

  app.get('/api/veterinary/farmers',asyncRoute(async(req,res)=>{
    const {page,limit,skip}=pagination(req);
    const filter={role:'Farmer'};
    if(req.query.search){const text=String(req.query.search).trim();filter.$or=[{name:new RegExp(text,'i')},{email:new RegExp(text,'i')},{phoneNumber:new RegExp(text,'i')}]}
    if(req.query.district)filter['farm.district']=new RegExp(`^${String(req.query.district).trim()}$`,'i');
    const [items,total]=await Promise.all([mongoose.model('User').find(filter).select('name email phoneNumber farm createdAt').sort({name:1}).skip(skip).limit(limit),mongoose.model('User').countDocuments(filter)]);
    const ids=items.map(item=>item._id);
    const counts=await mongoose.model('Animal').aggregate([{$match:{owner:{$in:ids}}},{$group:{_id:'$owner',count:{$sum:1}}}]);
    const countMap=new Map(counts.map(item=>[String(item._id),item.count]));
    res.json({success:true,data:items.map(item=>({...item.toObject(),livestockCount:countMap.get(String(item._id))||0})),page,limit,total,pages:Math.ceil(total/limit)});
  }));
  app.get('/api/veterinary/farmers/:id',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    const farmer=await mongoose.model('User').findOne({_id:id,role:'Farmer'}).select('name email phoneNumber farm createdAt');
    if(!farmer)return res.status(404).json({success:false,message:'Farmer not found'});
    const animals=await mongoose.model('Animal').find({owner:id});
    res.json({success:true,data:{farmer,animals}});
  }));

  app.get('/api/veterinary/livestock',asyncRoute(async(req,res)=>{
    const {page,limit,skip}=pagination(req);const filter={};
    if(req.query.search){const text=String(req.query.search).trim();filter.$or=[{name:new RegExp(text,'i')},{animalId:new RegExp(text,'i')},{species:new RegExp(text,'i')}]}
    const [items,total]=await Promise.all([mongoose.model('Animal').find(filter).sort({name:1}).skip(skip).limit(limit).populate('owner','name email phoneNumber farm'),mongoose.model('Animal').countDocuments(filter)]);
    res.json({success:true,data:items,page,limit,total,pages:Math.ceil(total/limit)});
  }));

  app.get('/api/veterinary/health-records',asyncRoute(async(req,res)=>{
    const {page,limit,skip}=pagination(req);
    const filter={};
    if(req.query.animal)filter.animal=oid(req.query.animal,res);
    if(req.query.farmer)filter.farmer=oid(req.query.farmer,res);
    const [items,total]=await Promise.all([MedicalRecord.find(filter).sort({recordDate:-1}).skip(skip).limit(limit).populate('animal','name animalId species').populate('farmer','name email').populate('veterinarian','name'),MedicalRecord.countDocuments(filter)]);
    res.json({success:true,data:items,page,limit,total,pages:Math.ceil(total/limit)});
  }));
  app.post('/api/veterinary/health-records',asyncRoute(async(req,res)=>{
    const {animal,farmer,recordDate,symptoms,diagnosis,treatment,notes,status}=req.body;
    if(!mongoose.isValidObjectId(animal)||!mongoose.isValidObjectId(farmer))return res.status(400).json({success:false,message:'Valid animal and farmer are required'});
    const item=await MedicalRecord.create({animal,farmer,veterinarian:req.user.id,recordDate,symptoms:Array.isArray(symptoms)?symptoms:[],diagnosis,treatment,notes,status});
    res.status(201).json({success:true,data:item});
  }));
  app.patch('/api/veterinary/health-records/:id',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    const allowed=['recordDate','symptoms','diagnosis','treatment','notes','status'];
    const update={};allowed.forEach(key=>{if(req.body[key]!==undefined)update[key]=req.body[key]});
    const item=await MedicalRecord.findByIdAndUpdate(id,update,{new:true,runValidators:true});
    if(!item)return res.status(404).json({success:false,message:'Health record not found'});
    res.json({success:true,data:item});
  }));

  app.get('/api/veterinary/disease-reports',asyncRoute(async(req,res)=>{
    const {page,limit,skip}=pagination(req);const filter={};
    if(req.query.status)filter.status=req.query.status;
    if(req.query.district)filter.district=new RegExp(`^${String(req.query.district).trim()}$`,'i');
    if(req.query.severity)filter.severity=req.query.severity;
    const [items,total]=await Promise.all([DiseaseReport.find(filter).sort({createdAt:-1}).skip(skip).limit(limit).populate('reporter','name'),DiseaseReport.countDocuments(filter)]);
    res.json({success:true,data:items,page,limit,total,pages:Math.ceil(total/limit)});
  }));
  app.post('/api/veterinary/disease-reports',asyncRoute(async(req,res)=>{
    const {disease,category,description,coordinates,district,location,severity,animal}=req.body;
    if(!disease||!district||!coordinates||!Number.isFinite(Number(coordinates.lat))||!Number.isFinite(Number(coordinates.lng)))return res.status(400).json({success:false,message:'Disease, district and valid coordinates are required'});
    const item=await DiseaseReport.create({reporter:req.user.id,disease,category,description,coordinates:{lat:Number(coordinates.lat),lng:Number(coordinates.lng)},district,location,severity,animal});
    createVeterinaryNotifications('disease-report','New disease report',`${disease} reported in ${district}`,{kind:'disease-report',id:item._id}).catch(error=>console.error('Notification creation failed:',error.message));
    notify(io,'disease-report:new',{id:item._id,district:item.district});
    res.status(201).json({success:true,data:item});
  }));
  app.patch('/api/veterinary/disease-reports/:id',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    if(!['Submitted','Investigating','Verified','Rejected'].includes(req.body.status))return res.status(400).json({success:false,message:'Invalid status'});
    const update={status:req.body.status};
    if(req.body.status==='Verified'){update.verifiedBy=req.user.id;update.verifiedAt=new Date();notify(io,'outbreak:verified',{id,district:req.body.district||''})}
    const item=await DiseaseReport.findByIdAndUpdate(id,update,{new:true,runValidators:true});
    if(!item)return res.status(404).json({success:false,message:'Disease report not found'});
    res.json({success:true,data:item});
  }));
  app.get('/api/veterinary/outbreaks',asyncRoute(async(req,res)=>{
    const filter={status:'Verified'};
    if(req.query.district)filter.district=new RegExp(`^${String(req.query.district).trim()}$`,'i');
    const items=await DiseaseReport.find(filter).sort({createdAt:-1});
    res.json({success:true,data:items});
  }));

  app.get('/api/veterinary/network',asyncRoute(async(req,res)=>{
    const {page,limit,skip}=pagination(req);const filter={active:true};
    if(req.query.district)filter.district=new RegExp(String(req.query.district).trim(),'i');
    if(req.query.pinCode)filter.pinCode=String(req.query.pinCode).trim();
    if(req.query.search){const text=String(req.query.search).trim();filter.$or=[{name:new RegExp(text,'i')},{address:new RegExp(text,'i')}]}
    const [items,total]=await Promise.all([VeterinaryFacility.find(filter).sort({name:1}).skip(skip).limit(limit),VeterinaryFacility.countDocuments(filter)]);
    res.json({success:true,data:items,page,limit,total,pages:Math.ceil(total/limit)});
  }));
  app.post('/api/veterinary/network',asyncRoute(async(req,res)=>{
    const {name,type,address,district,pinCode,phone,email,location,services}=req.body;
    if(!name||!type||!address||!district||!pinCode)return res.status(400).json({success:false,message:'Name, type, address, district and PIN code are required'});
    const item=await VeterinaryFacility.create({name,type,address,district,pinCode,phone,email,location,services:Array.isArray(services)?services:[]});
    res.status(201).json({success:true,data:item});
  }));

  app.get('/api/veterinary/analytics',asyncRoute(async(req,res)=>{
    const [consultationsByStatus,districtReports,facilityCount,animalsByHealth]=await Promise.all([
      Consultation.aggregate([{$group:{_id:'$status',count:{$sum:1}}}]),
      DiseaseReport.aggregate([{$match:{status:'Verified'}},{$group:{_id:{district:'$district',disease:'$disease'},count:{$sum:1}}},{$sort:{count:-1}}]),
      VeterinaryFacility.countDocuments({active:true}),
      mongoose.model('Animal').aggregate([{$group:{_id:'$healthStatus',count:{$sum:1}}}])
    ]);
    res.json({success:true,data:{consultationsByStatus,districtDiseaseStats:districtReports,activeFacilities:facilityCount,animalsByHealth,vaccinationCoverage:[]}});
  }));

  app.get('/api/veterinary/news',asyncRoute(async(req,res)=>{
    const url=process.env.VETERINARY_NEWS_API_URL;
    if(!url)return res.json({success:true,data:{configured:false,externalNews:[],message:'No authorized veterinary news source is configured'}});
    const response=await fetch(url,{headers:process.env.VETERINARY_NEWS_API_KEY?{Authorization:`Bearer ${process.env.VETERINARY_NEWS_API_KEY}`}:{},signal:AbortSignal.timeout(10000)});
    if(!response.ok)return res.status(502).json({success:false,message:'Configured news source is unavailable'});
    const payload=await response.json();
    res.json({success:true,data:{configured:true,externalNews:Array.isArray(payload.articles)?payload.articles:Array.isArray(payload)?payload:[],governmentAdvisories:[]}});
  }));

  app.get('/api/veterinary/field-visits',asyncRoute(async(req,res)=>{
    const {page,limit,skip}=pagination(req);const filter={};
    if(req.query.status)filter.status=req.query.status;
    if(req.query.district)filter['location.district']=new RegExp(String(req.query.district).trim(),'i');
    const [items,total]=await Promise.all([FieldVisit.find(filter).sort({scheduledAt:-1}).skip(skip).limit(limit).populate('farmer','name email phoneNumber farm').populate('animals','name animalId'),FieldVisit.countDocuments(filter)]);
    res.json({success:true,data:items,page,limit,total,pages:Math.ceil(total/limit)});
  }));
  app.post('/api/veterinary/field-visits',asyncRoute(async(req,res)=>{
    const {farmer,animals,scheduledAt,location,purpose}=req.body;
    if(!mongoose.isValidObjectId(farmer)||!scheduledAt||Number.isNaN(new Date(scheduledAt).getTime()))return res.status(400).json({success:false,message:'Farmer and valid scheduled date are required'});
    if(animals&&(!Array.isArray(animals)||animals.some(id=>!mongoose.isValidObjectId(id))))return res.status(400).json({success:false,message:'Invalid animal identifier'});
    const item=await FieldVisit.create({veterinarian:req.user.id,farmer,animals:animals||[],scheduledAt:new Date(scheduledAt),location,purpose});
    createVeterinaryNotifications('field-visit','Field visit scheduled',`A field visit was scheduled for ${new Date(scheduledAt).toLocaleDateString()}`,{kind:'field-visit',id:item._id}).catch(error=>console.error('Notification creation failed:',error.message));
    notify(io,'field-visit:update',{id:item._id,status:item.status});
    res.status(201).json({success:true,data:item});
  }));
  app.patch('/api/veterinary/field-visits/:id',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    if(req.body.status&&!['Scheduled','Completed','Cancelled'].includes(req.body.status))return res.status(400).json({success:false,message:'Invalid status'});
    const item=await FieldVisit.findByIdAndUpdate(id,{status:req.body.status,notes:req.body.notes,cancelReason:req.body.cancelReason},{new:true,runValidators:true});
    if(!item)return res.status(404).json({success:false,message:'Field visit not found'});
    notify(io,'field-visit:update',{id:item._id,status:item.status});
    res.json({success:true,data:item});
  }));

  app.get('/api/veterinary/warnings',asyncRoute(async(req,res)=>{
    const {page,limit,skip}=pagination(req);const filter={};
    if(req.query.status)filter.status=req.query.status;
    const [items,total]=await Promise.all([WarningAlert.find(filter).sort({createdAt:-1}).skip(skip).limit(limit),WarningAlert.countDocuments(filter)]);
    res.json({success:true,data:items,page,limit,total,pages:Math.ceil(total/limit)});
  }));
  app.post('/api/veterinary/warnings/evaluate',asyncRoute(async(req,res)=>{
    const threshold=Math.max(2,Number.parseInt(process.env.DISEASE_WARNING_THRESHOLD,10)||5);
    const windowDays=Math.max(1,Number.parseInt(process.env.DISEASE_WARNING_WINDOW_DAYS,10)||7);
    const since=new Date(Date.now()-windowDays*86400000);
    const clusters=await DiseaseReport.aggregate([{$match:{createdAt:{$gte:since},status:{$ne:'Rejected'}}},{$group:{_id:{district:'$district',disease:'$disease'},count:{$sum:1}}},{$match:{count:{$gte:threshold}}}]);
    res.json({success:true,data:{threshold,windowDays,clusters,evaluatedAt:new Date()}});
  }));
  app.post('/api/veterinary/warnings',asyncRoute(async(req,res)=>{
    const {title,district,disease,severity,reason,sourceReportCount}=req.body;
    if(!title||!district||!disease)return res.status(400).json({success:false,message:'Title, district and disease are required'});
    const item=await WarningAlert.create({title,district,disease,severity,reason,sourceReportCount});
    res.status(201).json({success:true,data:item});
  }));
  app.patch('/api/veterinary/warnings/:id',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    if(!['Review','Published','Dismissed'].includes(req.body.status))return res.status(400).json({success:false,message:'Invalid status'});
    const update={status:req.body.status,reviewedBy:req.user.id};
    if(req.body.status==='Published')update.publishedAt=new Date();
    const item=await WarningAlert.findByIdAndUpdate(id,update,{new:true,runValidators:true});
    if(!item)return res.status(404).json({success:false,message:'Warning alert not found'});
    if(req.body.status==='Published')notify(io,'warning:published',{id:item._id,district:item.district});
    if(req.body.status==='Published')createVeterinaryNotifications('warning', 'Disease warning published', `${item.disease} warning published for ${item.district}`, {kind:'warning',id:item._id}).catch(error=>console.error('Notification creation failed:',error.message));
    res.json({success:true,data:item});
  }));

  app.get('/api/veterinary/notifications',asyncRoute(async(req,res)=>{
    const {page,limit,skip}=pagination(req);
    const filter={recipient:req.user.id};
    if(req.query.read==='true')filter.read=true;
    if(req.query.read==='false')filter.read=false;
    const [items,total,unread]=await Promise.all([VetNotification.find(filter).sort({createdAt:-1}).skip(skip).limit(limit),VetNotification.countDocuments(filter),VetNotification.countDocuments({recipient:req.user.id,read:false})]);
    res.json({success:true,data:items,page,limit,total,pages:Math.ceil(total/limit),unread});
  }));
  app.patch('/api/veterinary/notifications/:id/read',asyncRoute(async(req,res)=>{
    const id=oid(req.params.id,res);if(!id)return;
    const item=await VetNotification.findOneAndUpdate({_id:id,recipient:req.user.id},{read:true},{new:true});
    if(!item)return res.status(404).json({success:false,message:'Notification not found'});
    res.json({success:true,data:item});
  }));
  app.patch('/api/veterinary/notifications/read-all',asyncRoute(async(req,res)=>{
    await VetNotification.updateMany({recipient:req.user.id,read:false},{read:true});
    res.json({success:true,message:'Notifications marked read'});
  }));
};
