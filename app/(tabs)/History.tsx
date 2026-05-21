import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  FlatList,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Dimensions,
  SafeAreaView,
} from 'react-native';
import { getServices } from '../api/Services/management';

// Define Service interface for type safety
interface Service {
  id: string;
  vehicle_number: string;
  customer_name: string;
  customer_phone?: string;
  vehicle_model?: string;
  service_type_display: string;
  service_date?: string;
  created_at: string;
  price?: string;
  date_of_entry?: string;
  performed_by_name?: string;
  service_center_name?: string;
  description?: string;
  kilometer?: string | number;
  next_kilometer?: string | number;
  next_service_due_date?: string;
}

// Utility function to generate a random future date
const generateRandomFutureDate = (minMonths = 3, maxMonths = 12) => {
  const today = new Date();
  const randomMonths = Math.floor(Math.random() * (maxMonths - minMonths + 1)) + minMonths;
  const futureDate = new Date(today);
  futureDate.setMonth(today.getMonth() + randomMonths);
  return futureDate.toISOString().split('T')[0]; // Return in YYYY-MM-DD format
};

// Function to generate next service date based on service date if available
const generateNextServiceDate = (serviceDate: string | null = null) => {
  if (serviceDate) {
    try {
      const service = new Date(serviceDate);
      const randomMonths = Math.floor(Math.random() * 10) + 3; // 3-12 months from service date
      service.setMonth(service.getMonth() + randomMonths);
      return service.toISOString().split('T')[0];
    } catch (error) {
      console.log('Error parsing service date, using random future date:', error);
    }
  }
  return generateRandomFutureDate();
};

// Utility function to handle service type display
const getServiceTypeDisplay = (serviceType: string | undefined) => {
  return serviceType?.toLowerCase() === 'other' ? 'Alignment and Balancing' : serviceType || 'Service';
};

