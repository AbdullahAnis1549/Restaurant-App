import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { hasGoogleSignIn } from '../../services/googleAvailability.native';
import type { GoogleAuthButtonProps } from './GoogleAuthButton';
let NativeButton: typeof import('@react-native-google-signin/google-signin').GoogleSigninButton | null = null;
if (hasGoogleSignIn()) {
 try {
  // Guard native loading so opening the login screen in Expo Go remains safe.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  NativeButton = require('@react-native-google-signin/google-signin').GoogleSigninButton;
 } catch { /* The button fallback explains a missing native build when pressed. */ }
}
export default function GoogleAuthButton({ onPress, loading, disabled }: GoogleAuthButtonProps) {
 return <View style={styles.container}>
  <View style={styles.divider}><View style={styles.line} /><Text style={styles.or}>or continue with</Text><View style={styles.line} /></View>
  {NativeButton ? <NativeButton style={styles.button} size={NativeButton.Size.Wide} color={NativeButton.Color.Light} onPress={onPress} disabled={disabled || loading} /> : <TouchableOpacity style={styles.fallback} onPress={onPress} disabled={disabled || loading} accessibilityLabel="Sign in with Google"><Text style={styles.label}>Sign in with Google</Text></TouchableOpacity>}
  {loading && <ActivityIndicator style={styles.loading} color="#F5C66B" />}
 </View>;
}
const styles = StyleSheet.create({container:{marginTop:20,width:'100%'},divider:{flexDirection:'row',alignItems:'center',gap:12,marginBottom:16},line:{height:1,backgroundColor:'#352A19',flex:1},or:{fontSize:11,color:'#AD9E85'},button:{width:'100%',height:52},fallback:{height:48,borderRadius:5,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},label:{color:'#1f1f1f',fontWeight:'600',fontSize:14},loading:{marginTop:8}});
