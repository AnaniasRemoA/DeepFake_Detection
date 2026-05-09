import axios from 'axios';

const API_URL = 'http://localhost:8000';

const signup = (username, email, password) => {
  return axios.post(`${API_URL}/signup`, {
    username,
    email,
    password,
  });
};

const login = (username, password) => {
  const params = new URLSearchParams();
  params.append('username', username);
  params.append('password', password);
  return axios.post(`${API_URL}/login`, params, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });
};

const uploadVideo = (file, token) => {
    const formData = new FormData();
    formData.append('file', file);

    return axios.post(`${API_URL}/upload`, formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${token}`
        }
    });
};

const analyzeYoutube = (url, token) => {
    return axios.post(`${API_URL}/youtube`, { url }, {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });
};

const getHistory = (token) => {
    return axios.get(`${API_URL}/history`, {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });
};


export default {
  signup,
  login,
  uploadVideo,
  analyzeYoutube,
  getHistory,
};
