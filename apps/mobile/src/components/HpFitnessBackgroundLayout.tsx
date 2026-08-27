import { PropsWithChildren } from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const hpFitnessBackground = require('../../assets/images/hp-fitness-background.png');

export function HpFitnessBackgroundLayout({ children }: PropsWithChildren) {
  return (
    <View style={styles.root}>
      <ImageBackground
        source={hpFitnessBackground}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
        imageStyle={styles.backgroundImage}
      />
      <SafeAreaView edges={['top', 'bottom']} style={styles.content}>
        {children}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#FFF9F5',
  },
  backgroundImage: {
    width: '100%',
    height: '100%',
  },
  content: {
    flex: 1,
  },
});
