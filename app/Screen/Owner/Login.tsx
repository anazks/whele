import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { Dologin, forgotPassword, resetPassword } from '../../api/Services/AuthService';

type Credentials = {
  email: string;
  password: string;
};

type ForgotPasswordData = {
  email: string;
};

type ResetPasswordData = {
  email: string;
  otp: string;
  new_password: string;
  confirm_password: string;
};

export default function Login() {
  const [hasToken, setHasToken] = useState(false);
  const [credentials, setCredentials] = useState<Credentials>({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({
    email: '',
    password: '',
  });

  // Forgot Password States
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [forgotPasswordStep, setForgotPasswordStep] = useState<'email' | 'otp'>('email');
  const [forgotPasswordData, setForgotPasswordData] = useState<ForgotPasswordData>({
    email: '',
  });
  const [resetPasswordData, setResetPasswordData] = useState<ResetPasswordData>({
    email: '',
    otp: '',
    new_password: '',
    confirm_password: '',
  });
  const [isForgotPasswordLoading, setIsForgotPasswordLoading] = useState(false);
  const [forgotPasswordErrors, setForgotPasswordErrors] = useState({
    email: '',
    otp: '',
    new_password: '',
    confirm_password: '',
  });

  const validateForm = (): boolean => {
    const newErrors = {
      email: !credentials.email ? 'Email is required' : '',
      password: !credentials.password ? 'Password is required' : '',
    };
    setErrors(newErrors);
    return !newErrors.email && !newErrors.password;
  };

  const validateForgotPasswordEmail = (): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const newErrors = {
      email: !forgotPasswordData.email ? 'Email is required' : 
             !emailRegex.test(forgotPasswordData.email) ? 'Please enter a valid email' : '',
      otp: '',
      new_password: '',
      confirm_password: '',
    };
    setForgotPasswordErrors(newErrors);
    return !newErrors.email;
  };

  const validateResetPassword = (): boolean => {
    const newErrors = {
      email: '',
      otp: !resetPasswordData.otp ? 'OTP is required' : 
           resetPasswordData.otp.length < 4 ? 'OTP must be at least 4 digits' : '',
      new_password: !resetPasswordData.new_password ? 'New password is required' : 
                   resetPasswordData.new_password.length < 6 ? 'Password must be at least 6 characters' : '',
      confirm_password: !resetPasswordData.confirm_password ? 'Please confirm your password' : 
                       resetPasswordData.new_password !== resetPasswordData.confirm_password ? 'Passwords do not match' : '',
    };
    setForgotPasswordErrors(newErrors);
    return !newErrors.otp && !newErrors.new_password && !newErrors.confirm_password;
  };

  const handleChange = (name: keyof Credentials, value: string) => {
    setCredentials(prev => ({
      ...prev,
      [name]: value
    }));
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleForgotPasswordChange = (name: keyof ForgotPasswordData, value: string) => {
    setForgotPasswordData(prev => ({
      ...prev,
      [name]: value
    }));
    if (forgotPasswordErrors[name]) {
      setForgotPasswordErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleResetPasswordChange = (name: keyof ResetPasswordData, value: string) => {
    setResetPasswordData(prev => ({
      ...prev,
      [name]: value
    }));
    if (forgotPasswordErrors[name]) {
      setForgotPasswordErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = await AsyncStorage.getItem('accessToken');
        if (token) {
          setHasToken(true);
        } else {
          setHasToken(false);
        }
      } catch (error) {
        setHasToken(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  const handleLogin = async () => {
    if (!validateForm()) return;
    
    setIsLoading(true);
    try {
      const response = await Dologin(credentials);
      console.log(response, "response from login....");
      
      if (response.status === 200) {
        await Promise.all([
          AsyncStorage.setItem('accessToken', response.data.access),
          AsyncStorage.setItem('refreshToken', response.data.refresh)
        ]);
        router.replace('/(tabs)/Home');
      } else {
        Alert.alert(
          'Login Failed',
          'Invalid email or password'
        );
      }
    } catch (error) {
      Alert.alert(
        'Login Failed',
        'Invalid email or password'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!validateForgotPasswordEmail()) return;

    setIsForgotPasswordLoading(true);
    try {
      const response = await forgotPassword(forgotPasswordData.email);
      console.log('Forgot Password Response:', response);

      if (response.success === true) {
        // Store email in AsyncStorage for use in reset password
        await AsyncStorage.setItem('resetPasswordEmail', forgotPasswordData.email);
        
        // Set email in reset password data
        setResetPasswordData(prev => ({
          ...prev,
          email: forgotPasswordData.email
        }));
        
        // Move to OTP step
        setForgotPasswordStep('otp');
        Alert.alert(
          'OTP Sent',
          'Please check your email for the OTP code.'
        );
      } else {
        Alert.alert(
          'Error',
          response.data?.message || 'Failed to send OTP. Please try again.'
        );
      }
    } catch (error: any) {
      console.error('Forgot Password Error:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || 'Failed to send OTP. Please try again.'
      );
    } finally {
      setIsForgotPasswordLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!validateResetPassword()) return;

    setIsForgotPasswordLoading(true);
    try {
      const response = await resetPassword(resetPasswordData);
      console.log('Reset Password Response:', response);

      if (response.success === true) {
        Alert.alert(
          'Success',
          'Password has been reset successfully. You can now login with your new password.',
          [
            {
              text: 'OK',
              onPress: () => {
                // Clear stored email
                AsyncStorage.removeItem('resetPasswordEmail');
                // Reset all states
                resetForgotPasswordFlow();
                setShowForgotPasswordModal(false);
              }
            }
          ]
        );
      } else {
        Alert.alert(
          'Error',
          response.data?.message || 'Failed to reset password. Please try again.'
        );
      }
    } catch (error: any) {
      console.error('Reset Password Error:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || 'Failed to reset password. Please try again.'
      );
    } finally {
      setIsForgotPasswordLoading(false);
    }
  };

  const resetForgotPasswordFlow = () => {
    setForgotPasswordStep('email');
    setForgotPasswordData({ email: '' });
    setResetPasswordData({
      email: '',
      otp: '',
      new_password: '',
      confirm_password: '',
    });
    setForgotPasswordErrors({
      email: '',
      otp: '',
      new_password: '',
      confirm_password: '',
    });
  };

  const handleCloseForgotPassword = () => {
    resetForgotPasswordFlow();
    setShowForgotPasswordModal(false);
  };

  const handleForgotPassword = () => {
    setShowForgotPasswordModal(true);
  };

  const handleSignUp = () => {
    router.push('/Screen/Owner/Register');
  };

  return (
    <>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
      >
        <View style={styles.content}>
          {/* Logo/Header Section */}
          <View style={styles.header}>
            <Image
              source={require('../../../assets/images/logo.jpg')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="App Logo"
            />
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>Sign in to manage your service center</Text>
          </View>

          {/* Login Form */}
          <View style={styles.formContainer}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={[styles.input, errors.email && styles.inputError]}
                placeholder="Enter your email or Mobile"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={credentials.email}
                onChangeText={(text) => handleChange('email', text)}
                accessibilityLabel="Email input"
              />
              {errors.email ? <Text style={styles.errorText}>{errors.email}</Text> : null}
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Password</Text>
              <View style={[styles.passwordInputContainer, errors.password && styles.inputError]}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  value={credentials.password}
                  onChangeText={(text) => handleChange('password', text)}
                  accessibilityLabel="Password input"
                />
                <TouchableOpacity
                  style={styles.showPasswordButton}
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Text style={styles.showPasswordText}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </TouchableOpacity>
              </View>
              {errors.password ? <Text style={styles.errorText}>{errors.password}</Text> : null}
            </View>

            <TouchableOpacity
              style={styles.forgotPasswordButton}
              onPress={handleForgotPassword}
              accessibilityLabel="Forgot password button"
            >
              <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.loginButton, isLoading && styles.disabledButton]}
              onPress={handleLogin}
              disabled={isLoading}
              accessibilityLabel="Sign in button"
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.loginButtonText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Footer/Sign Up Option */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Don't have an account?</Text>
            <TouchableOpacity onPress={handleSignUp}>
              <Text style={styles.signUpText}> Sign Up</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Forgot Password Modal */}
      <Modal
        visible={showForgotPasswordModal}
        animationType="slide"
        transparent={true}
        onRequestClose={handleCloseForgotPassword}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {forgotPasswordStep === 'email' ? 'Forgot Password' : 'Reset Password'}
              </Text>
              <TouchableOpacity onPress={handleCloseForgotPassword}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {forgotPasswordStep === 'email' ? (
                <View style={styles.modalInputContainer}>
                  <Text style={styles.modalLabel}>Email</Text>
                  <TextInput
                    style={[styles.modalInput, forgotPasswordErrors.email && styles.inputError]}
                    placeholder="Enter your email"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={forgotPasswordData.email}
                    onChangeText={(text) => handleForgotPasswordChange('email', text)}
                  />
                  {forgotPasswordErrors.email ? (
                    <Text style={styles.errorText}>{forgotPasswordErrors.email}</Text>
                  ) : null}

                  <TouchableOpacity
                    style={[styles.modalButton, isForgotPasswordLoading && styles.disabledButton]}
                    onPress={handleSendOtp}
                    disabled={isForgotPasswordLoading}
                  >
                    {isForgotPasswordLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.modalButtonText}>Send OTP</Text>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.modalInputContainer}>
                  <Text style={styles.modalLabel}>OTP Code</Text>
                  <TextInput
                    style={[styles.modalInput, forgotPasswordErrors.otp && styles.inputError]}
                    placeholder="Enter OTP sent to your email"
                    keyboardType="number-pad"
                    maxLength={6}
                    value={resetPasswordData.otp}
                    onChangeText={(text) => handleResetPasswordChange('otp', text)}
                  />
                  {forgotPasswordErrors.otp ? (
                    <Text style={styles.errorText}>{forgotPasswordErrors.otp}</Text>
                  ) : null}

                  <Text style={styles.modalLabel}>New Password</Text>
                  <View style={[styles.passwordInputContainer, forgotPasswordErrors.new_password && styles.inputError]}>
                    <TextInput
                      style={[styles.modalInput, { flex: 1 }]}
                      placeholder="Enter new password"
                      secureTextEntry={!showPassword}
                      value={resetPasswordData.new_password}
                      onChangeText={(text) => handleResetPasswordChange('new_password', text)}
                    />
                  </View>
                  {forgotPasswordErrors.new_password ? (
                    <Text style={styles.errorText}>{forgotPasswordErrors.new_password}</Text>
                  ) : null}

                  <Text style={styles.modalLabel}>Confirm Password</Text>
                  <View style={[styles.passwordInputContainer, forgotPasswordErrors.confirm_password && styles.inputError]}>
                    <TextInput
                      style={[styles.modalInput, { flex: 1 }]}
                      placeholder="Confirm new password"
                      secureTextEntry={!showPassword}
                      value={resetPasswordData.confirm_password}
                      onChangeText={(text) => handleResetPasswordChange('confirm_password', text)}
                    />
                  </View>
                  {forgotPasswordErrors.confirm_password ? (
                    <Text style={styles.errorText}>{forgotPasswordErrors.confirm_password}</Text>
                  ) : null}

                  <View style={styles.modalButtonRow}>
                    <TouchableOpacity
                      style={[styles.modalButton, styles.secondaryButton]}
                      onPress={() => setForgotPasswordStep('email')}
                    >
                      <Text style={styles.secondaryButtonText}>Back</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.modalButton, isForgotPasswordLoading && styles.disabledButton]}
                      onPress={handleResetPassword}
                      disabled={isForgotPasswordLoading}
                    >
                      {isForgotPasswordLoading ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text style={styles.modalButtonText}>Reset Password</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a365d',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#718096',
    textAlign: 'center',
  },
  formContainer: {
    marginBottom: 20,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4a5568',
    marginBottom: 8,
  },
  input: {
    padding: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    backgroundColor: '#f8fafc',
  },
  inputError: {
    borderColor: '#e53e3e',
  },
  errorText: {
    color: '#e53e3e',
    fontSize: 12,
    marginTop: 4,
  },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    backgroundColor: '#f8fafc',
  },
  showPasswordButton: {
    padding: 14,
  },
  showPasswordText: {
    color: '#4299e1',
    fontWeight: '600',
  },
  forgotPasswordButton: {
    alignSelf: 'flex-end',
    marginBottom: 24,
  },
  forgotPasswordText: {
    color: '#4299e1',
    fontWeight: '600',
  },
  loginButton: {
    backgroundColor: '#1a365d',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
  },
  disabledButton: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  footerText: {
    color: '#718096',
  },
  signUpText: {
    color: '#1a365d',
    fontWeight: '600',
  },
  // Modal Styles
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    width: '90%',
    maxHeight: '80%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a365d',
  },
  closeButton: {
    fontSize: 18,
    color: '#718096',
  },
  modalBody: {
    padding: 16,
  },
  modalInputContainer: {
    marginBottom: 20,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4a5568',
    marginBottom: 8,
  },
  modalInput: {
    padding: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    marginBottom: 16,
  },
  modalButton: {
    backgroundColor: '#1a365d',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  modalButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  secondaryButton: {
    backgroundColor: '#e2e8f0',
    flex: 1,
    marginRight: 8,
  },
  secondaryButtonText: {
    color: '#4a5568',
    fontSize: 16,
    fontWeight: '600',
  },
});