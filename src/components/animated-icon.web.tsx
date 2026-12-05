import { useEffect } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  Keyframe,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import classes from './animated-icon.module.css';

const DURATION = 300;
const ICON_SIZE = 128;
const GLOW_SIZE = 201;

export function AnimatedSplashOverlay() {
  return null;
}

const backgroundKeyframe = new Keyframe({
  0: {
    transform: [{ scale: 0 }],
  },
  60: {
    transform: [{ scale: 1.2 }],
    easing: Easing.out(Easing.back(1.5)),
  },
  100: {
    transform: [{ scale: 1 }],
  },
});

const logoKeyframe = new Keyframe({
  0: {
    opacity: 0,
    transform: [{ scale: 0.85 }],
  },
  60: {
    opacity: 0,
    transform: [{ scale: 1.15 }],
  },
  100: {
    opacity: 1,
    transform: [{ scale: 1 }],
    easing: Easing.out(Easing.ease),
  },
});

const glowEntranceKeyframe = new Keyframe({
  0: {
    opacity: 0,
    transform: [{ rotate: '-180deg' }, { scale: 0.8 }],
  },
  100: {
    opacity: 1,
    transform: [{ rotate: '0deg' }, { scale: 1 }],
    easing: Easing.out(Easing.back(1.2)),
  },
});

export function AnimatedIcon() {
  const spin = useSharedValue(0);

  useEffect(() => {
    spin.value = withRepeat(
      withTiming(360, {
        duration: 12000,
        easing: Easing.linear,
      }),
      -1,
      false
    );
  }, [spin]);

  const glowSpinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  return (
    <View style={styles.iconContainer}>
      <Animated.View
        entering={glowEntranceKeyframe.duration(DURATION * 2)}
        style={styles.glowWrapper}
      >
        <Animated.View style={glowSpinStyle}>
          <Image
            style={styles.glow}
            source={require('@/assets/images/logo-glow.png')}
            contentFit="contain"
          />
        </Animated.View>
      </Animated.View>

      <Animated.View
        style={styles.background}
        entering={backgroundKeyframe.duration(DURATION)}
      >
        {/* Replace <div className={...}> with <View style={...}> if targeting native iOS/Android */}
        <div className={classes.expoLogoBackground} />
      </Animated.View>

      <Animated.View
        style={styles.imageContainer}
        entering={logoKeyframe.duration(DURATION)}
      >
        <Image
          style={styles.image}
          source={require('@/assets/images/expo-logo.png')}
          contentFit="contain"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  glowWrapper: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  glow: {
    width: GLOW_SIZE,
    height: GLOW_SIZE,
  },
  background: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: 76,
    height: 71,
  },
});
