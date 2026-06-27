import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    BackHandler,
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
import { ExtractToken, isTokenValid } from '../api/Services/TokenExtract';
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
  const [customerToEdit, setCustomerToEdit] = useState<Customer | null>(null);
  const [showEditCustomer, setShowEditCustomer] = useState(false);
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

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (selectedCustomer) {
          handleBackToCustomerList();
          return true;
        }
        if (showAddCustomer) {
          setShowAddCustomer(false);
          return true;
        }
        if (showEditCustomer) {
          setShowEditCustomer(false);
          return true;
        }
        if (showAddVehicleModal) {
          setShowAddVehicleModal(false);
          return true;
        }

        Alert.alert(
          'Exit App',
          'Are you sure you want to exit the app?',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => null },
            { text: 'Exit', style: 'destructive', onPress: () => BackHandler.exitApp() }
          ],
          { cancelable: true }
        );
        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);

      return () => {
        subscription.remove();
      };
    }, [selectedCustomer, showAddCustomer, showEditCustomer, showAddVehicleModal])
  );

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
  setCustomerToEdit(null);
  setShowAddCustomer(true);
};

const handleEditCustomerClick = (customer: Customer) => {
  setCustomerToEdit(customer);
  setShowEditCustomer(true);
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

      const tokenPayload = await ExtractToken();
      const validToken = isTokenValid(tokenPayload);
      if (!validToken) {
        throw new Error('Access token expired or invalid');
      }

      setRole(tokenPayload?.role || null);
      if (tokenPayload?.id) {
        const apiResponse = await getProfile(tokenPayload.id);
        const hasAccess = checkSubscriptionStatus(apiResponse);
        if (hasAccess) {
          setUserData({
            id: tokenPayload.id,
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
    } catch (error: any) {
      console.log('Error fetching user data:', error);
      await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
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
      <View style={{ flex: 1, backgroundColor: '#f8fafc' }}>
        {/* Transparent Top Control Bar */}
        <View style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 50,
          paddingBottom: 12,
          backgroundColor: 'transparent',
        }}>
          <TouchableOpacity 
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: '#ffffff',
              justifyContent: 'center',
              alignItems: 'center',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: 3,
            }}
            onPress={handleBackToCustomerList}
            activeOpacity={0.7}
          >
            <MaterialIcons name="arrow-back" size={22} color="#1e293b" />
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity 
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: '#ffffff',
                justifyContent: 'center',
                alignItems: 'center',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08,
                shadowRadius: 4,
                elevation: 3,
              }}
              onPress={() => handleEditCustomerClick(selectedCustomer)}
              activeOpacity={0.7}
            >
              <MaterialIcons name="edit" size={20} color="#475569" />
            </TouchableOpacity>

            <TouchableOpacity 
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: '#E0F2FE',
                justifyContent: 'center',
                alignItems: 'center',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08,
                shadowRadius: 4,
                elevation: 3,
              }}
              onPress={() => handleCall(selectedCustomer.phone)}
              activeOpacity={0.7}
            >
              <MaterialIcons name="phone" size={20} color="#0284C7" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Large Profile Summary Card */}
          <View style={[styles.profileCard, { marginTop: 10 }]}>
            <View style={styles.profileAvatarLarge}>
              <Text style={styles.profileAvatarText}>
                {selectedCustomer.name.charAt(0).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.profileCustomerName}>{selectedCustomer.name}</Text>
            <Text style={styles.profileCustomerPhone}>{selectedCustomer.phone}</Text>
          </View>

          {/* Personal Info Card */}
          <View style={styles.detailsCard}>
            <Text style={styles.detailsCardTitle}>Personal Information</Text>
            
            <View style={styles.detailsRow}>
              <MaterialIcons name="person-outline" size={20} color="#64748B" style={{ marginRight: 12 }} />
              <View>
                <Text style={styles.detailsLabel}>Full Name</Text>
                <Text style={styles.detailsValue}>{selectedCustomer.name}</Text>
              </View>
            </View>

            <View style={styles.detailsRow}>
              <MaterialIcons name="phone-android" size={20} color="#64748B" style={{ marginRight: 12 }} />
              <View>
                <Text style={styles.detailsLabel}>Mobile Number</Text>
                <Text style={styles.detailsValue}>{selectedCustomer.phone}</Text>
              </View>
            </View>

            <View style={styles.detailsRow}>
              <MaterialIcons name="mail-outline" size={20} color="#64748B" style={{ marginRight: 12 }} />
              <View>
                <Text style={styles.detailsLabel}>Email Address</Text>
                <Text style={styles.detailsValue}>{selectedCustomer.email || 'Not Provided'}</Text>
              </View>
            </View>

            <View style={[styles.detailsRow, { borderBottomWidth: 0 }]}>
              <MaterialIcons name="event-note" size={20} color="#64748B" style={{ marginRight: 12 }} />
              <View>
                <Text style={styles.detailsLabel}>File Created</Text>
                <Text style={styles.detailsValue}>{formatExpiryDate(selectedCustomer.date_added)}</Text>
              </View>
            </View>
          </View>

          {/* Vehicle Fleet Card */}
          <View style={styles.detailsCard}>
            <Text style={styles.detailsCardTitle}>
              Registered Vehicles ({customerVehicles.length})
            </Text>

            {vehiclesLoading ? (
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <ActivityIndicator size="small" color="#0052cc" />
              </View>
            ) : customerVehicles.length > 0 ? (
              customerVehicles.map((vehicle) => (
                <View key={vehicle.id} style={styles.vehicleCardItem}>
                  <MaterialIcons name="directions-car" size={24} color="#0052cc" />
                  <View style={styles.vehicleCardInfo}>
                    <Text style={styles.vehicleCardTitle}>{vehicle.vehicle_display_name}</Text>
                    <Text style={styles.vehicleCardSubtitle}>
                      Model: {vehicle.vehicle_model}  •  Plate: {vehicle.vehicle_number}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <MaterialIcons name="directions-car" size={40} color="#CBD5E1" />
                <Text style={{ fontSize: 13, color: '#94A3B8', marginTop: 8, fontStyle: 'italic' }}>
                  No vehicles registered for this customer.
                </Text>
              </View>
            )}

            <TouchableOpacity 
              style={styles.addVehicleCardButton} 
              onPress={() => handleAddVehicleForCustomer(selectedCustomer)}
              activeOpacity={0.7}
            >
              <MaterialIcons name="add" size={18} color="#0052cc" />
              <Text style={styles.addVehicleCardText}>Add New Vehicle</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <CustomerAdd
          visible={showEditCustomer}
          onClose={() => {
            setShowEditCustomer(false);
            setCustomerToEdit(null);
          }}
          customerToEdit={customerToEdit}
          onCustomerUpdated={(updatedCustomer) => {
            if (selectedCustomer && selectedCustomer.id === updatedCustomer.id) {
              setSelectedCustomer({
                ...selectedCustomer,
                name: updatedCustomer.name,
                phone: updatedCustomer.phone,
                email: updatedCustomer.email
              });
            }
            fetchRecentCustomers();
          }}
        />

        {/* Bottom Fixed Primary Button */}
        <View style={styles.fixedBottomContainer}>
          <TouchableOpacity
            style={styles.modalPrimaryButtonFixed}
            activeOpacity={0.8}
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
            <Text style={styles.modalPrimaryButtonText}>Create Service Job</Text>
          </TouchableOpacity>
        </View>
      </View>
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
              {!customerSearchQuery && !showAddCustomer && (
                <>
                  {/* Dashboard Stats Overview */}
                  <View style={styles.statsContainer}>
                    <Text style={styles.sectionHeaderTitle}>Dashboard Overview</Text>
                    <View style={styles.statsRow}>
                      <View style={[styles.statsCard, { backgroundColor: '#EFF6FF', borderColor: '#DBEAFE' }]}>
                        <MaterialIcons name="people" size={22} color="#2563EB" />
                        <Text style={styles.statsVal}>{totalCustomers}</Text>
                        <Text style={styles.statsLbl}>Total Customers</Text>
                      </View>
                      
                      <View style={[styles.statsCard, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
                        <MaterialIcons name="build" size={22} color="#059669" />
                        <Text style={styles.statsVal}>{dashboardData.total_services || 0}</Text>
                        <Text style={styles.statsLbl}>Services</Text>
                      </View>
                    </View>
                  </View>

                  {/* Recent Service History */}
                  <View style={styles.recentHistoryContainer}>
                    <View style={styles.recentHistoryHeader}>
                      <Text style={styles.sectionHeaderTitle}>Recent History</Text>
                      <Text style={styles.sectionHeaderSub}>Latest active customer files</Text>
                    </View>
                    
                    {customersLoading ? (
                      <View style={styles.loadingContainer}>
                        <ActivityIndicator size="small" color="#0052cc" />
                        <Text style={styles.loadingText}>{t('loadingCustomers')}</Text>
                      </View>
                    ) : recentCustomers.length > 0 ? (
                      <View style={styles.recentCustomersList}>
                        {recentCustomers.slice(0, 5).map((customer) => (
                          <TouchableOpacity
                            key={customer.id}
                            style={styles.recentCustomerItem}
                            activeOpacity={0.8}
                            onPress={() => handleNextForCustomer(customer)}
                          >
                            <View style={styles.recentCustomerAvatar}>
                              <Text style={styles.avatarText}>{customer.name.charAt(0).toUpperCase()}</Text>
                            </View>
                            <View style={styles.recentCustomerInfo}>
                              <Text style={styles.recentCustomerName}>{customer.name}</Text>
                              <Text style={styles.recentCustomerPhone}>{customer.phone}</Text>
                              <Text style={styles.recentCustomerTime}>
                                Added {formatDate(customer.date_added)}
                              </Text>
                            </View>
                            <MaterialIcons name="chevron-right" size={24} color="#94A3B8" />
                          </TouchableOpacity>
                        ))}
                      </View>
                    ) : (
                      <View style={styles.emptyRecentHistory}>
                        <MaterialIcons name="history" size={40} color="#94A3B8" />
                        <Text style={styles.emptyRecentText}>No recent customers found</Text>
                      </View>
                    )}
                  </View>
                </>
              )}

              {showRecentCustomers && !showAddCustomer && (
                <View style={styles.customersContainer}>
                  {customersLoading ? (
                    <View style={styles.loadingContainer}>
                      <ActivityIndicator size="small" color="#0052cc" />
                      <Text style={styles.loadingText}>{t('loadingCustomers')}</Text>
                    </View>
                  ) : displayCustomers.length > 0 ? (
                    <View style={styles.recentCustomersList}>
                      {displayCustomers.map((customer) => (
                        <TouchableOpacity
                          key={customer.id}
                          style={styles.recentCustomerItem}
                          activeOpacity={0.8}
                          onPress={() => handleNextForCustomer(customer)}
                        >
                          <View style={styles.recentCustomerAvatar}>
                            <Text style={styles.avatarText}>
                              {customer.name.charAt(0).toUpperCase()}
                            </Text>
                          </View>
                          <View style={styles.recentCustomerInfo}>
                            <Text style={styles.recentCustomerName}>{customer.name}</Text>
                            <Text style={styles.recentCustomerPhone}>{customer.phone}</Text>
                            <Text style={styles.recentCustomerTime}>
                              {customer.vehicle_count} vehicle{customer.vehicle_count !== 1 ? 's' : ''}  •  Added {formatDate(customer.date_added)}
                            </Text>
                          </View>
                          <MaterialIcons name="chevron-right" size={24} color="#94A3B8" />
                        </TouchableOpacity>
                      ))}
                    </View>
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

        <View style={{ height: 80 }} />
      </ScrollView>

      {/* Full screen modal for details view to hide tabs navbar */}
      <Modal
        visible={!!selectedCustomer}
        animationType="slide"
        transparent={false}
        onRequestClose={handleBackToCustomerList}
      >
        {selectedCustomer && renderSelectedCustomerForm()}
      </Modal>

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