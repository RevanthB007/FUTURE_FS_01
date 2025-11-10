import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Contact Form
export const submitContact = async (data) => {
  const response = await api.post('/contact', data);
  return response.data;
};

// Projects
export const getProjects = async () => {
  const response = await api.get('/projects');
  return response.data;
};

export const getProjectBySlug = async (slug) => {
  const response = await api.get(`/projects/${slug}`);
  return response.data;
};

// Blog
export const getBlogPosts = async () => {
  const response = await api.get('/blog');
  return response.data;
};

export const getBlogPost = async (slug) => {
  const response = await api.get(`/blog/${slug}`);
  return response.data;
};

// Skills
export const getSkills = async () => {
  const response = await api.get('/skills');
  return response.data;
};

export default api;