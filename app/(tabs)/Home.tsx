import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Keyboard,
  Linking,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { getProfile } from '../api/Services/AuthService';
import { Dashboard, dashBoardMonthly, getCustomer, getCustomerVehicles, getVehicle, upcommingServices } from '../api/Services/management';
import { ExtractToken } from '../api/Services/TokenExtract';
import { translations } from '../Languge/Languages';
import Banner from '../Screen/Component/Banner';
import SideBar from '../Screen/Component/SideBar';
import AddVehicle from '../Screen/Owner/AddVehicle';
import CustomerAdd from '../Screen/Owner/CustomerAdd';
import { styles } from '../Style/Home';

const { width } = Dimensions.get('window');

interface UserData {
  id?: string;
  name?: string;
  phone?: string;
  is_trial_active?: boolean;
  is_subscription_active?: boolean;
  can_access_service?: boolean;
  trial_ends_at?: string;
  subscription_valid_until?: string;
  service_center_name?: string;
}

interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string;
  service_center: number;
  service_center_name: string;
  vehicle_count: number;
  date_added: string;
  date_updated: string;
  vehicles?: CustomerVehicle[];
}

interface CustomerVehicle {
  id: number;
  vehicle_number: string;
  vehicle_model: number;
  vehicle_display_name: string;
}

interface Vehicle {
  id: number;
  customer: number;
  customer_name: string;
  customer_phone: string;
  vehicle_type: number;
  vehicle_type_name: string;
  brand_name: string;
  service_center: number;
  service_center_name: string;
  vehicle_model: number;
  vehicle_number: string;
  transport_type: string;
  last_service_date: string | null;
  last_service_info: any;
  next_service_due: any;
  date_added: string;
  date_updated: string;
}

interface DashboardData {
  total_services: number;
  total_revenue: number;
  service_types: Array<{
    service_type: string;
    count: number;
  }>;
}

interface UpcomingService {
  id: number;
  customer_name?: string;
  service_type?: string;
  scheduled_date?: string;
  [key: string]: any;
}