export default function History() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'alignment' | 'balancing' | 'other'>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'price_desc' | 'price_asc'>('date_desc');
  const [showSortModal, setShowSortModal] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const screenWidth = Dimensions.get('window').width;
  const sidebarAnim = useRef(new Animated.Value(screenWidth)).current;

  const openSortModal = () => {
    setShowSortModal(true);
    Animated.timing(sidebarAnim, {
      toValue: 0,
      duration: 300,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  };

  const closeSortModal = () => {
    Animated.timing(sidebarAnim, {
      toValue: screenWidth,
      duration: 250,
      easing: Easing.in(Easing.ease),
      useNativeDriver: true,
    }).start(() => setShowSortModal(false));
  };

  const fetchServices = async (retries = 3) => {
    try {
      setLoading(true);
      setRefreshing(false);
      const response = await getServices();
      console.log('Fetched services:', response);

      // Handle different response structures
      let servicesData: Service[] = [];
      if (Array.isArray(response)) {
        servicesData = response;
      } else if (response && response.data && Array.isArray(response.data)) {
        servicesData = response.data;
      } else if (response && Array.isArray(response.results)) {
        servicesData = response.results;
      } else if (response && response.services && Array.isArray(response.services)) {
        servicesData = response.services;
      } else {
        throw new Error('Invalid response structure');
      }

      setServices(servicesData);
    } catch (error: any) {
      if (retries > 0) {
        console.log(`Retrying fetchServices... (${retries} attempts left)`);
        await new Promise(resolve => setTimeout(resolve, 1000));
        return fetchServices(retries - 1);
      }
      console.error('Error fetching services:', error);
      Alert.alert('Error', 'Failed to fetch services: ' + error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Fetch services on mount and when screen is focused
  useFocusEffect(
    useCallback(() => {
      fetchServices();
      return () => {};
    }, []),
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchServices();
  };

  const openModal = (service: Service) => {
    console.log('Opening modal with service:', service);
    setSelectedService(service);
    setIsModalVisible(true);
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      easing: Easing.ease,
      useNativeDriver: true,
    }).start();
  };

  const closeModal = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      easing: Easing.ease,
      useNativeDriver: true,
    }).start(() => setIsModalVisible(false));
  };

  // Filter and sort services
  const filteredServices = services.filter(service => {
    if (!service) return false;

    const vehicleNumber = service.vehicle_number || '';
    const customerName = service.customer_name || '';
    const serviceType = service.service_type_display || '';
    const searchTerm = searchQuery.toLowerCase();

    const matchesSearch =
      vehicleNumber.toLowerCase().includes(searchTerm) ||
      customerName.toLowerCase().includes(searchTerm);

    if (filterType === 'all') return matchesSearch;

    if (filterType === 'alignment') {
      return matchesSearch && serviceType.toLowerCase().includes('alignment');
    }
    if (filterType === 'balancing') {
      return matchesSearch && serviceType.toLowerCase().includes('balancing');
    }
    if (filterType === 'other') {
      return (
        matchesSearch &&
        !serviceType.toLowerCase().includes('alignment') &&
        !serviceType.toLowerCase().includes('balancing')
      );
    }

    return matchesSearch;
  });

  const sortedServices = [...filteredServices].sort((a, b) => {
    if (sortBy === 'date_desc') {
      return new Date(b.service_date || b.created_at).getTime() - new Date(a.service_date || a.created_at).getTime();
    }
    if (sortBy === 'date_asc') {
      return new Date(a.service_date || a.created_at).getTime() - new Date(b.service_date || b.created_at).getTime();
    }
    if (sortBy === 'price_desc') {
      const priceA = parseFloat(a.price || '0');
      const priceB = parseFloat(b.price || '0');
      return priceB - priceA;
    }
    if (sortBy === 'price_asc') {
      const priceA = parseFloat(a.price || '0');
      const priceB = parseFloat(b.price || '0');
      return priceA - priceB;
    }
    return 0;
  });

  const handleShareItem = async (service: Service) => {
    try {
      if (!service) return;

      const serviceDate = service.service_date
        ? new Date(service.service_date).toLocaleDateString()
        : 'N/A';

      const message = `🚗 Service Details:
━━━━━━━━━━━━━━━━━━
🏷️ Vehicle: ${service.vehicle_number || 'N/A'}
👤 Customer: ${service.customer_name || 'N/A'}
🔧 Service: ${getServiceTypeDisplay(service.service_type_display)}
📅 ServiceDate: ${serviceDate}
🛣️ Current KM: ${service.kilometer || 'N/A'}
🔜 Next Service KM: ${service.next_kilometer || 'N/A'}
💰 Amount: ₹${service.price || '0'}
✅ Status: Completed
━━━━━━━━━━━━━━━━━━
Thank you for choosing our service! 🙏`;

      const phoneNumber = service.customer_phone;
      if (!phoneNumber) {
        Alert.alert('Error', 'Customer phone number not available');
        return;
      }

      const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(message)}&phone=+91${phoneNumber}`;

      const canOpen = await Linking.canOpenURL(whatsappUrl);

      if (canOpen) {
        await Linking.openURL(whatsappUrl);
      } else {
        Alert.alert(
          'WhatsApp Not Installed',
          'Would you like to share via another method?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Share via SMS',
              onPress: () => {
                const smsUrl = `sms:+91${phoneNumber}?body=${encodeURIComponent(message)}`;
                Linking.openURL(smsUrl).catch(() => {
                  Alert.alert('Error', 'Unable to open SMS app');
                });
              },
            },
            {
              text: 'Copy to Clipboard',
              onPress: () => {
                Alert.alert('Service Details', message, [{ text: 'OK', style: 'default' }], {
                  cancelable: true,
                });
              },
            },
          ],
        );
      }
    } catch (error) {
      console.error('Error sharing service details:', error);
      Alert.alert('Error', 'Failed to share service details');
    }
  };

  const handleShare = async () => {
    if (selectedService) {
      await handleShareItem(selectedService);
    }
  };

  const renderServiceItem = ({ item }: { item: Service }) => {
    if (!item) return null;

    return (
      <TouchableOpacity style={styles.serviceCard} onPress={() => openModal(item)} activeOpacity={0.8}>
        <View style={styles.serviceHeader}>
          <View style={styles.vehicleInfo}>
            <Text style={styles.customerName} numberOfLines={1}>
              {item.customer_name || 'Unknown Customer'}
            </Text>
            <Text style={styles.vehicleNumber} numberOfLines={1}>
              {item.vehicle_number || 'N/A'}
            </Text>
            {item.vehicle_model && (
              <View style={styles.vehicleTypeBadge}>
                <Text style={styles.vehicleTypeText} numberOfLines={1}>
                  {item.vehicle_model}
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.completedStatus}>Completed</Text>
        </View>

        <Text style={styles.serviceType} numberOfLines={2}>
          {getServiceTypeDisplay(item.service_type_display)}
        </Text>

        <View style={styles.serviceFooter}>
          <Text style={styles.dateText}>
            {item.service_date ? new Date(item.service_date).toLocaleDateString() : 'N/A'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.amountText}>₹{item.price || '0'}</Text>
            {item.customer_phone && (
              <TouchableOpacity
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: '#ecfdf5',
                  justifyContent: 'center',
                  alignItems: 'center',
                  marginLeft: 10,
                }}
                onPress={(e) => {
                  e.stopPropagation();
                  handleShareItem(item);
                }}
                activeOpacity={0.7}
              >
                <Ionicons name="logo-whatsapp" size={16} color="#059669" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4a7cff" />
        <Text style={styles.loadingText}>Loading services...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Search and Filters Bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 12 }}>
        <View style={[styles.searchContainer, { flex: 1, marginVertical: 0, marginRight: 10 }]}>
          <MaterialIcons name="search" size={20} color="#64748b" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by vehicle or customer"
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialIcons name="clear" size={20} color="#64748b" />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Toggle Button */}
        <TouchableOpacity
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            backgroundColor: '#ffffff',
            borderWidth: 1.5,
            borderColor: '#e2e8f0',
            justifyContent: 'center',
            alignItems: 'center',
            shadowColor: '#0f172a',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.04,
            shadowRadius: 12,
            elevation: 3,
          }}
          onPress={openSortModal}
          activeOpacity={0.7}
        >
          <MaterialIcons name="tune" size={22} color="#0052cc" />
        </TouchableOpacity>
      </View>

      {/* Services List */}
      <FlatList
        data={sortedServices}
        renderItem={renderServiceItem}
        keyExtractor={item => (item.id ? item.id.toString() : Math.random().toString())}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#4a7cff']}
            tintColor={'#4a7cff'}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialIcons name="history" size={60} color="#ccc" />
            <Text style={styles.emptyText}>
              {searchQuery ? 'No services found matching your search' : 'No services found'}
            </Text>
            {searchQuery && (
              <TouchableOpacity style={styles.clearSearchButton} onPress={() => setSearchQuery('')}>
                <Text style={styles.clearSearchText}>Clear Search</Text>
              </TouchableOpacity>
            )}
          </View>
        }
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        initialNumToRender={10}
      />

      {/* Service Details Modal */}
      <Modal visible={isModalVisible} transparent={true} onRequestClose={closeModal} animationType="none">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={closeModal}>
          <Animated.View
            style={[
              styles.modalContainer,
              {
                opacity: fadeAnim,
                transform: [
                  {
                    scale: fadeAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.9, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <TouchableOpacity activeOpacity={1}>
              <View style={styles.modalContent}>
                {selectedService ? (
                  <ScrollView showsVerticalScrollIndicator={false}>
                    <View style={styles.modalHeader}>
                      <Text style={styles.modalTitle}>Service Details</Text>
                      <TouchableOpacity onPress={closeModal} style={styles.closeButton}>
                        <MaterialIcons name="close" size={22} color="#666" />
                      </TouchableOpacity>
                    </View>
                    <DetailRow label="Vehicle Number:" value={selectedService.vehicle_number} />
                    <DetailRow label="Customer Name:" value={selectedService.customer_name} />
                    <DetailRow label="Phone:" value={selectedService.customer_phone} />
                    <DetailRow label="Vehicle Model:" value={selectedService.vehicle_model} />
                    <DetailRow
                      label="Service Type:"
                      value={getServiceTypeDisplay(selectedService.service_type_display)}
                    />
                    <DetailRow
                      label="Service Date:"
                      value={
                        selectedService.service_date
                          ? new Date(selectedService.service_date).toLocaleDateString()
                          : 'N/A'
                      }
                    />
                    <DetailRow label="Current KM:" value={selectedService.kilometer?.toString()} />
                    <DetailRow label="Next Service KM:" value={selectedService.next_kilometer?.toString()} />
                    <DetailRow
                      label="Date of Entry:"
                      value={
                        selectedService.date_of_entry
                          ? new Date(selectedService.date_of_entry).toLocaleDateString()
                          : 'N/A'
                      }
                    />
                    <DetailRow label="Technician:" value={selectedService.performed_by_name} />
                    <DetailRow label="Service Center:" value={selectedService.service_center_name} />
                    <DetailRow label="Description:" value={selectedService.description} />
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Amount:</Text>
                      <Text style={[styles.detailValue, styles.amountValue]}>
                        ₹{selectedService.price || '0'}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Status:</Text>
                      <Text style={styles.completedStatus}>Completed</Text>
                    </View>
                    <TouchableOpacity style={styles.shareButton} onPress={handleShare} activeOpacity={0.8}>
                      <Ionicons name="logo-whatsapp" size={18} color="#fff" />
                      <Text style={styles.shareButtonText}>Share via WhatsApp</Text>
                    </TouchableOpacity>
                  </ScrollView>
                ) : (
                  <Text style={styles.errorText}>No service selected</Text>
                )}
              </View>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {/* Sort & Filter Sidebar Drawer Modal */}
      <Modal
        visible={showSortModal}
        transparent={true}
        animationType="none"
        onRequestClose={closeSortModal}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={closeSortModal}
        >
          <Animated.View
            style={[
              styles.sidebarContainer,
              {
                transform: [{ translateX: sidebarAnim }],
              },
            ]}
          >
            <SafeAreaView style={{ flex: 1 }}>
              <TouchableOpacity activeOpacity={1} style={{ flex: 1 }}>
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Header */}
                <View style={[styles.modalHeader, { borderBottomWidth: 0, marginBottom: 10, paddingBottom: 0 }]}>
                  <Text style={[styles.modalTitle, { fontSize: 20 }]}>Filters & Sort</Text>
                  <TouchableOpacity onPress={closeSortModal} style={styles.closeButton}>
                    <MaterialIcons name="close" size={24} color="#64748b" />
                  </TouchableOpacity>
                </View>

                {/* Section 1: Sort Options */}
                <Text style={styles.sidebarSectionTitle}>Sort Services</Text>

                <TouchableOpacity
                  style={styles.sortRow}
                  onPress={() => setSortBy('date_desc')}
                >
                  <Text style={[styles.sortLabel, sortBy === 'date_desc' && { color: '#0052cc', fontWeight: '700' }]}>
                    Newest First
                  </Text>
                  {sortBy === 'date_desc' && <MaterialIcons name="check" size={20} color="#0052cc" />}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sortRow}
                  onPress={() => setSortBy('date_asc')}
                >
                  <Text style={[styles.sortLabel, sortBy === 'date_asc' && { color: '#0052cc', fontWeight: '700' }]}>
                    Oldest First
                  </Text>
                  {sortBy === 'date_asc' && <MaterialIcons name="check" size={20} color="#0052cc" />}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sortRow}
                  onPress={() => setSortBy('price_desc')}
                >
                  <Text style={[styles.sortLabel, sortBy === 'price_desc' && { color: '#0052cc', fontWeight: '700' }]}>
                    Price: High to Low
                  </Text>
                  {sortBy === 'price_desc' && <MaterialIcons name="check" size={20} color="#0052cc" />}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sortRow}
                  onPress={() => setSortBy('price_asc')}
                >
                  <Text style={[styles.sortLabel, sortBy === 'price_asc' && { color: '#0052cc', fontWeight: '700' }]}>
                    Price: Low to High
                  </Text>
                  {sortBy === 'price_asc' && <MaterialIcons name="check" size={20} color="#0052cc" />}
                </TouchableOpacity>

                {/* Section 2: Filter Options */}
                <Text style={[styles.sidebarSectionTitle, { marginTop: 24 }]}>Service Type</Text>

                <TouchableOpacity
                  style={styles.sortRow}
                  onPress={() => setFilterType('all')}
                >
                  <Text style={[styles.sortLabel, filterType === 'all' && { color: '#0052cc', fontWeight: '700' }]}>
                    All Services
                  </Text>
                  {filterType === 'all' && <MaterialIcons name="check" size={20} color="#0052cc" />}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sortRow}
                  onPress={() => setFilterType('alignment')}
                >
                  <Text style={[styles.sortLabel, filterType === 'alignment' && { color: '#0052cc', fontWeight: '700' }]}>
                    Wheel Alignment
                  </Text>
                  {filterType === 'alignment' && <MaterialIcons name="check" size={20} color="#0052cc" />}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sortRow}
                  onPress={() => setFilterType('balancing')}
                >
                  <Text style={[styles.sortLabel, filterType === 'balancing' && { color: '#0052cc', fontWeight: '700' }]}>
                    Wheel Balancing
                  </Text>
                  {filterType === 'balancing' && <MaterialIcons name="check" size={20} color="#0052cc" />}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sortRow}
                  onPress={() => setFilterType('other')}
                >
                  <Text style={[styles.sortLabel, filterType === 'other' && { color: '#0052cc', fontWeight: '700' }]}>
                    Other Services
                  </Text>
                  {filterType === 'other' && <MaterialIcons name="check" size={20} color="#0052cc" />}
                </TouchableOpacity>

                {/* Apply Button */}
                <TouchableOpacity
                  style={[styles.shareButton, { backgroundColor: '#0052cc', marginTop: 32, shadowColor: '#0052cc' }]}
                  onPress={closeSortModal}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="done" size={20} color="#fff" style={{ marginRight: 6 }} />
                  <Text style={styles.shareButtonText}>Apply Settings</Text>
                </TouchableOpacity>
              </ScrollView>
            </TouchableOpacity>
          </SafeAreaView>
        </Animated.View>
        </TouchableOpacity>
      </Modal>

    </SafeAreaView>
  );
}

const DetailRow = ({ label, value }: { label: string; value: string | undefined }) => (
  <View style={styles.detailRow}>
    <Text style={styles.detailLabel}>{label}</Text>
    <Text style={styles.detailValue}>{value || 'N/A'}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 15,
    color: '#64748b',
    fontWeight: '500',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginVertical: 16,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    marginRight: 8,
    fontSize: 15,
    color: '#0f172a',
  },
  listContent: {
    paddingBottom: 40,
  },
  serviceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  serviceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  vehicleInfo: {
    flex: 1,
    marginRight: 12,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  vehicleNumber: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0052cc',
    marginBottom: 4,
  },
  vehicleTypeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
  },
  vehicleTypeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#2563EB',
  },
  serviceType: {
    fontSize: 13,
    color: '#475569',
    marginBottom: 12,
    lineHeight: 18,
  },
  serviceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 11,
    color: '#94a3b8',
  },
  amountText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#059669',
  },
  completedStatus: {
    backgroundColor: '#ecfdf5',
    color: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    overflow: 'hidden',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    marginTop: 60,
  },
  emptyText: {
    fontSize: 15,
    color: '#64748b',
    marginTop: 16,
    textAlign: 'center',
    lineHeight: 22,
    fontWeight: '500',
  },
  clearSearchButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#0052cc',
    borderRadius: 12,
  },
  clearSearchText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  sidebarContainer: {
    width: '80%',
    height: '100%',
    backgroundColor: '#ffffff',
    padding: 24,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 24,
  },
  sidebarSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 20,
    marginBottom: 6,
  },
  modalContainer: {
    width: '100%',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    width: '100%',
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1.5,
    borderBottomColor: '#f1f5f9',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  closeButton: {
    padding: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  sortRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1.5,
    borderBottomColor: '#f1f5f9',
  },
  sortLabel: {
    fontSize: 15,
    color: '#334155',
    fontWeight: '600',
  },
  detailLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '500',
    textAlign: 'right',
  },
  amountValue: {
    fontWeight: '700',
    color: '#059669',
  },
  errorText: {
    fontSize: 15,
    color: '#ef4444',
    textAlign: 'center',
    marginTop: 20,
    fontWeight: '600',
  },
  shareButton: {
    flexDirection: 'row',
    backgroundColor: '#25D366',
    borderRadius: 14,
    paddingVertical: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    shadowColor: '#25D366',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  shareButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 8,
  },
});