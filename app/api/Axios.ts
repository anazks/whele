

import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const axiosInstance = axios.create({

  // PRODUCTION: https://wheel.byteboot.in/
  // LOCAL DEV: Use PC's network IP + port 8000 (run Django with: python manage.py runserver 0.0.0.0:8000)
  baseURL: 'https://wheel.byteboot.in/', // ⬅️ Local network IP — port 8000 required!
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, error => Promise.reject(error));

export default axiosInstance;


