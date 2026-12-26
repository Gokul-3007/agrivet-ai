require('dotenv').config();
const mongoose=require('mongoose');

async function seed(){
  if(!process.env.MONGODB_URI){console.log('Set MONGODB_URI before running seed. Demo records are already available without MongoDB.');process.exit(0)}
  await mongoose.connect(process.env.MONGODB_URI,{dbName:'agrivet_ai'});
  const userSchema=new mongoose.Schema({
    name:{type:String,required:true},
    email:{type:String,required:true,lowercase:true,trim:true},
    passwordHash:String,
    authProvider:{type:String,default:'local'},
    role:{type:String,enum:['Farmer','Veterinarian','Administrator'],default:'Farmer'},
    accountStatus:{type:String,enum:['active','disabled'],default:'active'}
  },{timestamps:true});
  const User=mongoose.models.SeedUser||mongoose.model('SeedUser',userSchema,'users');
  await User.updateOne(
    {email:'shree03raksha07@gmail.com'},
    {$set:{
      name:'Shree Raksha',
      email:'shree03raksha07@gmail.com',
      passwordHash:'$2b$12$VfpE2B1S.zUOstInYbOhs.XBeM.0oTOC00oVshQLpNfDBvM1rldVm',
      authProvider:'local',
      role:'Veterinarian',
      accountStatus:'active'
    }},
    {upsert:true}
  );
  console.log('Provisioned default veterinary account: shree03raksha07@gmail.com');
  const animalSchema=new mongoose.Schema({animalId:{type:String,unique:true},name:String,species:String,breed:String,gender:String,weightKg:Number,healthStatus:String,farm:String},{timestamps:true});
  const Animal=mongoose.models.SeedAnimal||mongoose.model('SeedAnimal',animalSchema);
  const records=[
    {animalId:'AV-1042',name:'Lakshmi',species:'Cow',breed:'Gir',gender:'Female',weightKg:420,healthStatus:'Healthy',farm:'Green Valley Farm'},
    {animalId:'AV-1184',name:'Nandini',species:'Cow',breed:'Holstein',gender:'Female',weightKg:390,healthStatus:'Under observation',farm:'Green Valley Farm'},
    {animalId:'AV-1089',name:'Kaveri',species:'Buffalo',breed:'Murrah',gender:'Female',weightKg:510,healthStatus:'Healthy',farm:'Green Valley Farm'},
    {animalId:'AV-1156',name:'Valli',species:'Goat',breed:'Malabari',gender:'Female',weightKg:34,healthStatus:'High risk',farm:'Green Valley Farm'},
    {animalId:'AV-1201',name:'Meena',species:'Sheep',breed:'Madras Red',gender:'Female',weightKg:42,healthStatus:'Healthy',farm:'Green Valley Farm'},
    {animalId:'AV-1218',name:'Ganga',species:'Buffalo',breed:'Murrah',gender:'Female',weightKg:480,healthStatus:'Under observation',farm:'Green Valley Farm'}
  ];
  for(const record of records)await Animal.updateOne({animalId:record.animalId},{$setOnInsert:record},{upsert:true});
  console.log(`Seeded ${records.length} fictional animals without overwriting existing records.`);
  await mongoose.disconnect();
}
seed().catch(e=>{console.error(e.message);process.exit(1)});
