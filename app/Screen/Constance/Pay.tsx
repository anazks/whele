import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import RazorpayCheckout from 'react-native-razorpay';
import { getProfile } from '../../api/Services/AuthService';
import { createOrder, verifyPayment } from '../../api/Services/Payment';
import { ExtractToken } from '../../api/Services/TokenExtract';

const { width } = Dimensions.get('window');

export default function Pay() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  const { 
    planId,
    planName,
    amount, 
    currency = '₹',
    duration, 
    planType,
    description 
  } = params;

  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const isMountedRef = useRef(true);

  // Memoized computed values
  const numericAmount = useMemo(() => {
    const parsed = parseInt(amount || '0');
    return isNaN(parsed) ? 0 : parsed;
  }, [amount]);

  const cleanPhone = useMemo(() => 
    (userData?.phone || '').toString().replace(/[^\d+]/g, ''), 
    [userData?.phone]
  );

  const isTrialPlan = useMemo(() => numericAmount === 0, [numericAmount]);

  const benefits = useMemo(() => {
    if (planType === 'yearly' || duration === '12') {
      return [
        'All Premium Features',
        'Priority Support',
        'Exclusive Content',
        'Annual Discount Applied'
      ];
    }
    return [
      'All Premium Features',
      'Standard Support',
      'Regular Updates'
    ];
  }, [planType, duration]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Initialize and fetch user data
  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      // Check trial first
      if (isTrialPlan) {
        Alert.alert(
          'Trial Plan',
          'Trial plans don\'t require payment. You will be redirected.',
          [{ 
            text: 'OK', 
            onPress: () => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(tabs)/Home');
              }
            }
          }]
        );
        setLoading(false);
        return;
      }

      // Fetch user data
      try {
        const tokenResponse = await ExtractToken();
        if (cancelled) return;

        if (tokenResponse?.id) {
          const apiResponse = await getProfile(tokenResponse.id);
          if (cancelled) return;

          console.log('Fetched profile data:', apiResponse);
          
          if (isMountedRef.current) {
            setUserData({
              id: tokenResponse.id,
              name: apiResponse?.name || 'Service Center',
              email: apiResponse?.email || 'contact@linjuwheel.com',
              address: apiResponse?.address || '123 Main Street, Thiruvananthapuram, Kerala',
              phone: apiResponse?.phone || '+91 9876543210',
              shopName: apiResponse?.shopName || 'Service Center',
              businessType: apiResponse?.businessType || 'Automobile Service',
              is_trial_active: apiResponse?.is_trial_active || false,
              is_subscription_active: apiResponse?.is_subscription_active || false,
              can_access_service: apiResponse?.can_access_service || false
            });
          }
        }
      } catch (error) {
        console.error('Profile fetch error:', error);
        
        // Demo fallback
        if (!cancelled && isMountedRef.current) {
          setUserData({
            id: 'demo',
            name: 'LINJU Wheel Service',
            email: 'contact@linjuwheel.com',
            address: '123 Main Street, Thiruvananthapuram, Kerala',
            phone: '+91 9876543210',
            shopName: 'LINJU Wheel Service Center',
            businessType: 'Automobile Service',
            is_trial_active: false,
            is_subscription_active: false,
            can_access_service: false
          });
        }
      } finally {
        if (!cancelled && isMountedRef.current) {
          setLoading(false);
        }
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [isTrialPlan, router]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/Home');
    }
  }, [router]);

  const handlePayment = useCallback(async () => {
    if (isTrialPlan) {
      handleBack();
      return;
    }

    if (!amount || !userData || numericAmount <= 0) {
      Alert.alert('Error', 'Invalid payment details. Please try again.');
      return;
    }

    if (isProcessing) return; // Prevent double clicks

    try {
      setIsProcessing(true);
      
      const response = await createOrder(numericAmount);
      console.log('Order creation response:', response);
      
      if (!response?.data?.data?.order_id) {
        throw new Error('Failed to create order');
      }
      
      const { order_id, amount: orderAmount, currency: orderCurrency, key_id } = response.data.data;
      
      if (!order_id || !key_id || typeof orderAmount !== 'number' || isNaN(orderAmount)) {
        throw new Error('Invalid order response');
      }

      const options = {
        description: `${planName || 'Premium Plan'} - ${duration} month subscription`,
        image: 'https://your-logo-url.com/logo.png',
        order_id,
        key: key_id,
        amount: Math.round(orderAmount * 100),
        currency: orderCurrency || 'INR',
        name: 'Wheel Alignment Service',
        prefill: {
          name: userData.name || '',
          email: userData.email || '',
          contact: cleanPhone
        },
        theme: { color: '#4285f4' },
        modal: {
          ondismiss: () => {
            console.log('Razorpay modal dismissed');
            if (isMountedRef.current) {
              setIsProcessing(false);
            }
          }
        },
        retry: {
          enabled: true,
          max_count: 3
        }
      };
      
      console.log('Opening Razorpay checkout');
      
      const data = await RazorpayCheckout.open(options);
      console.log('Razorpay checkout completed:', data.razorpay_payment_id);
      
      if (data.razorpay_payment_id) {
        const verification = await verifyPayment(data);
        console.log('Payment verification response:', verification);
        
        if (verification?.data?.success === true && verification.status === 200) {
          Alert.alert(
            'Success', 
            'Payment verified successfully!',
            [{ 
              text: 'OK', 
              onPress: () => router.replace('/(tabs)/Home')
            }]
          );
        } else {
          throw new Error('Payment verification failed');
        }
      }
    } catch (error) {
      console.error('Payment error:', error);
      
      if (!isMountedRef.current) return;

      let message = 'An unexpected error occurred. Please try again.';
      
      if (error.code) {
        switch (error.code) {
          case 'BAD_REQUEST_ERROR':
            message = 'Invalid request. Please check payment details.';
            break;
          case 'GATEWAY_ERROR':
            message = 'Payment gateway error. Please try again.';
            break;
          case 'NETWORK_ERROR':
            message = 'Network error. Please check your connection.';
            break;
          case 'SERVER_ERROR':
            message = 'Server error. Please try again later.';
            break;
          default:
            message = error.description || error.message || 'Unknown error';
        }
      } else if (error.message?.includes('order') || error.message?.includes('verification')) {
        message = 'Payment processing failed. Please contact support.';
      } else if (error.message?.toLowerCase().includes('subscription')) {
        message = 'You already have an active subscription. You can renew after it expires.';
      }
      
      Alert.alert('Payment Failed', message);
    } finally {
      if (isMountedRef.current) {
        setIsProcessing(false);
      }
    }
  }, [isTrialPlan, amount, userData, numericAmount, planName, duration, cleanPhone, router, handleBack, isProcessing]);

  // Early returns for loading states
  if (isTrialPlan) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.loadingCard}>
          <Text style={styles.loadingText}>Redirecting from trial plan...</Text>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.loadingCard}>
          <Text style={styles.loadingText}>Loading payment details...</Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8f9fa" />
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity 
              style={styles.backButton} 
              onPress={handleBack}
              activeOpacity={0.7}
            >
              <Text style={styles.backButtonText}>←</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Payment Details</Text>
            <View style={styles.placeholder} />
          </View>

          {/* Main Card */}
          <View style={styles.card}>
            {/* Business Info */}
            {userData && (
              <>
                <Text style={styles.sectionTitle}>Business Information</Text>
                <View style={styles.shopHeader}>
                  <Text style={styles.shopName}>{userData.shopName}</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{userData.businessType}</Text>
                  </View>
                </View>
                <View style={styles.details}>
                  <View style={styles.detailRow}>
                    <Text style={styles.label}>Owner</Text>
                    <Text style={styles.value}>{userData.name}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.label}>Email</Text>
                    <Text style={styles.value}>{userData.email}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.label}>Phone</Text>
                    <Text style={styles.value}>{userData.phone}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.label}>Address</Text>
                    <Text style={styles.value} numberOfLines={2}>{userData.address}</Text>
                  </View>
                </View>
                <View style={styles.divider} />
              </>
            )}

            {/* Subscription Details */}
            <Text style={styles.sectionTitle}>Subscription Details</Text>
            <View style={styles.planHeader}>
              <View style={styles.planInfo}>
                <Text style={styles.planName}>{planName || `${duration} Month Premium Plan`}</Text>
                {planType && (
                  <Text style={styles.planType}>
                    {planType.charAt(0).toUpperCase() + planType.slice(1)} Plan
                  </Text>
                )}
              </View>
              <Text style={styles.amount}>{currency}{numericAmount}</Text>
            </View>

            {description && (
              <View style={styles.desc}>
                <Text style={styles.descText}>{description}</Text>
              </View>
            )}

            <View style={styles.benefits}>
              <Text style={styles.benefitsTitle}>What's included:</Text>
              {benefits.map((benefit, i) => (
                <View key={i} style={styles.benefit}>
                  <Text style={styles.check}>✓</Text>
                  <Text style={styles.benefitText}>{benefit}</Text>
                </View>
              ))}
            </View>

            {duration && (
              <View style={styles.duration}>
                <Text style={styles.durationText}>
                  Duration: {duration} month{duration > 1 ? 's' : ''}
                </Text>
              </View>
            )}

            <View style={styles.divider} />

            {/* Payment Summary */}
            <Text style={styles.sectionTitle}>Payment Summary</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>
                {planName || 'Subscription'} ({duration} month{duration > 1 ? 's' : ''})
              </Text>
              <Text style={styles.summaryValue}>{currency}{numericAmount}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalValue}>{currency}{numericAmount}</Text>
            </View>
          </View>

          {/* Payment Button */}
          <View style={styles.buttons}>
            <TouchableOpacity 
              style={[styles.payBtn, isProcessing && styles.payBtnDisabled]} 
              onPress={handlePayment}
              disabled={isProcessing}
              activeOpacity={0.8}
            >
              <Text style={styles.payBtnText}>
                {isProcessing ? 'Processing...' : `Pay ${currency}${numericAmount} Now`}
              </Text>
            </TouchableOpacity>
            <Text style={styles.secure}>🔒 Secure payment powered by Razorpay</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#f8f9fa' 
  },
  loadingContainer: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    backgroundColor: '#f8f9fa' 
  },
  loadingCard: { 
    backgroundColor: 'white', 
    padding: 32, 
    borderRadius: 16, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 8, 
    elevation: 3,
    minWidth: 200
  },
  loadingText: { 
    fontSize: 16, 
    color: '#666', 
    textAlign: 'center' 
  },
  scrollView: { 
    flex: 1 
  },
  scrollContent: { 
    flexGrow: 1, 
    paddingBottom: 32 
  },
  content: { 
    flex: 1 
  },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20, 
    paddingVertical: 16, 
    backgroundColor: 'white', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0' 
  },
  backButton: { 
    width: 40, 
    height: 40, 
    borderRadius: 20, 
    backgroundColor: '#f5f5f5', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  backButtonText: { 
    fontSize: 18, 
    color: '#333', 
    fontWeight: '600' 
  },
  headerTitle: { 
    fontSize: 20, 
    fontWeight: '700', 
    color: '#333' 
  },
  placeholder: { 
    width: 40 
  },
  card: { 
    backgroundColor: 'white', 
    margin: 20, 
    borderRadius: 16, 
    padding: 20, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 8, 
    elevation: 3 
  },
  sectionTitle: { 
    fontSize: 18, 
    fontWeight: '700', 
    color: '#333', 
    marginBottom: 16,
    marginTop: 8
  },
  shopHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 8 
  },
  shopName: { 
    fontSize: 20, 
    fontWeight: '700', 
    color: '#1a1a1a', 
    flex: 1 
  },
  badge: { 
    backgroundColor: '#e3f2fd', 
    paddingHorizontal: 12, 
    paddingVertical: 4, 
    borderRadius: 12 
  },
  badgeText: { 
    fontSize: 12, 
    color: '#1976d2', 
    fontWeight: '600' 
  },
  details: { 
    gap: 12,
    marginTop: 8
  },
  detailRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'flex-start' 
  },
  label: { 
    fontSize: 14, 
    color: '#666', 
    fontWeight: '500', 
    width: 80 
  },
  value: { 
    fontSize: 14, 
    color: '#333', 
    fontWeight: '600', 
    flex: 1, 
    textAlign: 'right' 
  },
  planHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 20 
  },
  planInfo: { 
    flex: 1 
  },
  planName: { 
    fontSize: 18, 
    fontWeight: '600', 
    color: '#333' 
  },
  planType: { 
    fontSize: 14, 
    color: '#666', 
    marginTop: 4 
  },
  amount: { 
    fontSize: 24, 
    fontWeight: '800', 
    color: '#4285f4' 
  },
  desc: { 
    backgroundColor: '#f0f4ff', 
    padding: 12, 
    borderRadius: 8, 
    marginBottom: 16 
  },
  descText: { 
    fontSize: 14, 
    color: '#555', 
    lineHeight: 20 
  },
  benefits: { 
    backgroundColor: '#f8f9ff', 
    borderRadius: 12, 
    padding: 16 
  },
  benefitsTitle: { 
    fontSize: 16, 
    fontWeight: '600', 
    color: '#333', 
    marginBottom: 12 
  },
  benefit: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 8 
  },
  check: { 
    fontSize: 16, 
    color: '#4caf50', 
    fontWeight: '700', 
    marginRight: 12 
  },
  benefitText: { 
    fontSize: 14, 
    color: '#555', 
    flex: 1 
  },
  duration: { 
    marginTop: 16, 
    paddingTop: 16, 
    borderTopWidth: 1, 
    borderTopColor: '#e0e0e0' 
  },
  durationText: { 
    fontSize: 14, 
    color: '#666', 
    fontWeight: '500' 
  },
  summaryRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 12 
  },
  summaryLabel: { 
    fontSize: 15, 
    color: '#666',
    flex: 1
  },
  summaryValue: { 
    fontSize: 15, 
    color: '#333', 
    fontWeight: '600' 
  },
  divider: { 
    height: 1, 
    backgroundColor: '#e0e0e0', 
    marginVertical: 16 
  },
  totalRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center' 
  },
  totalLabel: { 
    fontSize: 18, 
    fontWeight: '700', 
    color: '#333' 
  },
  totalValue: { 
    fontSize: 20, 
    fontWeight: '800', 
    color: '#4285f4' 
  },
  buttons: { 
    paddingHorizontal: 20, 
    gap: 12 
  },
  payBtn: { 
    backgroundColor: '#4285f4', 
    paddingVertical: 16, 
    borderRadius: 16, 
    alignItems: 'center', 
    shadowColor: '#4285f4', 
    shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.3, 
    shadowRadius: 8, 
    elevation: 6 
  },
  payBtnDisabled: { 
    backgroundColor: '#ccc', 
    shadowOpacity: 0.1 
  },
  payBtnText: { 
    color: 'white', 
    fontSize: 18, 
    fontWeight: '700', 
    letterSpacing: 0.5 
  },
  secure: { 
    fontSize: 12, 
    color: '#666', 
    textAlign: 'center', 
    lineHeight: 16 
  }
});