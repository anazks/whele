

import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const axiosInstance = axios.create({

  // PRODUCTION: https://wheel.byteboot.in/
  baseURL: 'https://wheel.byteboot.in/',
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

axiosInstance.interceptors.response.use(
  response => response,
  async (error) => {
    const status = error?.response?.status;
    const responseData = error?.response?.data;
    const isAuthError =
      status === 401 ||
      responseData?.code === 'token_not_valid' ||
      (typeof responseData?.detail === 'string' && responseData.detail.toLowerCase().includes('token')) ||
      (Array.isArray(responseData?.messages) && responseData.messages.some((message: any) => typeof message.message === 'string' && message.message.toLowerCase().includes('token')));

    if (isAuthError) {
      try {
        await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
      } catch (storageError) {
        console.log('Failed to remove expired auth tokens:', storageError);
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;


