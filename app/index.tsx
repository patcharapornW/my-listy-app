import { ActivityIndicator, StyleSheet, Text, View, Image } from 'react-native'
import React, { useEffect } from 'react';
import { router } from 'expo-router';

const listy = require('@/assets/images/listy.png');

export default function Index() {
//splash screen
useEffect(() => {
  const timer = setTimeout(() => {
    router.replace("/login");
  },3000);
  return () => clearTimeout(timer);
}, [])

  return (
    <View style={styles.container}>
      <Image source={listy} style={styles.logo} />
      <Text style={styles.appname}>Listy</Text>
      <Text style={styles.tagline}>มาจดลิสต์ไปด้วยกัน !</Text>
      <ActivityIndicator size="large" color="#ff80b7"/>
    </View>
  )
}

const styles = StyleSheet.create({
  appname: {
    fontSize: 40,
    fontFamily: 'Kanit_700Bold',
    color: '#ff80b7',
    marginTop: 20,
  },
  tagline: {
    fontSize: 20,
    fontFamily: 'Kanit_400Regular',
    color: '#ff80b7',
    marginTop: 2,
    marginBottom: 20,
  },
  logo: {
    width: 150,
    height: 150,
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
})