import { useRouter, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { getPaymentPlans } from '../../api/Services/Payment';
import { useAuth } from '../../api/Auth/authContext';
import { Ionicons } from '@expo/vector-icons';

// Type definitions for better type safety
interface Plan {
  id: string;
  name: string;
  price: number;
  currency: string;
  duration_months: number;
  plan_type: string;
  description: string;
  is_active: boolean;
}

export default function PayNow() {
  const { logout } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const router = useRouter();
  const isMountedRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fetchAttemptRef = useRef(0);

  const handleLogout = useCallback(async () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out and choose another account/option?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            try {
              if (logout) {
                await logout();
                router.replace('/Screen/Owner/Login');
              }
            } catch (err) {
              console.error('Logout error:', err);
              Alert.alert('Error', 'Failed to log out. Please try again.');
            }
          }
        }
      ]
    );
  }, [logout, router]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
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
    }, [])
  );

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (abortControllerRef.current) {
        try {
          abortControllerRef.current.abort();
        } catch (e) {
          // Silently fail - component is unmounting
        }
      }
    };
  }, []);

  // Validate and sanitize plan data
  const validatePlan = useCallback((plan: any): Plan | null => {
    try {
      // Must have basic required fields
      if (!plan || typeof plan !== 'object') {
        return null;
      }

      // Validate name
      const name = plan.name || plan.title || plan.planName;
      if (!name || typeof name !== 'string' || name.trim() === '') {
        return null;
      }

      // Validate price
      const price = parseFloat(plan.price ?? plan.amount ?? 0);
      if (isNaN(price) || price < 0) {
        return null;
      }

      // Validate duration
      const duration = parseInt(plan.duration_months ?? plan.duration ?? 1, 10);
      if (isNaN(duration) || duration < 1) {
        return null;
      }

      return {
        id: String(plan.id || plan._id || `plan-${Date.now()}-${Math.random()}`),
        name: String(name).trim(),
        price: price,
        currency: String(plan.currency || '₹').trim(),
        duration_months: duration,
        plan_type: String(plan.plan_type || plan.type || 'standard').toLowerCase().trim(),
        description: String(plan.description || 'No description available').trim(),
        is_active: Boolean(plan.is_active ?? plan.active ?? true)
      };
    } catch (err) {
      console.error('Plan validation error:', err);
      return null;
    }
  }, []);

  const fetchPaymentPlans = useCallback(async (isRefresh = false) => {
    // Prevent multiple simultaneous fetches
    if (!isRefresh && loading && fetchAttemptRef.current > 0) {
      return;
    }

    fetchAttemptRef.current += 1;

    // Cancel previous request
    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch (e) {
        // Ignore abort errors
      }
    }

    abortControllerRef.current = new AbortController();

    try {
      if (!isMountedRef.current) return;

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      // Fetch with timeout protection
      const timeoutId = setTimeout(() => {
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }
      }, 15000); // 15 second timeout

      const response = await getPaymentPlans();
      clearTimeout(timeoutId);

      if (!isMountedRef.current) return;

      // Defensive data extraction with multiple fallback paths
      let rawData: any[] = [];
      
      try {
        if (response?.data?.data) {
          rawData = response.data.data;
        } else if (response?.data) {
          rawData = Array.isArray(response.data) ? response.data : [response.data];
        } else if (response) {
          rawData = Array.isArray(response) ? response : [response];
        }
      } catch (parseErr) {
        console.error('Data parsing error:', parseErr);
        rawData = [];
      }

      // Ensure we have an array
      if (!Array.isArray(rawData)) {
        rawData = [];
      }

      // Validate and filter plans
      const validatedPlans = rawData
        .map(validatePlan)
        .filter((plan): plan is Plan => plan !== null);

      if (!isMountedRef.current) return;

      // Update state only if mounted
      setPlans(validatedPlans);
      setError(null);
      
    } catch (err: any) {
      // Don't show error if aborted or unmounted
      if (err?.name === 'AbortError' || !isMountedRef.current) {
        return;
      }

      console.error('Fetch payment plans error:', err);

      if (!isMountedRef.current) return;

      let errorMessage = 'Unable to load payment plans';

      // Specific error handling
      if (err?.message?.toLowerCase().includes('network')) {
        errorMessage = 'Network error. Please check your connection.';
      } else if (err?.message?.toLowerCase().includes('timeout')) {
        errorMessage = 'Request timed out. Please try again.';
      } else if (err?.response?.status === 401) {
        errorMessage = 'Session expired. Please log in again.';
      } else if (err?.response?.status >= 500) {
        errorMessage = 'Server error. Please try again later.';
      }

      setError(errorMessage);
      setPlans([]);
      
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
        setRefreshing(false);
        fetchAttemptRef.current = Math.max(0, fetchAttemptRef.current - 1);
      }
    }
  }, [loading, validatePlan]);

  // Initial fetch
  useEffect(() => {
    fetchPaymentPlans(false);
  }, []);

  const handleRefresh = useCallback(() => {
    fetchPaymentPlans(true);
  }, [fetchPaymentPlans]);

  const tryAgain = useCallback(() => {
    fetchPaymentPlans(false);
  }, [fetchPaymentPlans]);

  const handleSubscribe = useCallback((plan: Plan) => {
    if (!plan?.is_active || !plan?.id) {
      Alert.alert('Unavailable', 'This plan is currently unavailable.');
      return;
    }

    try {
      // Validate all required data before navigation
      const params = {
        planId: String(plan.id),
        planName: String(plan.name),
        amount: String(plan.price),
        currency: String(plan.currency),
        duration: String(plan.duration_months),
        planType: String(plan.plan_type),
        description: String(plan.description)
      };

      // Verify all params are valid strings
      const hasInvalidParams = Object.values(params).some(
        val => val === 'undefined' || val === 'null' || val === ''
      );

      if (hasInvalidParams) {
        throw new Error('Invalid plan data');
      }

      router.push({
        pathname: './Pay',
        params
      });
    } catch (err) {
      console.error('Navigation error:', err);
      Alert.alert(
        'Error',
        'Unable to proceed with this plan. Please try again or contact support.'
      );
    }
  }, [router]);

  const getBadgeColor = useCallback((planType: string): string => {
    const type = String(planType || '').toLowerCase().trim();
    const colors: Record<string, string> = {
      premium: '#FFD700',
      basic: '#87CEEB',
      pro: '#FF6B6B',
      standard: '#98D8C8',
      trial: '#9C27B0'
    };
    return colors[type] || '#98D8C8';
  }, []);

  const renderPlanItem = useCallback(({ item }: { item: Plan }) => {
    // Safety check
    if (!item) return null;

    return (
      <View style={styles.planCard}>
        <View style={styles.cardHeader}>
          <View style={styles.planNameContainer}>
            <Text style={styles.planName} numberOfLines={2}>
              {item.name}
            </Text>
            <View 
              style={[
                styles.typeBadge, 
                { backgroundColor: getBadgeColor(item.plan_type) }
              ]}
            >
              <Text style={styles.typeBadgeText}>
                {item.plan_type.toUpperCase()}
              </Text>
            </View>
          </View>
          <View 
            style={[
              styles.statusIndicator, 
              { backgroundColor: item.is_active ? '#4CAF50' : '#F44336' }
            ]} 
          />
        </View>

        <View style={styles.priceSection}>
          <Text style={styles.currency}>{item.currency}</Text>
          <Text style={styles.price}>{item.price}</Text>
          <Text style={styles.duration}>
            / {item.duration_months} {item.duration_months === 1 ? 'month' : 'months'}
          </Text>
        </View>

        <Text style={styles.description} numberOfLines={3}>
          {item.description}
        </Text>

        <View style={styles.detailsContainer}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Duration</Text>
            <Text style={styles.detailValue}>
              {item.duration_months} {item.duration_months === 1 ? 'month' : 'months'}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Status</Text>
            <Text 
              style={[
                styles.detailValue, 
                { color: item.is_active ? '#4CAF50' : '#F44336' }
              ]}
            >
              {item.is_active ? 'Available' : 'Unavailable'}
            </Text>
          </View>
        </View>

        <TouchableOpacity 
          style={[
            styles.subscribeButton,
            !item.is_active && styles.disabledButton
          ]}
          onPress={() => handleSubscribe(item)}
          disabled={!item.is_active}
          activeOpacity={0.7}
        >
          <Text 
            style={[
              styles.subscribeButtonText,
              !item.is_active && styles.disabledButtonText
            ]}
          >
            {item.is_active ? 'Choose Plan' : 'Not Available'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }, [getBadgeColor, handleSubscribe]);

  // Safe key extractor
  const keyExtractor = useCallback((item: Plan, index: number) => {
    return item?.id || `plan-key-${index}`;
  }, []);

  // Loading state
  if (loading && !refreshing && plans.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
          <Text style={styles.loadingText}>Loading payment plans...</Text>
        </View>
      </View>
    );
  }

  // Error state (only show if no cached data)
  if (error && plans.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Oops!</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity 
            style={styles.retryButton} 
            onPress={tryAgain}
            activeOpacity={0.8}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.title}>Choose Your Plan</Text>
          <TouchableOpacity 
            style={styles.logoutButton} 
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <Ionicons name="log-out-outline" size={18} color="#EF4444" />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.subtitle}>Select the perfect plan for your needs</Text>
      </View>
      
      {plans.length > 0 ? (
        <FlatList
          data={plans}
          keyExtractor={keyExtractor}
          renderItem={renderPlanItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          initialNumToRender={5}
          maxToRenderPerBatch={5}
          windowSize={10}
          removeClippedSubviews={true}
          updateCellsBatchingPeriod={100}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={['#6366F1']}
              tintColor="#6366F1"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No Plans Available</Text>
              <Text style={styles.emptyText}>
                Check back later for new payment plans
              </Text>
            </View>
          }
        />
      ) : (
        <View style={styles.centerContainer}>
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No Plans Available</Text>
            <Text style={styles.emptyText}>
              Check back later for new payment plans
            </Text>
            <TouchableOpacity 
              style={styles.retryButton} 
              onPress={tryAgain}
              activeOpacity={0.8}
            >
              <Text style={styles.retryButtonText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F8FAFC' 
  },
  header: { 
    paddingHorizontal: 20, 
    paddingTop: 40, 
    paddingBottom: 16, 
    backgroundColor: '#FFFFFF', 
    borderBottomWidth: 1, 
    borderBottomColor: '#E2E8F0' 
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: { 
    fontSize: 24, 
    fontWeight: 'bold', 
    color: '#1A202C',
    flex: 1,
    marginRight: 10,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  logoutText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  subtitle: { 
    fontSize: 14, 
    color: '#64748B', 
  },
  centerContainer: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    padding: 20 
  },
  listContainer: { 
    padding: 16, 
    paddingBottom: 32 
  },
  planCard: { 
    backgroundColor: '#FFFFFF', 
    borderRadius: 16, 
    padding: 20, 
    marginBottom: 16, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 12, 
    elevation: 5, 
    borderWidth: 1, 
    borderColor: '#F1F5F9' 
  },
  cardHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'flex-start', 
    marginBottom: 16 
  },
  planNameContainer: { 
    flex: 1, 
    marginRight: 12 
  },
  planName: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#1A202C', 
    marginBottom: 8 
  },
  typeBadge: { 
    alignSelf: 'flex-start', 
    paddingHorizontal: 12, 
    paddingVertical: 4, 
    borderRadius: 20 
  },
  typeBadgeText: { 
    fontSize: 12, 
    fontWeight: '600', 
    color: '#1A202C', 
    letterSpacing: 0.5 
  },
  statusIndicator: { 
    width: 12, 
    height: 12, 
    borderRadius: 6, 
    marginTop: 4 
  },
  priceSection: { 
    flexDirection: 'row', 
    alignItems: 'baseline', 
    marginBottom: 16,
    flexWrap: 'wrap'
  },
  currency: { 
    fontSize: 18, 
    fontWeight: '600', 
    color: '#6366F1', 
    marginRight: 4 
  },
  price: { 
    fontSize: 32, 
    fontWeight: 'bold', 
    color: '#6366F1' 
  },
  duration: { 
    fontSize: 16, 
    color: '#64748B', 
    marginLeft: 4 
  },
  description: { 
    fontSize: 16, 
    color: '#475569', 
    lineHeight: 24, 
    marginBottom: 20 
  },
  detailsContainer: { 
    backgroundColor: '#F8FAFC', 
    borderRadius: 12, 
    padding: 16, 
    marginBottom: 20 
  },
  detailRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingVertical: 4 
  },
  detailLabel: { 
    fontSize: 14, 
    color: '#64748B', 
    fontWeight: '500' 
  },
  detailValue: { 
    fontSize: 14, 
    color: '#1A202C', 
    fontWeight: '600' 
  },
  subscribeButton: { 
    backgroundColor: '#6366F1', 
    paddingVertical: 16, 
    borderRadius: 12, 
    alignItems: 'center', 
    shadowColor: '#6366F1', 
    shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.3, 
    shadowRadius: 8, 
    elevation: 4 
  },
  disabledButton: { 
    backgroundColor: '#E2E8F0', 
    shadowOpacity: 0, 
    elevation: 0 
  },
  subscribeButtonText: { 
    color: '#FFFFFF', 
    fontSize: 16, 
    fontWeight: 'bold', 
    textTransform: 'uppercase', 
    letterSpacing: 0.5 
  },
  disabledButtonText: { 
    color: '#94A3B8' 
  },
  loadingContainer: { 
    alignItems: 'center', 
    backgroundColor: '#FFFFFF', 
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
    marginTop: 16, 
    fontSize: 16, 
    color: '#64748B', 
    fontWeight: '500' 
  },
  errorContainer: { 
    alignItems: 'center', 
    backgroundColor: '#FFFFFF', 
    padding: 32, 
    borderRadius: 16, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 8, 
    elevation: 3, 
    maxWidth: 320,
    width: '100%'
  },
  errorTitle: { 
    fontSize: 24, 
    fontWeight: 'bold', 
    color: '#EF4444', 
    marginBottom: 8 
  },
  errorText: { 
    fontSize: 16, 
    color: '#64748B', 
    textAlign: 'center', 
    marginBottom: 20, 
    lineHeight: 24 
  },
  retryButton: { 
    backgroundColor: '#6366F1', 
    paddingHorizontal: 24, 
    paddingVertical: 12, 
    borderRadius: 8,
    marginTop: 8
  },
  retryButtonText: { 
    color: '#FFFFFF', 
    fontSize: 14, 
    fontWeight: '600', 
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  emptyContainer: { 
    alignItems: 'center', 
    backgroundColor: '#FFFFFF', 
    padding: 32, 
    borderRadius: 16, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 8, 
    elevation: 3, 
    maxWidth: 320,
    width: '100%'
  },
  emptyTitle: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#1A202C', 
    marginBottom: 8 
  },
  emptyText: { 
    fontSize: 16, 
    color: '#64748B', 
    textAlign: 'center', 
    lineHeight: 24 
  }
});