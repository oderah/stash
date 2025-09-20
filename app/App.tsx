import React from 'react';
import { SafeAreaView, StatusBar, Text, View, useColorScheme, StyleSheet } from 'react-native';

const App: React.FC = () => {
  const isDark = useColorScheme() === 'dark';
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0b0f12' : '#ffffff' }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View style={styles.content}>
        <Text style={[styles.title, { color: isDark ? '#e6edf3' : '#0b0f12' }]}>SecureVault</Text>
        <Text style={[styles.subtitle, { color: isDark ? '#9fb1c1' : '#3b4b5a' }]}>Phase 0 scaffold</Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '700' },
  subtitle: { marginTop: 8, fontSize: 16 },
});

export default App;
