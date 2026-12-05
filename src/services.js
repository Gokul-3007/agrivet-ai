import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 15000
});

api.interceptors.request.use(config => {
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

export async function createAnimal(animal) {
  const { data } = await api.post('/animals', animal);
  return data.data;
}

export async function deleteAnimal(animalId) {
  const { data } = await api.delete(`/animals/${encodeURIComponent(animalId)}`);
  return data;
}

export async function getOutbreakReports() {
  const { data } = await api.get('/outbreaks');
  return data.data;
}

export async function createOutbreakReport(report) {
  const { data } = await api.post('/outbreaks', report);
  return data.data;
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

export async function assessAnimal(inputs) {
  const { data } = await api.post('/ai/assess', inputs);
  return data;
}

export async function saveAssessment(assessment) {
  const { data } = await api.post('/ai/assessments', assessment);
  return data.data;
}

export async function getAssessments() {
  const { data } = await api.get('/ai/assessments');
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

