import axios from 'axios';

const configuredApiUrl=import.meta.env.VITE_API_URL?.trim();
function isProductionApiUrl(value){
  if(!value)return false;
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&!['localhost','127.0.0.1'].includes(url.hostname)&&url.pathname.replace(/\/$/,'').endsWith('/api');
  }catch{
    return false;
  }
}
const productionApiUrl=isProductionApiUrl(configuredApiUrl)?configuredApiUrl:undefined;
const api = axios.create({
  baseURL:import.meta.env.PROD?productionApiUrl:configuredApiUrl||'http://localhost:5000/api',
  timeout: 15000
});

export function getSocketUrl(){
  const configured=import.meta.env.VITE_SOCKET_URL?.trim();
  if(configured)return configured.replace(/\/$/, '');
  const apiUrl=import.meta.env.PROD?productionApiUrl:configuredApiUrl||'http://localhost:5000/api';
  return apiUrl.replace(/\/api\/?$/, '');
}

api.interceptors.request.use(config => {
  if(import.meta.env.PROD&&!productionApiUrl)return Promise.reject(new Error('VITE_API_URL must be set to the HTTPS deployed backend URL ending in /api.'));
  const token=localStorage.getItem('agrivet-token');
  if(token)config.headers.Authorization=`Bearer ${token}`;
  return config;
});

api.interceptors.response.use(response=>response,error=>{
  if(error.response?.status===401&&error.config?.headers?.Authorization){
    localStorage.removeItem('agrivet-token');
    localStorage.removeItem('agrivet-user');
    window.dispatchEvent(new Event('agrivet-auth-changed'));
  }
  return Promise.reject(error);
});

export async function getAnimals() {
  const { data } = await api.get('/animals');
  return data.data;
}

export async function veterinaryGet(path) {
  const { data } = await api.get(`/veterinary${path}`);
  return data;
}

export async function veterinaryRequest(method,path,body) {
  const { data } = await api.request({method,url:`/veterinary${path}`,data:body});
  return data;
}

export async function createAnimal(animal) {
  const { data } = await api.post('/animals', animal);
  return data.data;
}

export async function deleteAnimal(animalId) {
  const { data } = await api.delete(`/animals/${encodeURIComponent(animalId)}`);
  return data;
}

export async function translateTexts(language, texts) {
  const { data } = await api.post('/translate', { language, texts }, { timeout: 60000 });
  return data.data;
}

export async function getSpeechAudio(text, lang) {
  const { data } = await api.post('/tts', { text, lang }, { responseType: 'blob', timeout: 30000 });
  return data;
}

export async function getSupportTickets() {
  const { data } = await api.get('/support/tickets');
  return data.data;
}

export async function createSupportTicket(ticket) {
  const { data } = await api.post('/support/tickets', ticket);
  return data.data;
}

export async function createContactMessage(message) {
  const { data } = await api.post('/contact', message);
  return data;
}

export async function sendChat(messages, language) {
  const { data } = await api.post('/chat', { messages, language });
  return data.data;
}

export async function sendVoiceGuide(message, language, currentRoute, history, workflowState = null, signal = undefined) {
  const { data } = await api.post('/voice-guide', { message, language, currentRoute, history, workflowState }, { signal });
  return data.data;
}

export async function assessAnimal(inputs) {
  const { data } = await api.post('/ai/preliminary-assessment', inputs, { timeout: 40000 });
  return data.data;
}

export async function saveAssessment(assessment) {
  const { data } = await api.post('/ai/assessments', assessment);
  return data.data;
}

const moduleRecordEndpoints = {
  health: '/health',
  fertility: '/fertility',
  nutrition: '/nutrition',
  vaccination: '/vaccinations'
};

export async function getModuleRecords(type) {
  const endpoint = moduleRecordEndpoints[type];
  if (!endpoint) throw new Error(`Unknown record type: ${type}`);
  const { data } = await api.get(endpoint);
  return data.data;
}

export async function createModuleRecord(type, record) {
  const endpoint = moduleRecordEndpoints[type];
  if (!endpoint) throw new Error(`Unknown record type: ${type}`);
  const { data } = await api.post(endpoint, record);
  return data.data;
}

export async function login(email, password) {
  const { data } = await api.post('/auth/login', { email, password });
  return data;
}

export async function createAccount(account) {
  const { data } = await api.post('/auth/register', account);
  return data;
}

export async function googleLogin(credential) {
  const { data } = await api.post('/auth/google', { credential });
  return data;
}

export async function getProjectSettings() {
  const { data } = await api.get('/settings');
  return data.data;
}

export async function saveProjectSettings(settings) {
  const { data } = await api.put('/settings', settings);
  return data.data;
}
