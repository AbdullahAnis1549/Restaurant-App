import React, { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function Searchbar() {
  const [query, setQuery] = useState('');

  const handleSearch = () => {
    if (query.trim()) {
      router.push(`/menu?search=${encodeURIComponent(query.trim())}`);
    } else {
      router.push('/menu');
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={handleSearch}
        activeOpacity={0.7}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      >
        <Ionicons name="search-outline" size={20} color="#A89A7C" />
      </TouchableOpacity>

      <TextInput
        placeholder="Search your favorite food..."
        placeholderTextColor="#8D8069"
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={handleSearch}
        returnKeyType="search"
        style={styles.input}
      />

      {query.length > 0 && (
        <TouchableOpacity
          onPress={() => setQuery('')}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Ionicons name="close-circle" size={18} color="#A89A7C" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#382D19',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    marginHorizontal: 16,
    marginVertical: 10,
  },
  input: {
    flex: 1,
    color: '#FFF0CC',
    fontSize: 13.5,
    marginLeft: 10,
    paddingVertical: 0,
  },
});
