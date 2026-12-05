require('dotenv').config();
const mongoose=require('mongoose');

async function seed(){
  if(!process.env.MONGODB_URI){console.log('Set MONGODB_URI before running seed. Demo records are already available without MongoDB.');process.exit(0)}
  await mongoose.connect(process.env.MONGODB_URI);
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
