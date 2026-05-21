import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { Alert, Image, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { addVehicle, getBrand, getCustomer } from '../../api/Services/management';
import { translations } from '../../Languge/Languages';

// Transport type choices
const TRANSPORT_TYPE_CHOICES = [
  { value: 'private', label: 'Private' },
  { value: 'goods_transport', label: 'Goods Transport' },
  { value: 'passenger_transport', label: 'Passenger Transport' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'other', label: 'Other' },
];

// Generate years from 1980 to 2026
const generateYearOptions = () => {
  const years = [];
  for (let year = 1980; year <= 2026; year++) {
    years.push(year);
  }
  return years.reverse();
};

const YEAR_OPTIONS = generateYearOptions();

// Clean Professional Styles
const styles = {
  container: {
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    flexGrow: 1,
  },
  formContainer: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 24,
    letterSpacing: -0.3,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 52,
    backgroundColor: '#f8fafc',
  },
  selectorError: {
    borderColor: '#ef4444',
    backgroundColor: '#fef2f2',
  },
  selectorDisabled: {
    backgroundColor: '#f1f5f9',
    borderColor: '#e2e8f0',
    opacity: 0.8,
  },
  selectedText: {
    fontSize: 15,
    color: '#0f172a',
    fontWeight: '500',
    flex: 1,
  },
  placeholderText: {
    fontSize: 15,
    color: '#94a3b8',
    flex: 1,
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    minHeight: 52,
  },
  inputError: {
    borderColor: '#ef4444',
    backgroundColor: '#fef2f2',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 13,
    marginTop: 6,
    fontWeight: '500',
  },
  submitButton: {
    backgroundColor: '#0052cc',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: '#0052cc',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    backgroundColor: '#94a3b8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 20,
    letterSpacing: -0.3,
  },
  modalSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 16,
    backgroundColor: '#f8fafc',
    marginBottom: 20,
  },
  modalSearchIcon: {
    marginRight: 10,
  },
  modalSearchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
  },
  modalList: {
    maxHeight: 340,
  },
  modalItem: {
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },
  modalItemDetail: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
  },
  closeButton: {
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
    backgroundColor: '#ffffff',
  },
  closeButtonText: {
    color: '#64748b',
    fontSize: 15,
    fontWeight: '600',
  },
  brandImage: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 8,
  },
  clearButton: {
    marginLeft: 8,
    padding: 4,
  },
};