export default function Home() {
  const scrollY = useRef(new Animated.Value(0)).current;
  const searchBarTranslateY = useRef(new Animated.Value(0)).current;
  const [refreshing, setRefreshing] = useState(false);
  const [userData, setUserData] = useState<UserData>({});
  const [isLoading, setIsLoading] = useState(true);
  const [recentCustomers, setRecentCustomers] = useState<Customer[]>([]);
  const [customersLoading, setCustomersLoading] = useState(true);
  const [role, setRole] = useState<string | null>(null);
  const [currentLanguage, setCurrentLanguage] = useState('english');
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    total_services: 0,
    total_revenue: 0,
    service_types: [],
  });
  const [upcomingServicesData, setUpcomingServicesData] = useState<UpcomingService[]>([]);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [showAddVehicleModal, setShowAddVehicleModal] = useState(false);
  const [selectedCustomerForVehicle, setSelectedCustomerForVehicle] = useState<Customer | null>(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [filteredRecentCustomers, setFilteredRecentCustomers] = useState<Customer[]>([]);
  const [expandedCustomerId, setExpandedCustomerId] = useState<number | null>(null);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerVehicles, setCustomerVehicles] = useState<CustomerVehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [isSearchingByVehicle, setIsSearchingByVehicle] = useState(false);
  const [vehicleSearchResults, setVehicleSearchResults] = useState<Customer[]>([]);
  const [showRecentCustomers, setShowRecentCustomers] = useState(false);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  const t = (key: string) => {
    return translations[currentLanguage][key] || key;
  };

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      'keyboardDidShow',
      () => {
        setKeyboardVisible(true);
        Animated.timing(searchBarTranslateY, {
          toValue: 80,
          duration: 300,
          useNativeDriver: true,
        }).start();
      }
    );
    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => {
        setKeyboardVisible(false);
        Animated.timing(searchBarTranslateY, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }).start();
      }
    );

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, [searchBarTranslateY]);

  const loadLanguagePreference = async () => {
    try {
      const savedLanguage = await AsyncStorage.getItem('appLanguage');
      if (savedLanguage) {
        setCurrentLanguage(savedLanguage);
      }
    } catch (error) {
      alert('Failed to load language preference');
    }
  };

  const searchByVehicleNumber = async (vehicleNumber: string) => {
    try {
      const response = await getVehicle();
      if (response && Array.isArray(response)) {
        const filteredVehicles = response.filter((vehicle) =>
          vehicle.vehicle_number.toLowerCase().includes(vehicleNumber.toLowerCase())
        );

        const customerIds = new Set();
        const customerVehiclesMap = new Map();

        filteredVehicles.forEach((vehicle) => {
          customerIds.add(vehicle.customer);
          if (!customerVehiclesMap.has(vehicle.customer)) {
            customerVehiclesMap.set(vehicle.customer, []);
          }
          customerVehiclesMap.get(vehicle.customer).push(vehicle);
        });

        const customersResponse = await getCustomer();
        if (customersResponse && Array.isArray(customersResponse)) {
          const filteredCustomers = customersResponse.filter(
            (customer) => customerIds.has(customer.id) || customer.phone.includes(vehicleNumber)
          );

          return filteredCustomers.map((customer) => ({
            ...customer,
            vehicles: customerVehiclesMap.get(customer.id) || [],
          }));
        }
      }
      return [];
    } catch (error) {
      console.log('Error searching by vehicle number:', error);
      return [];
    }
  };

  const fetchCustomerVehicles = async (customerId: number) => {
    try {
      setVehiclesLoading(true);
      const response = await getCustomerVehicles(customerId);
      if (response && Array.isArray(response)) {
        setCustomerVehicles(response);
        setRecentCustomers((prevCustomers) =>
          prevCustomers.map((customer) =>
            customer.id === customerId ? { ...customer, vehicles: response } : customer
          )
        );
      }
    } catch (error) {
      console.log('Error fetching customer vehicles:', error);
      setCustomerVehicles([]);
    } finally {
      setVehiclesLoading(false);
    }
  };

  const handleNextForCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    fetchCustomerVehicles(customer.id);
  };

  const handleBackToCustomerList = () => {
    setSelectedCustomer(null);
    setCustomerVehicles([]);
    setExpandedCustomerId(null);
  };

  const handleVehicleSearch = async (vehicleNumber: string) => {
    try {
      if (vehicleNumber.length < 3) {
        setVehicleSearchResults([]);
        return;
      }

      const response = await searchByVehicleNumber(vehicleNumber);
      if (response && Array.isArray(response)) {
        setVehicleSearchResults(response);
      } else {
        setVehicleSearchResults([]);
      }
    } catch (error) {
      console.log('Error searching by vehicle number:', error);
      setVehicleSearchResults([]);
    }
  };

  useEffect(() => {
    if (customerSearchQuery) {
      setShowRecentCustomers(true);
      if (isSearchingByVehicle) {
        handleVehicleSearch(customerSearchQuery);
      } else {
        const filtered = recentCustomers.filter(
          (customer) =>
            customer.phone.includes(customerSearchQuery) ||
            customer.name.toLowerCase().includes(customerSearchQuery.toLowerCase())
        );
        setFilteredRecentCustomers(filtered);
      }
    } else {
      setShowRecentCustomers(false);
      setFilteredRecentCustomers([]);
      setVehicleSearchResults([]);
      setShowAddCustomer(false);
    }
  }, [customerSearchQuery, recentCustomers, isSearchingByVehicle]);

  const getDisplayCustomers = () => {
    if (customerSearchQuery && isSearchingByVehicle) {
      return vehicleSearchResults;
    }
    return filteredRecentCustomers;
  };

  const displayCustomers = getDisplayCustomers();

  const handleCall = useCallback((phoneNumber: string) => {
    Linking.openURL(`tel:${phoneNumber}`);
  }, []);

  const handleAddVehicleForCustomer = (customer: Customer) => {
    setSelectedCustomerForVehicle(customer);
    setShowAddVehicleModal(true);
  };

  const handleVehicleAdded = (vehicleData: any) => {
    setShowAddVehicleModal(false);
    setSelectedCustomerForVehicle(null);
    onRefresh();
    if (selectedCustomer) {
      fetchCustomerVehicles(selectedCustomer.id);
    }
  };

  const toggleCustomerExpansion = async (customerId: number) => {
    if (expandedCustomerId === customerId) {
      setExpandedCustomerId(null);
    } else {
      setExpandedCustomerId(customerId);
      await fetchCustomerVehicles(customerId);
    }
  };

