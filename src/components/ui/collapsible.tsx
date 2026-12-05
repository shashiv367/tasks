import { SymbolView } from 'expo-symbols';
import { PropsWithChildren, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const CHEVRON_ICON = {
  ios: 'chevron.right',
  android: 'chevron_right',
  web: 'chevron_right',
} as const;

type CollapsibleProps = PropsWithChildren<{
  title: string;
  defaultOpen?: boolean;
}>;

export function Collapsible({
  children,
  title,
  defaultOpen = false,
}: CollapsibleProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const theme = useTheme();
  const rotation = useSharedValue(defaultOpen ? 90 : 0);

  useEffect(() => {
    rotation.value = withTiming(isOpen ? 90 : 0, { duration: 180 });
  }, [isOpen, rotation]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const handleToggle = () => {
    setIsOpen((prev) => !prev);
  };

  return (
    <View>
      <Pressable
        onPress={handleToggle}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: isOpen }}
        style={({ pressed }) => [
          styles.heading,
          pressed && styles.pressedHeading,
        ]}>
        <ThemedView type="backgroundElement" style={styles.button}>
          <Animated.View style={chevronStyle}>
            <SymbolView
              name={CHEVRON_ICON}
              size={14}
              weight="bold"
              tintColor={theme.text}
            />
          </Animated.View>
        </ThemedView>

        <ThemedText type="small" style={styles.title}>
          {title}
        </ThemedText>
      </Pressable>

      {isOpen && (
        <Animated.View entering={FadeIn.duration(200)}>
          <ThemedView type="backgroundElement" style={styles.content}>
            {children}
          </ThemedView>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  pressedHeading: {
    opacity: 0.7,
  },
  button: {
    width: Spacing.four,
    height: Spacing.four,
    borderRadius: Spacing.four / 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    flexShrink: 1,
  },
  content: {
    marginTop: Spacing.three,
    borderRadius: Spacing.three,
    marginLeft: Spacing.four,
    padding: Spacing.four,
  },
});
