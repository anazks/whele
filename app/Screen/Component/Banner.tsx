import React, { useEffect, useRef } from 'react';
import { Alert, Animated, Dimensions, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const { width } = Dimensions.get('window');

export default function Banner() {
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const buttonAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const textBounceAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Pulse animation for banner background
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Bounce animation for heading text
    Animated.loop(
      Animated.sequence([
        Animated.timing(textBounceAnim, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(textBounceAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Parallel animations for fade, slide, and scale
    Animated.sequence([
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 5,
          tension: 40,
          useNativeDriver: true,
        }),
      ]),
      // Delayed button animation
      Animated.timing(buttonAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim, scaleAnim, buttonAnim, pulseAnim, textBounceAnim]);

  const handleContactUs = () => {
    Alert.alert('Learn', 'Type Mobile Number or Vehicle Number to Start');
  };

  const handleExplore = () => {
    Alert.alert('Explore', 'More information about WheelSync services would be shown here!');
  };

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.banner,
          {
            opacity: fadeAnim,
            transform: [
              { translateY: slideAnim },
              { scale: scaleAnim },
              { scale: pulseAnim },
            ],
          },
        ]}
      >
        {/* Decorative elements */}
        <View style={styles.decorativeTriangle1} />
        <View style={styles.decorativeTriangle2} />
        <View style={styles.decorativeDotCluster} />

        {/* Content */}
        <View style={styles.content}>
          <Animated.Text
            style={[
              styles.heading,
              {
                transform: [{ scale: textBounceAnim }],
              },
            ]}
          >
            Wheel Alignment
          </Animated.Text>
          <Text style={styles.subHeading}>Precision Solutions</Text>
          <Text style={styles.description}>
            Keep Your Ride Smooth & Safe
          </Text>

          {/* Button Container */}
          <Animated.View
            style={[
              styles.buttonContainer,
              {
                opacity: buttonAnim,
                transform: [
                  {
                    translateY: buttonAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [10, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <TouchableOpacity
              style={[styles.button, styles.secondaryButton]}
              onPress={handleContactUs}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryButtonText}>Learn</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={handleExplore}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryButtonText}>Explore</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F0F9FF',
    paddingVertical: 12,
    marginTop: 35,
  },
  banner: {
    backgroundColor: '#1E40AF', // Solid fallback color (blue theme)
    borderRadius: 28,
    padding: 22,
    width: width * 0.94,
    maxHeight: 230,
    alignItems: 'center',
    shadowColor: '#1E40AF',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  decorativeTriangle1: {
    position: 'absolute',
    top: 15,
    left: 15,
    width: 0,
    height: 0,
    borderLeftWidth: 35,
    borderRightWidth: 35,
    borderBottomWidth: 50,
    borderStyle: 'solid',
    backgroundColor: 'transparent',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'rgba(255, 255, 255, 0.2)',
  },
  decorativeTriangle2: {
    position: 'absolute',
    bottom: 20,
    right: 15,
    width: 0,
    height: 0,
    borderLeftWidth: 25,
    borderRightWidth: 25,
    borderTopWidth: 40,
    borderStyle: 'solid',
    backgroundColor: 'transparent',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: 'rgba(255, 255, 255, 0.15)',
  },
  decorativeDotCluster: {
    position: 'absolute',
    top: '40%',
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 20,
  },
  // Add small dots for the cluster (simple View-based)
  decorativeDot1: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginRight: 3,
  },
  decorativeDot2: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  content: {
    alignItems: 'center',
    zIndex: 1,
    marginBottom: 12,
  },
  heading: {
    fontSize: 27,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 10,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 5,
    letterSpacing: 0.8,
  },
  subHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#BFDBFE',
    marginBottom: 7,
    textAlign: 'center',
    paddingHorizontal: 22,
  },
  description: {
    fontSize: 15,
    color: '#93C5FD',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 22,
    fontWeight: '400',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    justifyContent: 'center',
  },
  button: {
    flex: 1,
    maxWidth: 135,
    paddingVertical: 13,
    paddingHorizontal: 22,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  primaryButton: {
    backgroundColor: '#10B981',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});