const handleCustomerAdded = () => {
  fetchRecentCustomers();
  setShowAddCustomer(false);
  setCustomerSearchQuery('');
};
  const handleCloseAddCustomer = () => {
    setShowAddCustomer(false);
    setCustomerSearchQuery('');
  };

const handleAddCustomerClick = async () => {
  if (isSearchingByVehicle) {
    try {
      await AsyncStorage.setItem('temp_vehicle_number', customerSearchQuery);
    } catch (error) {
      console.log('Error saving vehicle number to AsyncStorage:', error);
    }
  }
  setShowAddCustomer(true);
};

  const isPhoneNumber = (query: string) => {
    const phoneRegex = /^[\d\s\+\-\(\)]+$/;
    return phoneRegex.test(query) && query.replace(/\D/g, '').length >= 7;
  };

  const checkSubscriptionStatus = useCallback((profileData: any) => {
    const hasAccess = profileData?.is_trial_active || profileData?.is_subscription_active;
    if (!hasAccess) {
      router.replace('/Screen/Constance/PayNow');
      return false;
    }
    return true;
  }, []);

  const fetchDashboardData = useCallback(async () => {
    try {
      setDashboardLoading(true);
      const response = await Dashboard();
      if (response && response.success) {
        setUserData((prevData) => ({
          ...prevData,
          service_center_name: response.data.service_center_name,
          is_trial_active: response.data.is_trial_active,
          is_subscription_active: response.data.is_subscription_active,
          trial_ends_at: response.data.trial_ends_at,
          subscription_valid_until: response.data.subscription_valid_until,
          can_access_service: response.data.can_access_service,
        }));
      }
    } catch (error) {
      console.log(error);
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const fetchMonthlyStats = useCallback(async () => {
    try {
      const response = await dashBoardMonthly();
      if (response) {
        setDashboardData(response);
      }
    } catch (error) {
      Alert.alert(t('error'), t('failedFetchStats'));
    }
  }, []);

  const fetchUpcomingServices = useCallback(async () => {
    try {
      const response = await upcommingServices();
      if (response && Array.isArray(response)) {
        setUpcomingServicesData(response);
      }
    } catch (error) {
      console.log('Error fetching upcoming services:', error);
    }
  }, []);

  const fetchUserData = useCallback(async () => {
    try {
      setIsLoading(true);
      await loadLanguagePreference();
      const response = await ExtractToken();
      setRole(response?.role || null);
      if (response?.id) {
        const apiResponse = await getProfile(response.id);
        const hasAccess = checkSubscriptionStatus(apiResponse);
        if (hasAccess) {
          setUserData({
            id: response.id,
            name: apiResponse?.name || 'LINJU Wheel Service',
            phone: apiResponse?.phone || '',
            is_trial_active: apiResponse?.is_trial_active,
            is_subscription_active: apiResponse?.is_subscription_active,
            can_access_service: apiResponse?.can_access_service,
            trial_ends_at: apiResponse?.trial_ends_at,
            subscription_valid_until: apiResponse?.subscription_valid_until,
            service_center_name: apiResponse?.service_center_name,
          });
        }
      }
    } catch (error) {
      console.log('Error fetching user data:', error);
      router.replace('/');
      // router.replace('/Screen/Constance/PayNow');
    } finally {
      setRefreshing(false);
      setIsLoading(false);
    }
  }, [checkSubscriptionStatus]);

  const fetchRecentCustomers = useCallback(async () => {
    try {
      setCustomersLoading(true);
      const response = await getCustomer();
      if (response && Array.isArray(response)) {
        setTotalCustomers(response.length);
        setRecentCustomers(response);
        setFilteredRecentCustomers(response);
      } else {
        setTotalCustomers(0);
      }
    } catch (error) {
      setTotalCustomers(0);
      setRecentCustomers([]);
      setFilteredRecentCustomers([]);
    } finally {
      setCustomersLoading(false);
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    try {
      setRefreshing(true);
      await Promise.all([
        fetchUserData(),
        fetchRecentCustomers(),
        fetchDashboardData(),
        fetchMonthlyStats(),
        fetchUpcomingServices(),
      ]);
    } catch (error) {
      console.log('Error refreshing data:', error);
    } finally {
      setRefreshing(false);
    }
  }, [fetchUserData, fetchRecentCustomers, fetchDashboardData, fetchMonthlyStats, fetchUpcomingServices]);

  const onRefresh = useCallback(() => {
    refreshAllData();
  }, [refreshAllData]);

  useFocusEffect(
    useCallback(() => {
      refreshAllData();
      return () => {};
    }, [refreshAllData])
  );

  useEffect(() => {
    const initializeData = async () => {
      await refreshAllData();
    };
    initializeData();
  }, []);

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [1, 0.8],
    extrapolate: 'clamp',
  });

  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [0, -20],
    extrapolate: 'clamp',
  });

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset } = event.nativeEvent;
    scrollY.setValue(contentOffset.y);
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffTime / (1000 * 60));
    if (diffDays > 0) {
      return `${diffDays} ${diffDays > 1 ? t('days') : t('day')} ${t('ago')}`;
    } else if (diffHours > 0) {
      return `${diffHours} ${diffHours > 1 ? t('hours') : t('hour')} ${t('ago')}`;
    } else {
      return `${diffMinutes} ${diffMinutes > 1 ? t('minutes') : t('minute')} ${t('ago')}`;
    }
  };

  const formatExpiryDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  const renderSelectedCustomerForm = () => {
    if (!selectedCustomer) return null;

    return (
      <ScrollView
        contentContainerStyle={[styles.formScrollContainer, { paddingBottom: 20 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.selectedCustomerContainer, { paddingHorizontal: 16, paddingVertical: 12 }]}>
          <View style={styles.selectedCustomerHeader}>
            <TouchableOpacity 
              style={{ 
                flexDirection: 'row', 
                alignItems: 'center', 
                paddingHorizontal: 12, 
                paddingVertical: 8, 
                backgroundColor: 'rgba(255,255,255,0.2)', 
                borderRadius: 20 
              }} 
              onPress={handleBackToCustomerList}
            >
              <MaterialIcons name="arrow-back" size={24} color="blue" />
              <Text style={[styles.backButtonText, { marginLeft: 8, color: 'blue', fontWeight: '600' }]}>{t('back')}</Text>
            </TouchableOpacity>
          </View>

          {/* Add Service button at the top */}
          <View style={[styles.formActions, { marginTop: 12, marginBottom: 16 }]}>
            <TouchableOpacity
              style={[styles.actionButton, styles.addServiceFormButton, { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 8 }]}
              onPress={() => {
                router.push({
                  pathname: '/Screen/Owner/AddService',
                  params: {
                    customerId: selectedCustomer.id.toString(),
                    customerName: selectedCustomer.name,
                    customerPhone: selectedCustomer.phone,
                  },
                });
              }}
            >
              <MaterialIcons name="build" size={20} color="#ffffff" />
              <Text style={[styles.actionButtonText, { fontSize: 16, marginLeft: 8, fontWeight: '600' }]}>{t('addService')}</Text>
              <MaterialIcons name="arrow-forward" size={20} color="#ffffff" style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          </View>

          {/* Main customer profile card with better design */}
          <View style={[styles.customerFormCard, { padding: 20, elevation: 0, shadowOpacity: 0, borderRadius: 12, backgroundColor: '#ffffff', marginBottom: 16 }]}>
            {/* Profile Header with Avatar and Call */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
              <View style={[styles.customerFormAvatar, { width: 60, height: 60, borderRadius: 30 }]}>
                <Text style={[styles.avatarText, { fontSize: 24, fontWeight: 'bold' }]}>{selectedCustomer.name.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 16 }}>
                <Text style={[styles.formCustomerName, { fontSize: 20, fontWeight: 'bold', marginBottom: 4 }]}>{selectedCustomer.phone}</Text>
                <Text style={[styles.formCustomerPhone, { fontSize: 16, color: '#666' }]}>{selectedCustomer.name}</Text>
              </View>
              <TouchableOpacity
                style={{ padding: 8, borderRadius: 20, backgroundColor: '#e3f2fd' }}
                onPress={() => handleCall(selectedCustomer.phone)}
              >
                <MaterialIcons name="phone" size={24} color="#0052cc" />
              </TouchableOpacity>
            </View>

            {/* Customer Details Section */}
            <View style={{ marginBottom: 20 }}>
              <Text style={[styles.formSectionTitle, { fontSize: 18, fontWeight: '600', marginBottom: 12, color: '#333' }]}>{t('customerDetails')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <MaterialIcons name="person" size={20} color="#0052cc" style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, color: '#666', marginBottom: 2 }}>{t('name')}:</Text>
                  <Text style={{ fontSize: 16, fontWeight: '500' }}>{selectedCustomer.name}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <MaterialIcons name="phone" size={20} color="#0052cc" style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, color: '#666', marginBottom: 2 }}>{t('phone')}:</Text>
                  <Text style={{ fontSize: 16, fontWeight: '500' }}>{selectedCustomer.phone}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <MaterialIcons name="email" size={20} color="#0052cc" style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, color: '#666', marginBottom: 2 }}>{t('email')}:</Text>
                  <Text style={{ fontSize: 16, fontWeight: '500', color: selectedCustomer.email ? '#333' : '#999' }}>
                    {selectedCustomer.email || 'N/A'}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <MaterialIcons name="calendar-today" size={20} color="#0052cc" style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, color: '#666', marginBottom: 2 }}>{t('addedDate')}:</Text>
                  <Text style={{ fontSize: 16, fontWeight: '500' }}>{formatDate(selectedCustomer.date_added)}</Text>
                </View>
              </View>
            </View>

            {/* Vehicles Section */}
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={[styles.formSectionTitle, { fontSize: 18, fontWeight: '600', color: '#333' }]}>
                  {t('vehicles')} ({customerVehicles.length})
                </Text>
                <TouchableOpacity
                  style={{ padding: 8, borderRadius: 20, backgroundColor: '#e3f2fd' }}
                  onPress={() => handleAddVehicleForCustomer(selectedCustomer)}
                >
                  <MaterialIcons name="add" size={20} color="#0052cc" />
                </TouchableOpacity>
              </View>

              {vehiclesLoading ? (
                <View style={{ alignItems: 'center', paddingVertical: 16 }}>
                  <ActivityIndicator size="small" color="#0052cc" />
                  <Text style={{ fontSize: 14, color: '#666', marginTop: 8 }}>{t('loadingVehicles')}</Text>
                </View>
              ) : customerVehicles.length > 0 ? (
                <View style={{ paddingVertical: 8 }}>
                  {customerVehicles.map((vehicle) => (
                    <View key={vehicle.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' }}>
                      <MaterialIcons name="directions-car" size={20} color="#0052cc" style={{ marginRight: 12 }} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontWeight: '500', marginBottom: 4 }}>{vehicle.vehicle_display_name}</Text>
                        <Text style={{ fontSize: 14, color: '#666' }}>
                          Model: {vehicle.vehicle_model} • Plate: {vehicle.vehicle_number}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                  <MaterialIcons name="directions-car" size={48} color="#b3ccff" style={{ marginBottom: 12 }} />
                  <Text style={{ fontSize: 16, color: '#666', marginBottom: 12 }}>{t('noVehiclesFound')}</Text>
                  <TouchableOpacity
                    style={[styles.addFirstVehicleButton, { paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8 }]}
                    onPress={() => handleAddVehicleForCustomer(selectedCustomer)}
                  >
                    <MaterialIcons name="add" size={16} color="#ffffff" />
                    <Text style={[styles.addFirstVehicleText, { fontSize: 14, marginLeft: 6, fontWeight: '500' }]}>{t('addFirstVehicle')}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    );
  };

  if (isLoading || dashboardLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#0052cc" />
        <Text style={{ marginTop: 10, color: '#000000' }}>{t('loadingDashboard')}</Text>
      </View>
    );
  }

  if (!userData.is_trial_active && !userData.is_subscription_active) {
    return null;
  }

  return (
    <View style={styles.container}>
      {userData && <SideBar userData={userData} />}
      <Animated.View
        style={[
          styles.header,
          {
            opacity: headerOpacity,
            transform: [{ translateY: headerTranslateY }],
          },
        ]}
      >
        <TouchableOpacity style={styles.sidebarToggle}>
          <MaterialIcons name="menu" size={24} color="#ffffff" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <View style={styles.headerMainInfo}>
            {userData.is_trial_active ? (
              <View style={styles.subscriptionStatus}>
                <Text style={styles.trialIndicator}>{t('trialActive')}</Text>
                <Text style={styles.expiryText}>
                  {t('expires')}: {formatExpiryDate(userData.trial_ends_at || '')}
                </Text>
              </View>
            ) : userData.is_subscription_active ? (
              <View style={styles.subscriptionStatus}>
                <Text style={styles.subscriptionIndicator}>{t('subscriptionActive')}</Text>
                <Text style={styles.expiryText}>
                  {t('validUntil')}: {formatExpiryDate(userData.subscription_valid_until || '')}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Animated.View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#0052cc"
            colors={['#0052cc']}
          />
        }
      >
        {!selectedCustomer && (
          <>
            {!isKeyboardVisible && !showAddCustomer && (
              <View style={styles.banner}>
                <Banner />
              </View>
            )}

            <Animated.View
              style={[
                styles.section,
                {
                  transform: [{ translateY: searchBarTranslateY }],
                  marginTop: isKeyboardVisible ? 20 : showAddCustomer ? 0 : 10,
                },
              ]}
            >
              {!showAddCustomer && (
                <View style={styles.searchContainer}>
                  <View style={styles.searchTypeToggle}>
                    <TouchableOpacity
                      style={[styles.searchTypeButton, !isSearchingByVehicle && styles.activeSearchType]}
                      onPress={() => setIsSearchingByVehicle(false)}
                    >
                      <Text
                        style={[styles.searchTypeText, !isSearchingByVehicle && styles.activeSearchTypeText]}
                      >
                        {t('byCustomer')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.searchTypeButton, isSearchingByVehicle && styles.activeSearchType]}
                      onPress={() => setIsSearchingByVehicle(true)}
                    >
                      <Text
                        style={[styles.searchTypeText, isSearchingByVehicle && styles.activeSearchTypeText]}
                      >
                        {t('byVehicle')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.searchInputContainer}>
                    <MaterialIcons
                      name={isSearchingByVehicle ? 'directions-car' : 'search'}
                      size={20}
                      color="#b3ccff"
                      style={styles.searchIcon}
                    />
                    <TextInput
                      style={styles.searchInput}
                      placeholder={isSearchingByVehicle ? t('searchVehiclePlaceholder') : t('searchPlaceholder')}
                      placeholderTextColor="#b3ccff"
                      value={customerSearchQuery}
                      onChangeText={setCustomerSearchQuery}
                      autoCapitalize="characters"
                    />
                    {customerSearchQuery.length > 0 ? (
                      <TouchableOpacity onPress={() => setCustomerSearchQuery('')}>
                        <MaterialIcons name="close" size={20} color="#b3ccff" style={styles.clearIcon} />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.addCustomerIconButton}
                        onPress={handleAddCustomerClick}
                      >
                        <MaterialIcons name="person-add" size={24} color="#ffffff" />
                      </TouchableOpacity>
                    )}
                  </View>

                  {customerSearchQuery && displayCustomers.length === 0 && (
                    <TouchableOpacity
                      style={styles.inlineAddCustomerButton}
                      onPress={handleAddCustomerClick}
                    >
                      <MaterialIcons
                        name={isSearchingByVehicle ? 'directions-car' : 'person-add'}
                        size={18}
                        color="#ffffff"
                      />
                      <Text style={styles.inlineAddCustomerButtonText}>
                        {isSearchingByVehicle ? t('addVehicle') : t('addCustomer')}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              <CustomerAdd
                visible={showAddCustomer}
                onClose={() => {
                  setShowAddCustomer(false);
                  setCustomerSearchQuery('');
                }}
                prefilledPhone={isPhoneNumber(customerSearchQuery) ? customerSearchQuery : undefined}
              />
              {showRecentCustomers && !showAddCustomer && (
                <View style={styles.customersContainer}>
                  {customersLoading ? (
                    <View style={styles.loadingContainer}>
                      <ActivityIndicator size="small" color="#0052cc" />
                      <Text style={styles.loadingText}>{t('loadingCustomers')}</Text>
                    </View>
                  ) : displayCustomers.length > 0 ? (
                    displayCustomers.map((customer, index) => (
                      <View
                        key={customer.id}
                        style={[
                          styles.customerCardWrapper,
                          index === displayCustomers.length - 1 && { marginBottom: 0 },
                        ]}
                      >
                        <View
                          style={[styles.customerCard, expandedCustomerId === customer.id && styles.expandedCustomerCard]}
                        >
                          <TouchableOpacity
                            style={styles.customerTopRow}
                            activeOpacity={0.8}
                            onPress={() => toggleCustomerExpansion(customer.id)}
                          >
                            <View style={styles.customerAvatar}>
                              <Text style={styles.avatarText}>{customer.name.charAt(0).toUpperCase()}</Text>
                            </View>
                            <View style={styles.customerInfo}>
                              <Text style={styles.boldPhoneNumber}>{customer.phone}</Text>
                              <Text style={styles.customerName}>{customer.name}</Text>
                              {isSearchingByVehicle && customer.vehicles && customer.vehicles.length > 0 && (
                                <View style={styles.vehicleSearchInfo}>
                                  {customer.vehicles.map((vehicle) => (
                                    <Text key={vehicle.id} style={styles.vehicleNumberText}>
                                      {vehicle.vehicle_number} • {vehicle.vehicle_type_name}
                                    </Text>
                                  ))}
                                </View>
                              )}
                              <Text style={styles.vehicleCount}>
                                {customer.vehicle_count} vehicle{customer.vehicle_count !== 1 ? 's' : ''}
                              </Text>
                              <Text style={styles.addedTime}>
                                {t('added')} {formatDate(customer.date_added)}
                              </Text>
                            </View>
                            <View style={styles.customerActions}>
                              <TouchableOpacity
                                style={styles.actionIcon}
                                onPress={(e) => {
                                  e.stopPropagation();
                                  handleCall(customer.phone);
                                }}
                              >
                                <MaterialIcons name="phone" size={20} color="#ffffff" />
                              </TouchableOpacity>
                              <View style={styles.expandIcon}>
                                <MaterialIcons
                                  name={expandedCustomerId === customer.id ? 'expand-less' : 'expand-more'}
                                  size={24}
                                  color="#b3ccff"
                                />
                              </View>
                            </View>
                          </TouchableOpacity>

                          {expandedCustomerId === customer.id && (
                            <View style={styles.expandedContent}>
                              <View style={styles.divider} />
                              <View style={styles.vehiclesSection}>
                                <Text style={styles.vehiclesTitle}>{t('vehicles')}</Text>
                                {vehiclesLoading ? (
                                  <View style={styles.vehiclesLoadingContainer}>
                                    <ActivityIndicator size="small" color="#0052cc" />
                                    <Text style={styles.loadingText}>{t('loadingVehicles')}</Text>
                                  </View>
                                ) : customer.vehicles && customer.vehicles.length > 0 ? (
                                  customer.vehicles.map((vehicle) => (
                                    <View key={vehicle.id} style={styles.vehicleItem}>
                                      <MaterialIcons name="directions-car" size={16} color="#0052cc" />
                                      <Text style={styles.vehicleText}>
                                        {vehicle.vehicle_display_name} ({vehicle.vehicle_number})
                                      </Text>
                                    </View>
                                  ))
                                ) : (
                                  <Text style={styles.noVehiclesText}>{t('noVehicles')}</Text>
                                )}
                              </View>
                              <View style={styles.customerActionsRow}>
                                <TouchableOpacity
                                  style={[styles.addButton, styles.addVehicleButton]}
                                  onPress={() => handleAddVehicleForCustomer(customer)}
                                >
                                  <MaterialIcons name="directions-car" size={16} color="#ffffff" />
                                  <Text style={styles.addButtonText}>{t('addVehicle')}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={[styles.addButton, styles.nextButton]}
                                  onPress={() => handleNextForCustomer(customer)}
                                >
                                  <MaterialIcons name="arrow-forward" size={16} color="#ffffff" />
                                  <Text style={styles.addButtonText}>{t('next')}</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}
                        </View>
                      </View>
                    ))
                  ) : customerSearchQuery ? (
                    <View style={styles.emptyContainer}>
                      <MaterialIcons
                        name={isSearchingByVehicle ? 'directions-car' : 'search-off'}
                        size={40}
                        color="#b3ccff"
                      />
                      <Text style={styles.emptyText}>
                        {isSearchingByVehicle ? t('noVehicleResults') : t('noResults')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </Animated.View>
          </>
        )}

        {selectedCustomer && renderSelectedCustomerForm()}

        <View style={{ height: 80 }} />
      </ScrollView>

      <Modal
        visible={showAddVehicleModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddVehicleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {t('addVehicleFor')} {selectedCustomerForVehicle?.name}
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowAddVehicleModal(false)}
              >
                <MaterialIcons name="close" size={24} color="#b3ccff" />
              </TouchableOpacity>
            </View>
            <AddVehicle
              onVehicleAdded={handleVehicleAdded}
              onCancel={() => setShowAddVehicleModal(false)}
              preselectedCustomer={selectedCustomerForVehicle}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}