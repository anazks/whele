// api/services/authService.ts
import Axios from '../Axios';

export const register = async (userData: any) => {
  try {
    console.log('Registering user with data:', userData);
    const response = await Axios.post('/api/service-centers/register/', userData);
    console.log('Registration response:', response);
    return response.data;
  } catch (error: any) {
    throw error?.response?.data || { message: "Registration failed" };
  }
};
export const forgotPassword = async (email: string) => {
  try {
    console.log('Requesting password reset for email:', email);
    const response = await Axios.post('/api/auth/forgot-password/', { email });
    console.log('Forgot password response:', response);
    return response.data;
  } catch (error: any) {
    throw error?.response?.data || { message: "Forgot password request failed" };
  }
}
export const resetPassword = async (resetPasswordData:any) => {
  try {
  
    const {email, new_password, otp} = resetPasswordData;
    const data = { email,new_password,otp };
      console.log("reset data", data);
    const response = await Axios.post('/api/auth/reset_password/', data);
    console.log('Reset password response:', response);
    return response.data;
  } catch (error: any) {
    throw error?.response?.data || { message: "Reset password failed" };
  }
}
export const Dologin = async (credentials: any) => {
  try {
    console.log('Logging in with credentials:', credentials);
    const response = await Axios.post('/api/auth/login/', credentials);
    console.log('login response:-----------', response);
    return response;
  } catch (error: any) {
    throw error?.response?.data || { message: "Login failed" };
  }
};
export const getProfile = async (id: string) => {
  try {
    console.log('Fetching user profile with id:', id);
    const response = await Axios.get(`/api/service-centers/${id}/`)
    console.log(response)
    return response.data;
  } catch (error: any) {
    throw error?.response?.data || { message: "Failed to fetch user profile" };
  }
}
export const updateProfile = async (id: string, profileData: any) => {
  try {
    ///api/service-centers/{id}/
    console.log('Updating user profile with id:', id, 'and data:', profileData);
    const response = await Axios.patch(`/api/service-centers/${id}/`, profileData);
    console.log('Update profile response:', response);
    return response;
  } catch (error: any) {
    throw error?.response?.data || { message: "Failed to update user profile" };
  }
}