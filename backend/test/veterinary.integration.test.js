const test=require('node:test');
const assert=require('node:assert/strict');

const baseUrl=process.env.TEST_BASE_URL||'http://localhost:5000';

async function request(path,{method='GET',token,body}={}){
  const response=await fetch(`${baseUrl}${path}`,{
    method,
    headers:{...(token?{Authorization:`Bearer ${token}`}:{}),...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{})
  });
  const text=await response.text();
  let data=null;
  try{data=text?JSON.parse(text):null}catch{data=text}
  return {response,status:response.status,data};
}

test('backend health endpoint reports service and database status',async()=>{
  const {status,data}=await request('/api/healthz');
  assert.equal(status,200);
  assert.equal(data.success,true);
  assert.equal(data.mongoConnected,true);
});

test('protected veterinary and animals endpoints reject missing authentication',async()=>{
  for(const path of ['/api/veterinary/dashboard','/api/veterinary/notifications','/api/animals']){
    const {status}=await request(path);
    assert.equal(status,401);
  }
});

test('veterinary login, role authorization and dashboard statistics',async()=>{
  const email=process.env.TEST_VETERINARIAN_EMAIL;
  const password=process.env.TEST_VETERINARIAN_PASSWORD;
  if(!email||!password){test.skip('TEST_VETERINARIAN_EMAIL/PASSWORD not configured');return}
  const login=await request('/api/auth/login',{method:'POST',body:{email,password}});
  assert.equal(login.status,200);
  assert.equal(login.data.user.role,'Veterinarian');
  const dashboard=await request('/api/veterinary/dashboard',{token:login.data.token});
  assert.equal(dashboard.status,200);
  assert.equal(dashboard.data.success,true);
  assert.ok(dashboard.data.data.statistics);
  assert.equal(typeof dashboard.data.data.statistics.registeredFarmers,'number');
});

test('farmer cannot access veterinary dashboard APIs',async()=>{
  const email=process.env.TEST_FARMER_EMAIL;
  const password=process.env.TEST_FARMER_PASSWORD;
  if(!email||!password){test.skip('TEST_FARMER_EMAIL/PASSWORD not configured');return}
  const login=await request('/api/auth/login',{method:'POST',body:{email,password}});
  assert.equal(login.status,200);
  const dashboard=await request('/api/veterinary/dashboard',{token:login.data.token});
  assert.equal(dashboard.status,403);
});

test('Socket.IO veterinary event delivery',async(t)=>{
  if(process.env.RUN_SOCKET_TESTS!== '1'){
    t.skip('RUN_SOCKET_TESTS=1 required');
    return;
  }
  const email=process.env.TEST_VETERINARIAN_EMAIL;
  const password=process.env.TEST_VETERINARIAN_PASSWORD;
  if(!email||!password){t.skip('Veterinary test credentials not configured');return}
  const {io}=require('socket.io-client');
  const login=await request('/api/auth/login',{method:'POST',body:{email,password}});
  assert.equal(login.status,200);
  const socket=io(baseUrl,{auth:{token:login.data.token},transports:['websocket']});
  try{
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Socket.IO connection timed out')),5000);
      socket.once('connect',()=>{clearTimeout(timer);resolve()});
      socket.once('connect_error',error=>{clearTimeout(timer);reject(error)});
    });
    const eventPromise=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Disease report event timed out')),5000);
      socket.once('disease-report:new',payload=>{clearTimeout(timer);resolve(payload)});
    });
    const report=await request('/api/veterinary/disease-reports',{
      method:'POST',
      token:login.data.token,
      body:{disease:'Integration test disease',district:'Test District',coordinates:{lat:11.0168,lng:76.9558},severity:'Low',description:'Automated Socket.IO integration test'}
    });
    assert.equal(report.status,201);
    const payload=await eventPromise;
    assert.equal(payload.district,'Test District');
  }finally{socket.removeAllListeners();socket.disconnect()}
});
