import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { getProfile, updateProfile } from '../api/Services/AuthService';
import { deleteStaff, SMSperiod } from '../api/Services/management';
import { ExtractToken } from '../api/Services/TokenExtract';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_MARGIN = 16;
const CARD_WIDTH = SCREEN_WIDTH - (CARD_MARGIN * 2);

export default function Profile() {
  const [staffMembers, setStaffMembers] = useState([]);
  const [isConfirmModalVisible, setConfirmModalVisible] = useState(false);
  const [isReminderModalVisible, setReminderModalVisible] = useState(false);
  const [isDeleteModalVisible, setDeleteModalVisible] = useState(false);
  const [isKmReminderModalVisible, setKmReminderModalVisible] = useState(false);
  const [isEditModalVisible, setEditModalVisible] = useState(false);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [staffToDelete, setStaffToDelete] = useState(null);
  const [isDeletingStaff, setIsDeletingStaff] = useState(false);
  const [role, setRole] = useState(null);
  const [userData, setUserData] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    rating: 0,
    servicesCompleted: 0,
  });
  const [editData, setEditData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
  });
  const [emailError, setEmailError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [loading, setLoading] = useState(true);
  const [currentLanguage, setCurrentLanguage] = useState('english');
  const [reminderSettings, setReminderSettings] = useState({
    private: '3',
    taxi: '1',
  });
  const [nextKilometer, setNextKilometer] = useState('');
  const [tempKmInput, setTempKmInput] = useState('');

  // Translations
  const translations = {
    english: {
      profile: "Profile",
      services: "services",
      staffManagement: "Staff Management",
      ok: "OK",
      error: "Alert",
      notProvided: "Not provided",
      loadingProfile: "Loading profile data...",
      authenticationError: "Authentication required. Please login again.",
      reminderPeriod: "Reminder Period",
      reminderSettings: "Reminder Settings",
      privateVehicles: "Private Vehicles",
      taxiVehicles: "Taxi Vehicles",
      months: "months",
      saveSettings: "Save Settings",
      settingsSaved: "Settings Saved",
      settingsSavedMessage: "Reminder settings have been updated successfully",
      deleteStaff: "Delete Staff",
      confirmDelete: "Confirm Delete",
      deleteStaffConfirm: "Are you sure you want to delete this staff member?",
      deleteStaffWarning: "This action cannot be undone.",
      cancel: "Cancel",
      delete: "Delete",
      staffDeletedSuccess: "Staff Deleted Successfully!",
      staffDeletedMessage: "The staff member has been removed from your team.",
      failedDeleteStaff: "Failed to delete staff member",
      cannotDeleteAdmin: "Cannot delete service center admin",
      kmReminder: "KM Reminder",
      setKmReminder: "Set Next KM",
      nextKmAlignment: "Next KM Alignment",
      enterNextKm: "Enter next kilometer (e.g., 300, 500, 1000)",
      saveKmReminder: "Save KM Reminder",
      kmReminderSaved: "KM Reminder Saved!",
      kmReminderSavedMessage: "Next kilometer reminder has been set successfully.",
      currentKmReminder: "Current: ",
      enterValidKm: "Please enter a valid kilometer value",
      editProfile: "Edit Profile",
      saveChanges: "Save Changes",
      updateSuccess: "Profile Updated Successfully!",
      updateMessage: "Your profile has been updated.",
      enterShopName: "Enter shop name",
      enterEmail: "Enter email",
      enterPhone: "Enter phone number",
      enterAddress: "Enter address",
      invalidEmail: "Please enter a valid email address",
      invalidPhone: "Please enter a valid 10-digit phone number",
      address: "Address",
      email: "Email",
      phoneNumber: "Phone Number",
      shopName: "Shop Name",
      noStaff: "No staff members yet",
    },
    hindi: {
      profile: "प्रोफाइल",
      services: "सेवाएं",
      staffManagement: "स्टाफ प्रबंधन",
      ok: "ठीक है",
      error: "त्रुटि",
      notProvided: "प्रदान नहीं किया गया",
      loadingProfile: "प्रोफाइल डेटा लोड हो रहा है...",
      authenticationError: "प्रमाणीकरण आवश्यक है। कृपया फिर से लॉगिन करें।",
      reminderPeriod: "अनुस्मारक अवधि",
      reminderSettings: "अनुस्मारक सेटिंग्स",
      privateVehicles: "निजी वाहन",
      taxiVehicles: "टैक्सी वाहन",
      months: "महीने",
      saveSettings: "सेटिंग्स सहेजें",
      settingsSaved: "सेटिंग्स सहेजे गए",
      settingsSavedMessage: "अनुस्मारक सेटिंग्स सफलतापूर्वक अपडेट की गई हैं",
      deleteStaff: "स्टाफ हटाएं",
      confirmDelete: "हटाने की पुष्टि करें",
      deleteStaffConfirm: "क्या आप वाकई इस स्टाफ सदस्य को हटाना चाहते हैं?",
      deleteStaffWarning: "यह क्रिया पूर्ववत नहीं की जा सकती।",
      cancel: "रद्द करें",
      delete: "हटाएं",
      staffDeletedSuccess: "स्टाफ सफलतापूर्वक हटा दिया गया!",
      staffDeletedMessage: "स्टाफ सदस्य को आपकी टीम से हटा दिया गया है।",
      failedDeleteStaff: "स्टाफ सदस्य हटाने में विफल",
      cannotDeleteAdmin: "सेवा केंद्र व्यवस्थापक को हटाया नहीं जा सकता",
      kmReminder: "किलोमीटर अनुस्मारक",
      setKmReminder: "अगला किमी सेट करें",
      nextKmAlignment: "अगला किमी संरेखण",
      enterNextKm: "अगला किलोमीटर दर्ज करें (जैसे 300, 500, 1000)",
      saveKmReminder: "किमी अनुस्मारक सहेजें",
      kmReminderSaved: "किमी अनुस्मारक सहेजा गया!",
      kmReminderSavedMessage: "अगला किलोमीटर अनुस्मारक सफलतापूर्वक सेट किया गया।",
      currentKmReminder: "वर्तमान: ",
      enterValidKm: "कृपया एक वैध किलोमीटर मान दर्ज करें",
      editProfile: "प्रोफाइल संपादित करें",
      saveChanges: "परिवर्तन सहेजें",
      updateSuccess: "प्रोफाइल सफलतापूर्वक अपडेट की गई!",
      updateMessage: "आपकी प्रोफाइल अपडेट की गई है।",
      enterShopName: "दुकान का नाम दर्ज करें",
      enterEmail: "ईमेल दर्ज करें",
      enterPhone: "फोन नंबर दर्ज करें",
      enterAddress: "पता दर्ज करें",
      invalidEmail: "कृपया एक वैध ईमेल पता दर्ज करें",
      invalidPhone: "कृपया एक वैध 10-अंकीय फोन नंबर दर्ज करें",
      address: "पता",
      email: "ईमेल",
      phoneNumber: "फोन नंबर",
      shopName: "दुकान का नाम",
      noStaff: "अभी तक कोई स्टाफ सदस्य नहीं",
    }
  };

  const t = (key) => translations[currentLanguage][key] || key;

  const loadKmReminder = async () => {
    try {
      const savedKm = await AsyncStorage.getItem('service_interval');
      if (savedKm) setNextKilometer(savedKm);
    } catch (error) {
      console.log('Error loading KM reminder:', error);
    }
  };

  const saveKmReminder = async (kmValue) => {
    try {
      await AsyncStorage.setItem('service_interval', kmValue);
      setNextKilometer(kmValue);
    } catch (error) {
      console.log('Error saving KM reminder:', error);
      Alert.alert(t('error'), 'Failed to save KM reminder');
    }
  };

  const handleSaveKmReminder = async () => {
    const trimmedKm = tempKmInput.trim();
    if (!trimmedKm || isNaN(trimmedKm) || parseInt(trimmedKm) <= 0) {
      Alert.alert(t('error'), t('enterValidKm'));
      return;
    }
    await saveKmReminder(trimmedKm);
    setKmReminderModalVisible(false);
    setTempKmInput('');
    Alert.alert(t('kmReminderSaved'), t('kmReminderSavedMessage'), [{ text: t('ok') }]);
  };

  const loadLanguagePreference = async () => {
    try {
      const savedLanguage = await AsyncStorage.getItem('appLanguage');
      if (savedLanguage) setCurrentLanguage(savedLanguage);
    } catch (error) {
      console.log('Error loading language preference:', error);
    }
  };

  const fetchUserProfile = useCallback(async () => {
    try {
      setLoading(true);
      await loadLanguagePreference();
      await loadKmReminder();

      const tokenData = await ExtractToken();
      setRole(tokenData?.role || null);

      if (tokenData?.id) {
        const profileData = await getProfile(tokenData.id);
        setUserData({
          name: profileData?.name || "My Wheel Service",
          email: profileData?.email || "",
          phone: profileData?.phone || "",
          location: profileData?.address || "",
          rating: profileData?.rating || 4.5,
          servicesCompleted: profileData?.servicesCompleted || 0,
        });

        setEditData({
          name: profileData?.name || "My Wheel Service",
          email: profileData?.email || "",
          phone: profileData?.phone || "",
          address: profileData?.address || "",
        });

        if (profileData?.all_users && Array.isArray(profileData.all_users)) {
          const staffOnly = profileData.all_users.filter(user => user.role === 'staff');
          setStaffMembers(staffOnly);
        }

        if (profileData?.sms_frequency_for_private_vehicles || profileData?.sms_frequency_for_transport_vehicles) {
          setReminderSettings({
            private: profileData.sms_frequency_for_private_vehicles?.toString() || '3',
            taxi: profileData.sms_frequency_for_transport_vehicles?.toString() || '1'
          });
        }
      }
    } catch (error) {
      console.log('Error fetching profile:', error);
      Alert.alert(t('error'), 'Failed to load profile data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUserProfile();
  }, [fetchUserProfile]);

  const validateEditInput = () => {
    setEmailError('');
    setPhoneError('');
    let isValid = true;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editData.email)) {
      setEmailError(t('invalidEmail'));
      isValid = false;
    }

    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(editData.phone)) {
      setPhoneError(t('invalidPhone'));
      isValid = false;
    }

    if (!editData.name.trim()) {
      Alert.alert(t('error'), 'Please enter shop name');
      isValid = false;
    }

    return isValid;
  };

  const handleUpdateProfile = async () => {
    if (!validateEditInput()) return;

    setIsUpdatingProfile(true);
    try {
      const tokenData = await ExtractToken();
      if (!tokenData) throw new Error(t('authenticationError'));

      const updatePayload = {
        name: editData.name.trim(),
        email: editData.email.trim(),
        phone: editData.phone.trim(),
        address: editData.address.trim(),
      };

      const response = await updateProfile(tokenData.id, updatePayload);

      if (response && (response.success === true || response.status === 200 || response.data)) {
        setEditModalVisible(false);
        setUserData(prev => ({
          ...prev,
          name: updatePayload.name,
          email: updatePayload.email,
          phone: updatePayload.phone,
          location: updatePayload.address,
        }));
        Alert.alert(t('updateSuccess'), t('updateMessage'), [{ text: t('ok') }]);
      } else {
        throw new Error(response?.message || 'Failed to update profile');
      }
    } catch (error) {
      console.log('Update profile error:', error);
      let errorMessage = 'Failed to update profile';
      if (error.message) errorMessage = error.message;
      else if (error.response?.data?.message) errorMessage = error.response.data.message;
      else if (error.response?.data?.error) errorMessage = error.response.data.error;
      Alert.alert(t('error'), errorMessage);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const openEditModal = () => {
    setEditData({
      name: userData.name,
      email: userData.email,
      phone: userData.phone,
      address: userData.location,
    });
    setEmailError('');
    setPhoneError('');
    setEditModalVisible(true);
  };

  const handleSaveReminderSettings = async () => {
    try {
      const tokenData = await ExtractToken();
      if (!tokenData) throw new Error(t('authenticationError'));

      const reminderData = {
        sms_frequency_for_private_vehicles: parseInt(reminderSettings.private),
        sms_frequency_for_transport_vehicles: parseInt(reminderSettings.taxi)
      };

      const response = await SMSperiod(reminderData);

      if (response && (response.status === 200)) {
        setReminderModalVisible(false);
        Alert.alert(t('settingsSaved'), t('settingsSavedMessage'));
      } else {
        throw new Error(response?.message || 'Failed to save reminder settings');
      }
    } catch (error) {
      console.log('Save reminder settings error:', error);
      let errorMessage = 'Failed to save reminder settings';
      if (error.message) errorMessage = error.message;
      else if (error.response?.data?.message) errorMessage = error.response.data.message;
      else if (error.response?.data?.error) errorMessage = error.response.data.error;
      Alert.alert(t('error'), errorMessage);
    }
  };

  const confirmDeleteStaff = (staff) => {
    if (staff.role === 'centeradmin') {
      Alert.alert(t('error'), t('cannotDeleteAdmin'));
      return;
    }
    setStaffToDelete(staff);
    setDeleteModalVisible(true);
  };

  const handleDeleteStaff = async () => {
    if (!staffToDelete) return;

    setIsDeletingStaff(true);
    try {
      const tokenData = await ExtractToken();
      if (!tokenData) throw new Error(t('authenticationError'));

      const response = await deleteStaff(staffToDelete.id);

      if (response && (response.status === 200)) {
        setStaffMembers(prevStaff => prevStaff.filter(staff => staff.id !== staffToDelete.id));
        setDeleteModalVisible(false);
        setStaffToDelete(null);
        Alert.alert(t('staffDeletedSuccess'), t('staffDeletedMessage'));
      } else {
        throw new Error(response?.message || t('failedDeleteStaff'));
      }
    } catch (error) {
      console.log('Delete staff error:', error);
      let errorMessage = t('failedDeleteStaff');
      if (error.message) errorMessage = error.message;
      else if (error.response?.data?.message) errorMessage = error.response.data.message;
      else if (error.response?.data?.error) errorMessage = error.response.data.error;
      Alert.alert(t('error'), errorMessage);
    } finally {
      setIsDeletingStaff(false);
    }
  };

  const openKmReminderModal = () => {
    setTempKmInput(nextKilometer);
    setKmReminderModalVisible(true);
  };

  const handleLogout = async () => {
    Alert.alert(
      t("logout") || "Log Out",
      t("logoutConfirm") || "Are you sure you want to log out?",
      [
        {
          text: t("cancel") || "Cancel",
          style: "cancel"
        },
        { 
          text: t("logout") || "Log Out", 
          onPress: async () => {
            try {
              await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
              router.replace('/Screen/Owner/Login');
            } catch (error) {
              console.log('Logout error:', error);
              Alert.alert(t("error") || "Error", "Failed to log out. Please try again.");
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>{t('loadingProfile')}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header Card */}
        <View style={styles.profileHeaderCard}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatarGradient}>
              <MaterialIcons name="store" size={44} color="#0052cc" />
            </View>
          </View>
          
          <Text style={styles.shopName} numberOfLines={2}>
            {userData.name}
          </Text>
          
          <TouchableOpacity
            style={styles.editProfileButton}
            onPress={openEditModal}
            activeOpacity={0.7}
          >
            <MaterialIcons name="edit" size={16} color="#0052cc" />
            <Text style={styles.editProfileButtonText}>{t('editProfile')}</Text>
          </TouchableOpacity>

          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <MaterialIcons name="star" size={20} color="#fbbf24" />
              <Text style={styles.statValue}>{userData.rating}</Text>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <MaterialIcons name="check-circle" size={20} color="#10b981" />
              <Text style={styles.statValue}>{userData.servicesCompleted}</Text>
              <Text style={styles.statLabel}>{t('services')}</Text>
            </View>
          </View>
        </View>

        {/* Contact Details Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="card-outline" size={22} color="#0052cc" />
            <Text style={styles.sectionTitle}>Contact Details</Text>
          </View>

          <View style={styles.detailItem}>
            <View style={styles.iconCircle}>
              <MaterialIcons name="email" size={20} color="#0052cc" />
            </View>
            <View style={styles.detailTextContainer}>
              <Text style={styles.detailLabel}>Email</Text>
              <Text style={styles.detailText} numberOfLines={1}>
                {userData.email || t('notProvided')}
              </Text>
            </View>
          </View>

          <View style={styles.detailItem}>
            <View style={styles.iconCircle}>
              <MaterialIcons name="phone" size={20} color="#10b981" />
            </View>
            <View style={styles.detailTextContainer}>
              <Text style={styles.detailLabel}>Phone</Text>
              <Text style={styles.detailText}>
                {userData.phone || t('notProvided')}
              </Text>
            </View>
          </View>

          <View style={styles.detailItem}>
            <View style={styles.iconCircle}>
              <MaterialIcons name="location-on" size={20} color="#f59e0b" />
            </View>
            <View style={styles.detailTextContainer}>
              <Text style={styles.detailLabel}>Address</Text>
              <Text style={styles.detailText} numberOfLines={2}>
                {userData.location || t('notProvided')}
              </Text>
            </View>
          </View>
        </View>

        {/* Quick Actions Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="flash-outline" size={22} color="#0052cc" />
            <Text style={styles.sectionTitle}>Quick Actions</Text>
          </View>

          <View style={styles.actionGrid}>
            <TouchableOpacity
              style={[styles.actionCard, styles.primaryAction]}
              onPress={() => setReminderModalVisible(true)}
              activeOpacity={0.7}
            >
              <View style={styles.actionIconContainer}>
                <Ionicons name="notifications" size={26} color="#ffffff" />
              </View>
              <Text style={styles.actionTitle}>{t('reminderPeriod')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, styles.successAction]}
              onPress={openKmReminderModal}
              activeOpacity={0.7}
            >
              <View style={styles.actionIconContainer}>
                <Ionicons name="speedometer" size={26} color="#ffffff" />
              </View>
              <Text style={styles.actionTitle}>{t('setKmReminder')}</Text>
              {nextKilometer && (
                <Text style={styles.actionSubtitle}>{nextKilometer} KM</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* App Language Quick Toggle */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="language-outline" size={22} color="#0052cc" />
            <Text style={styles.sectionTitle}>Language / भाषा</Text>
          </View>

          <View style={styles.languageToggleContainer}>
            <TouchableOpacity
              style={[
                styles.languageToggleButton,
                currentLanguage === 'english' && styles.languageToggleButtonActive
              ]}
              onPress={async () => {
                await AsyncStorage.setItem('appLanguage', 'english');
                setCurrentLanguage('english');
              }}
              activeOpacity={0.7}
            >
              <Ionicons
                name="radio-button-on"
                size={18}
                color={currentLanguage === 'english' ? '#0052cc' : '#94a3b8'}
              />
              <Text
                style={[
                  styles.languageToggleLabel,
                  currentLanguage === 'english' && styles.languageToggleLabelActive
                ]}
              >
                English
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.languageToggleButton,
                currentLanguage === 'hindi' && styles.languageToggleButtonActive
              ]}
              onPress={async () => {
                await AsyncStorage.setItem('appLanguage', 'hindi');
                setCurrentLanguage('hindi');
              }}
              activeOpacity={0.7}
            >
              <Ionicons
                name="radio-button-on"
                size={18}
                color={currentLanguage === 'hindi' ? '#0052cc' : '#94a3b8'}
              />
              <Text
                style={[
                  styles.languageToggleLabel,
                  currentLanguage === 'hindi' && styles.languageToggleLabelActive
                ]}
              >
                हिंदी (Hindi)
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Staff Management Section */}
        {role === 'centeradmin' && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="people-outline" size={22} color="#0052cc" />
              <Text style={styles.sectionTitle}>{t('staffManagement')}</Text>
            </View>

            {staffMembers.length > 0 ? (
              staffMembers.map((staff) => (
                <View key={staff.id} style={styles.staffCard}>
                  <View style={styles.staffAvatar}>
                    <Text style={styles.staffAvatarText}>
                      {staff.name ? staff.name.charAt(0).toUpperCase() : staff.email.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.staffInfo}>
                    <Text style={styles.staffEmail} numberOfLines={1}>
                      {staff.name || staff.email}
                    </Text>
                    <View style={styles.staffDetails}>
                      <MaterialIcons name="phone" size={14} color="#64748b" />
                      <Text style={styles.staffDetailText} numberOfLines={1}>
                        {staff.phone || 'N/A'}
                      </Text>
                    </View>
                    <View style={styles.roleBadge}>
                      <Text style={styles.roleBadgeText}>Technician</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => confirmDeleteStaff(staff)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="trash-outline" size={20} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="people" size={40} color="#cbd5e1" />
                <Text style={styles.emptyStateText}>{t('noStaff')}</Text>
              </View>
            )}
          </View>
        )}

        {/* Premium Logout Sign Out Button */}
        <TouchableOpacity
          style={styles.premiumLogoutButton}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={20} color="#ef4444" style={{ marginRight: 8 }} />
          <Text style={styles.premiumLogoutButtonText}>{t('logout') || 'Sign Out'}</Text>
        </TouchableOpacity>
      </ScrollView>
              
      {/* Edit Profile Modal */}
      <Modal
        visible={isEditModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('editProfile')}</Text>
              <TouchableOpacity
                onPress={() => setEditModalVisible(false)}
                style={styles.closeButton}
                activeOpacity={0.7}
              >
                <MaterialIcons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>{t('shopName')}</Text>
                <TextInput
                  style={styles.input}
                  value={editData.name}
                  onChangeText={(text) => setEditData({...editData, name: text})}
                  placeholder={t('enterShopName')}
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>{t('email')}</Text>
                <TextInput
                  style={[styles.input, emailError && styles.inputError]}
                  value={editData.email}
                  onChangeText={(text) => {
                    setEditData({...editData, email: text});
                    setEmailError('');
                  }}
                  placeholder={t('enterEmail')}
                  placeholderTextColor="#94a3b8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>{t('phoneNumber')}</Text>
                <TextInput
                  style={[styles.input, phoneError && styles.inputError]}
                  value={editData.phone}
                  onChangeText={(text) => {
                    setEditData({...editData, phone: text});
                    setPhoneError('');
                  }}
                  placeholder={t('enterPhone')}
                  placeholderTextColor="#94a3b8"
                  keyboardType="phone-pad"
                  maxLength={10}
                />
                {phoneError ? <Text style={styles.errorText}>{phoneError}</Text> : null}
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>{t('address')}</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={editData.address}
                  onChangeText={(text) => setEditData({...editData, address: text})}
                  placeholder={t('enterAddress')}
                  placeholderTextColor="#94a3b8"
                  multiline={true}
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelModalButton]}
                onPress={() => setEditModalVisible(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelModalButtonText}>{t('cancel')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.saveModalButton, isUpdatingProfile && styles.disabledButton]}
                onPress={handleUpdateProfile}
                disabled={isUpdatingProfile}
                activeOpacity={0.7}
              >
                {isUpdatingProfile ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.saveModalButtonText}>{t('saveChanges')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Reminder Settings Modal */}
      <Modal
        visible={isReminderModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setReminderModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('reminderSettings')}</Text>
              <TouchableOpacity
                onPress={() => setReminderModalVisible(false)}
                style={styles.closeButton}
                activeOpacity={0.7}
              >
                <MaterialIcons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.reminderSection}>
                <Text style={styles.reminderLabel}>{t('privateVehicles')}</Text>
                <View style={styles.chipContainer}>
                  {['3', '6', '9', '12'].map((month) => (
                    <TouchableOpacity
                      key={month}
                      style={[
                        styles.chip,
                        reminderSettings.private === month && styles.chipSelected
                      ]}
                      onPress={() => setReminderSettings({...reminderSettings, private: month})}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.chipText,
                        reminderSettings.private === month && styles.chipTextSelected
                      ]}>
                        {month} {t('months')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.reminderSection}>
                <Text style={styles.reminderLabel}>{t('taxiVehicles')}</Text>
                <View style={styles.chipContainer}>
                  {['1', '3', '6', '9', '12'].map((month) => (
                    <TouchableOpacity
                      key={month}
                      style={[
                        styles.chip,
                        reminderSettings.taxi === month && styles.chipSelected
                      ]}
                      onPress={() => setReminderSettings({...reminderSettings, taxi: month})}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.chipText,
                        reminderSettings.taxi === month && styles.chipTextSelected
                      ]}>
                        {month} {t('months')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.fullWidthButton]}
                onPress={handleSaveReminderSettings}
                activeOpacity={0.7}
              >
                <Text style={styles.saveModalButtonText}>{t('saveSettings')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* KM Reminder Modal */}
      <Modal
        visible={isKmReminderModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setKmReminderModalVisible(false);
          setTempKmInput('');
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('nextKmAlignment')}</Text>
              <TouchableOpacity
                onPress={() => {
                  setKmReminderModalVisible(false);
                  setTempKmInput('');
                }}
                style={styles.closeButton}
                activeOpacity={0.7}
              >
                <MaterialIcons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalContent}>
              {nextKilometer && (
                <View style={styles.currentKmBadge}>
                  <MaterialIcons name="speed" size={20} color="#10b981" />
                  <Text style={styles.currentKmText}>
                    {t('currentKmReminder')}{nextKilometer} KM
                  </Text>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>{t('enterNextKm')}</Text>
                <TextInput
                  style={styles.input}
                  value={tempKmInput}
                  onChangeText={setTempKmInput}
                  placeholder="e.g., 300, 500, 1000"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.fullWidthButton]}
                onPress={handleSaveKmReminder}
                activeOpacity={0.7}
              >
                <Text style={styles.saveModalButtonText}>{t('saveKmReminder')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={isDeleteModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => {
          setDeleteModalVisible(false);
          setStaffToDelete(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModalContainer}>
            <View style={styles.warningIconContainer}>
              <MaterialIcons name="warning" size={64} color="#f59e0b" />
            </View>

            <Text style={styles.confirmTitle}>{t('confirmDelete')}</Text>
            <Text style={styles.confirmMessage}>
              {t('deleteStaffConfirm')}
            </Text>
            {staffToDelete && (
              <Text style={styles.staffEmailHighlight}>{staffToDelete.email}</Text>
            )}
            <Text style={styles.warningMessage}>{t('deleteStaffWarning')}</Text>

            <View style={styles.confirmButtonRow}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelModalButton]}
                onPress={() => {
                  setDeleteModalVisible(false);
                  setStaffToDelete(null);
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelModalButtonText}>{t('cancel')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.deleteModalButton, isDeletingStaff && styles.disabledButton]}
                onPress={handleDeleteStaff}
                disabled={isDeletingStaff}
                activeOpacity={0.7}
              >
                {isDeletingStaff ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.deleteModalButtonText}>{t('delete')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#64748b',
    fontWeight: '500',
  },

  // Profile Header Card
  profileHeaderCard: {
    backgroundColor: '#ffffff',
    margin: CARD_MARGIN,
    marginTop: 8,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatarGradient: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#e6f0ff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#0052cc',
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  shopName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  editProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e6f0ff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 20,
  },
  editProfileButtonText: {
    fontSize: 14,
    color: '#0052cc',
    marginLeft: 6,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 16,
    width: '100%',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#e2e8f0',
  },

  // Section Card
  sectionCard: {
    backgroundColor: '#ffffff',
    margin: CARD_MARGIN,
    marginTop: 0,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginLeft: 10,
  },

  // Detail Items
  detailItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  detailTextContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  detailLabel: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 4,
    fontWeight: '500',
  },
  detailText: {
    fontSize: 15,
    color: '#0f172a',
    fontWeight: '500',
  },

  // Action Grid
  actionGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    minHeight: 120,
    justifyContent: 'center',
  },
  primaryAction: {
    backgroundColor: '#2563eb',
  },
  successAction: {
    backgroundColor: '#10b981',
  },
  actionIconContainer: {
    marginBottom: 12,
  },
  actionTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
  },
  actionSubtitle: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
    opacity: 0.9,
  },

  // Staff Card
  staffCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  staffAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#dbeafe',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  staffAvatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2563eb',
  },
  staffInfo: {
    flex: 1,
  },
  staffEmail: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 6,
  },
  staffDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  staffDetailText: {
    fontSize: 13,
    color: '#64748b',
    marginLeft: 6,
    flex: 1,
  },
  roleBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  roleBadgeText: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '600',
  },
  deleteButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fef2f2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 15,
    color: '#94a3b8',
    marginTop: 16,
    fontWeight: '500',
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    padding: 20,
    maxHeight: 400,
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 12,
  },

  // Input Styles
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    backgroundColor: '#f8fafc',
    color: '#0f172a',
  },
  textArea: {
    minHeight: 100,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: '#ef4444',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 13,
    marginTop: 6,
    fontWeight: '500',
  },

  // Button Styles
  modalButton: {
    flex: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  fullWidthButton: {
    flex: 1,
  },
  saveModalButton: {
    backgroundColor: '#2563eb',
  },
  saveModalButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelModalButton: {
    backgroundColor: '#f1f5f9',
  },
  cancelModalButtonText: {
    color: '#475569',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteModalButton: {
    backgroundColor: '#ef4444',
  },
  deleteModalButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.6,
  },

  // Reminder Settings
  reminderSection: {
    marginBottom: 24,
  },
  reminderLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 12,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  chipSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  chipTextSelected: {
    color: '#2563eb',
  },

  // KM Reminder
  currentKmBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
  },
  currentKmText: {
    fontSize: 14,
    color: '#10b981',
    fontWeight: '600',
    marginLeft: 8,
  },

  // Confirm Modal
  confirmModalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 28,
    margin: 20,
    alignItems: 'center',
  },
  warningIconContainer: {
    marginBottom: 20,
  },
  confirmTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 12,
    textAlign: 'center',
  },
  confirmMessage: {
    fontSize: 15,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 22,
  },
  staffEmailHighlight: {
    fontSize: 15,
    color: '#2563eb',
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  warningMessage: {
    fontSize: 14,
    color: '#ef4444',
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 24,
  },
  confirmButtonRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  languageToggleContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  languageToggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
  },
  languageToggleButtonActive: {
    borderColor: '#0052cc',
    backgroundColor: '#f5f9ff',
  },
  languageToggleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
  },
  languageToggleLabelActive: {
    color: '#0052cc',
    fontWeight: '700',
  },
  premiumLogoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ef4444',
    borderRadius: 16,
    padding: 16,
    margin: CARD_MARGIN,
    marginTop: 12,
    marginBottom: 40,
    backgroundColor: '#fffdfd',
  },
  premiumLogoutButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ef4444',
  },
});