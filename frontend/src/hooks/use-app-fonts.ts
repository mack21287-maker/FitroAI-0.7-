import { useFonts } from 'expo-font';
import {
  Jost_400Regular,
  Jost_500Medium,
  Jost_600SemiBold,
  Jost_700Bold,
} from '@expo-google-fonts/jost';

export function useAppFonts() {
  return useFonts({
    // Existing fonts (kept for backward compatibility)
    'Inter': require('../../assets/fonts/Inter-Regular.ttf'),
    'Inter-Medium': require('../../assets/fonts/Inter-Medium.ttf'),
    'Inter-SemiBold': require('../../assets/fonts/Inter-SemiBold.ttf'),
    'Inter-Bold': require('../../assets/fonts/Inter-Bold.ttf'),
    'Fraunces': require('../../assets/fonts/Fraunces-Regular.ttf'),
    'Fraunces-SemiBold': require('../../assets/fonts/Fraunces-SemiBold.ttf'),
    'Fraunces-Bold': require('../../assets/fonts/Fraunces-Bold.ttf'),
    // Jost — new primary UI font
    'Jost': Jost_400Regular,
    'Jost-Medium': Jost_500Medium,
    'Jost-SemiBold': Jost_600SemiBold,
    'Jost-Bold': Jost_700Bold,
  });
}