// Reusable Modal Component
const SelectionModal = ({ visible, onClose, title, data, onSelect, renderItem, search, onSearch }) => {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>{title}</Text>
          {search && (
            <View style={styles.modalSearchContainer}>
              <Ionicons name="search" size={20} color="#64748b" style={styles.modalSearchIcon} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder={search.placeholder}
                placeholderTextColor="#94a3b8"
                value={search.value}
                onChangeText={onSearch}
              />
            </View>
          )}
          <ScrollView style={styles.modalList}>
            {data.map((item) => (
              <TouchableOpacity
                key={item.id || item.value || item.toString()}
                style={styles.modalItem}
                onPress={() => onSelect(item)}
              >
                {renderItem(item)}
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>{translations.english.close}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// Main Component
export default function AddVehicle({ onVehicleAdded, preselectedCustomer = null }) {
  const [currentLanguage, setCurrentLanguage] = useState('english');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalState, setModalState] = useState({
    customer: false,
    brand: false,
    variant: false,
    transport: false,
    year: false,
  });
  const [selectedCustomer, setSelectedCustomer] = useState(preselectedCustomer);
  const [selectedBrand, setSelectedBrand] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [allCustomers, setAllCustomers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const [vehicleForm, setVehicleForm] = useState({
    customer: preselectedCustomer ? preselectedCustomer.id.toString() : '',
    vehicle_type: '',
    vehicle_model: '',
    vehicle_number: '',
    transport_type: '',
  });

  const t = (key) => translations[currentLanguage][key] || key;

  const loadLanguagePreference = async () => {
    try {
      const savedLanguage = await AsyncStorage.getItem('appLanguage');
      if (savedLanguage) setCurrentLanguage(savedLanguage);
    } catch (error) {
      console.log('Error loading language preference:', error);
    }
  };

  // Load temp_vehicle_number from AsyncStorage
  useEffect(() => {
    const loadVehicleNumber = async () => {
      try {
        const tempVehicleNumber = await AsyncStorage.getItem('temp_vehicle_number');
        if (tempVehicleNumber) {
          setVehicleForm((prev) => ({ ...prev, vehicle_number: tempVehicleNumber.toUpperCase() }));
        }
      } catch (error) {
        console.log('Error loading temp_vehicle_number from AsyncStorage:', error);
      }
    };
    loadVehicleNumber();
    loadLanguagePreference();
  }, []);

  useEffect(() => {
    if (preselectedCustomer) {
      setSelectedCustomer(preselectedCustomer);
      setVehicleForm((prev) => ({ ...prev, customer: preselectedCustomer.id.toString() }));
    }
  }, [preselectedCustomer]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [customersResponse, brandsResponse] = await Promise.all([getCustomer(), getBrand()]);
        setAllCustomers(customersResponse);
        setFilteredCustomers(customersResponse);
        setBrands(brandsResponse);
      } catch (error) {
        Alert.alert(t('failedAddVehicle'));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (searchQuery) {
      const filtered = allCustomers.filter(
        (customer) =>
          customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          customer.phone.includes(searchQuery) ||
          (customer.email && customer.email.toLowerCase().includes(searchQuery.toLowerCase()))
      );
      setFilteredCustomers(filtered);
    } else {
      setFilteredCustomers(allCustomers);
    }
  }, [searchQuery, allCustomers]);

  const handleVehicleChange = (name, value) => {
    setVehicleForm({ ...vehicleForm, [name]: value });
    if (errors[name]) setErrors({ ...errors, [name]: '' });
  };

  const validateVehicleForm = () => {
    const newErrors = {};
    let valid = true;

    if (!vehicleForm.customer) {
      newErrors.customer = t('customerRequired');
      valid = false;
    }
    if (!vehicleForm.vehicle_type) {
      newErrors.vehicle_type = t('variantRequired');
      valid = false;
    }
    if (!vehicleForm.vehicle_model) {
      newErrors.vehicle_model = t('modelYearRequired');
      valid = false;
    } else if (parseInt(vehicleForm.vehicle_model) < 1980 || parseInt(vehicleForm.vehicle_model) > 2026) {
      newErrors.vehicle_model = t('validModelYear');
      valid = false;
    }
    if (!vehicleForm.vehicle_number) {
      newErrors.vehicle_number = t('vehicleNumberRequired');
      valid = false;
    }
    if (!vehicleForm.transport_type) {
      newErrors.transport_type = t('transportTypeRequired');
      valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  const handleVehicleSubmit = async () => {
    if (!validateVehicleForm()) return;
    setLoading(true);
    try {
      const vehicleData = {
        customer: vehicleForm.customer,
        vehicle_type: vehicleForm.vehicle_type,
        vehicle_model: parseInt(vehicleForm.vehicle_model),
        vehicle_number: vehicleForm.vehicle_number,
        transport_type: vehicleForm.transport_type,
      };
      const response = await addVehicle(vehicleData);
      // Clear temp_vehicle_number from AsyncStorage after successful vehicle addition
      await AsyncStorage.removeItem('temp_vehicle_number');
      Alert.alert(t('Vehicle Added Successfully!'));
      setVehicleForm({
        customer: '',
        vehicle_type: '',
        vehicle_model: '',
        vehicle_number: '',
        transport_type: '',
      });
      setSelectedBrand(null);
      setSelectedVariant(null);
      setSelectedCustomer(null);
      if (onVehicleAdded) onVehicleAdded(response);
    } catch (error) {
      Alert.alert(t('failedAddVehicle'));
    } finally {
      setLoading(false);
    }
  };

  const selectCustomer = (customer) => {
    setSelectedCustomer(customer);
    setVehicleForm({ ...vehicleForm, customer: customer.id.toString() });
    setModalState({ ...modalState, customer: false });
    setSearchQuery('');
  };

  const clearCustomer = () => {
    setSelectedCustomer(null);
    setVehicleForm({ ...vehicleForm, customer: '' });
  };

  const selectBrand = (brand) => {
    const brandVariants = brands.filter((item) => item.brand.id === brand.id);
    setSelectedBrand(brand);
    setVariants(brandVariants);
    setModalState({ ...modalState, brand: false, variant: true });
  };

  const selectVariant = (variant) => {
    setSelectedVariant(variant);
    setVehicleForm({ ...vehicleForm, vehicle_type: variant.id });
    setModalState({ ...modalState, variant: false });
  };

  const selectTransportType = (transportType) => {
    setVehicleForm({ ...vehicleForm, transport_type: transportType.value });
    setModalState({ ...modalState, transport: false });
  };

  const selectYear = (year) => {
    setVehicleForm({ ...vehicleForm, vehicle_model: year.toString() });
    setModalState({ ...modalState, year: false });
  };

  const getTranslatedTransportType = (value) => {
    const transportType = TRANSPORT_TYPE_CHOICES.find((tt) => tt.value === value);
    return transportType ? t(transportType.value) : value;
  };

  const uniqueBrands = brands.reduce((acc, item) => {
    if (!acc.find((brand) => brand.id === item.brand.id)) {
      acc.push(item.brand);
    }
    return acc;
  }, []);

  const isCustomerDisabled = !!preselectedCustomer;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator
      keyboardShouldPersistTaps="handled"
      bounces
    >
      <View style={styles.formContainer}>
        <Text style={styles.formTitle}>{t('Add Vehicle')}</Text>

        {/* Customer */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>{t('customer')}</Text>
          <TouchableOpacity
            style={[
              styles.selector, 
              errors.customer && styles.selectorError,
              isCustomerDisabled && styles.selectorDisabled
            ]}
            onPress={() => {
              if (!isCustomerDisabled) {
                setModalState({ ...modalState, customer: true });
              }
            }}
            disabled={isCustomerDisabled}
          >
            <Text style={[styles.selectedText, !selectedCustomer && styles.placeholderText]}>
              {selectedCustomer ? selectedCustomer.name : t('selectCustomer')}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {selectedCustomer && !isCustomerDisabled && (
                <TouchableOpacity
                  style={styles.clearButton}
                  onPress={clearCustomer}
                >
                  <Ionicons name="close-circle" size={20} color="#999" />
                </TouchableOpacity>
              )}
              {!isCustomerDisabled && (
                <Ionicons name="chevron-down" size={20} color="#999" />
              )}
              {isCustomerDisabled && (
                <Ionicons name="lock-closed" size={20} color="#999" />
              )}
            </View>
          </TouchableOpacity>
          {errors.customer && <Text style={styles.errorText}>{errors.customer}</Text>}
        </View>

        {/* Variant */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>{t('variant')}</Text>
          <TouchableOpacity
            style={[styles.selector, errors.vehicle_type && styles.selectorError]}
            onPress={() => setModalState({ ...modalState, brand: true })}
          >
            {selectedVariant ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {selectedVariant.brand.image_url && (
                  <Image source={{ uri: selectedVariant.brand.image_url }} style={styles.brandImage} />
                )}
                <Text style={styles.selectedText}>{selectedVariant.full_name}</Text>
              </View>
            ) : (
              <Text style={styles.placeholderText}>{t('selectVariant')}</Text>
            )}
            <Ionicons name="chevron-down" size={20} color="#999" />
          </TouchableOpacity>
          {errors.vehicle_type && <Text style={styles.errorText}>{errors.vehicle_type}</Text>}
        </View>

        {/* Model Year */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>{t('Year')}</Text>
          <TouchableOpacity
            style={[styles.selector, errors.vehicle_model && styles.selectorError]}
            onPress={() => setModalState({ ...modalState, year: true })}
          >
            <Text style={[styles.selectedText, !vehicleForm.vehicle_model && styles.placeholderText]}>
              {vehicleForm.vehicle_model || t('Year')}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#999" />
          </TouchableOpacity>
          {errors.vehicle_model && <Text style={styles.errorText}>{errors.vehicle_model}</Text>}
        </View>

        {/* Vehicle Number */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>{t('Vehicle Number')}</Text>
          <TextInput
            style={[styles.input, errors.vehicle_number && styles.inputError]}
            placeholder={t('enterVehicleNumber')}
            placeholderTextColor="#999"
            value={vehicleForm.vehicle_number}
            onChangeText={(text) => handleVehicleChange('vehicle_number', text.toUpperCase())}
            maxLength={20}
            autoCapitalize="characters"
          />
          {errors.vehicle_number && <Text style={styles.errorText}>{errors.vehicle_number}</Text>}
        </View>

        {/* Transport Type */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>{t('Type')}</Text>
          <TouchableOpacity
            style={[styles.selector, errors.transport_type && styles.selectorError]}
            onPress={() => setModalState({ ...modalState, transport: true })}
          >
            <Text style={[styles.selectedText, !vehicleForm.transport_type && styles.placeholderText]}>
              {vehicleForm.transport_type ? getTranslatedTransportType(vehicleForm.transport_type) : t('selectTransportType')}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#999" />
          </TouchableOpacity>
          {errors.transport_type && <Text style={styles.errorText}>{errors.transport_type}</Text>}
        </View>

        {/* Button */}
        <TouchableOpacity
          style={[styles.submitButton, loading && styles.submitButtonDisabled]}
          onPress={handleVehicleSubmit}
          disabled={loading}
        >
          <Text style={styles.submitButtonText}>{loading ? t('adding') : t('Add')}</Text>
        </TouchableOpacity>
      </View>

      {/* Customer Modal */}
      <SelectionModal
        visible={modalState.customer}
        onClose={() => setModalState({ ...modalState, customer: false })}
        title={t('selectCustomerTitle')}
        data={filteredCustomers}
        onSelect={selectCustomer}
        search={{ placeholder: t('searchCustomer'), value: searchQuery }}
        onSearch={setSearchQuery}
        renderItem={(customer) => (
          <View>
            <Text style={styles.modalItemName}>{customer.name}</Text>
            <Text style={styles.modalItemDetail}>{customer.phone}</Text>
            {customer.email && <Text style={styles.modalItemDetail}>{customer.email}</Text>}
          </View>
        )}
      />

      {/* Brand Modal */}
      <SelectionModal
        visible={modalState.brand}
        onClose={() => setModalState({ ...modalState, brand: false })}
        title={t('selectBrandTitle')}
        data={uniqueBrands}
        onSelect={selectBrand}
        renderItem={(brand) => (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {brand.image_url && <Image source={{ uri: brand.image_url }} style={styles.brandImage} />}
            <Text style={styles.modalItemName}>{brand.name}</Text>
          </View>
        )}
      />

      {/* Variant Modal */}
      <SelectionModal
        visible={modalState.variant}
        onClose={() => setModalState({ ...modalState, variant: false })}
        title={t('selectVariantTitle')}
        data={variants}
        onSelect={selectVariant}
        renderItem={(variant) => (
          <View>
            <Text style={styles.modalItemName}>{variant.full_name}</Text>
            <Text style={styles.modalItemDetail}>{variant.body_type_display}</Text>
          </View>
        )}
      />

      {/* Year Modal */}
      <SelectionModal
        visible={modalState.year}
        onClose={() => setModalState({ ...modalState, year: false })}
        title={t('selectModelYearTitle')}
        data={YEAR_OPTIONS}
        onSelect={selectYear}
        renderItem={(year) => <Text style={styles.modalItemName}>{year}</Text>}
      />

      {/* Transport Type Modal */}
      <SelectionModal
        visible={modalState.transport}
        onClose={() => setModalState({ ...modalState, transport: false })}
        title={t('selectTransportTypeTitle')}
        data={TRANSPORT_TYPE_CHOICES}
        onSelect={selectTransportType}
        renderItem={(transportType) => (
          <Text style={styles.modalItemName}>{t(transportType.value)}</Text>
        )}
      />
    </ScrollView>
  );
}