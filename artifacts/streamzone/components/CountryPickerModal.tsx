import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  FlatList,
  Pressable,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COUNTRIES, CountryItem, POPULAR_COUNTRY_CODES } from '@/constants/countries';
import colors, { ThemeColors } from '@/constants/colors';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelect: (country: CountryItem) => void;
  selectedCode?: string;
  palette?: ThemeColors;
}

export const CountryPickerModal: React.FC<Props> = ({
  visible,
  onClose,
  onSelect,
  selectedCode = 'SA',
  palette = colors.dark,
}) => {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');

  // Filter countries based on query
  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return COUNTRIES;
    }
    const cleanNum = q.replace(/^\+/, '');
    return COUNTRIES.filter((c) => {
      return (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.callingCode.includes(cleanNum)
      );
    });
  }, [searchQuery]);

  const handleSelect = (country: CountryItem) => {
    onSelect(country);
    onClose();
    setSearchQuery('');
  };

  const renderCountryItem = ({ item }: { item: CountryItem }) => {
    const isSelected = item.code.toUpperCase() === selectedCode.toUpperCase();
    return (
      <Pressable
        onPress={() => handleSelect(item)}
        style={({ pressed }) => [
          styles.countryRow,
          { borderBottomColor: 'rgba(255,255,255,0.06)' },
          pressed && { backgroundColor: 'rgba(255,255,255,0.06)' },
          isSelected && { backgroundColor: 'rgba(236,72,153,0.1)' },
        ]}
      >
        <Text style={styles.flagText}>{item.flag}</Text>
        <View style={styles.nameContainer}>
          <Text style={[styles.countryName, { color: palette.foreground }]}>
            {item.name}
          </Text>
        </View>
        <View style={styles.codeContainer}>
          <Text style={[styles.callingCodeText, isSelected && { color: '#EC4899' }]}>
            +{item.callingCode}
          </Text>
          {isSelected && (
            <Ionicons name="checkmark-circle" size={18} color="#EC4899" style={{ marginLeft: 6 }} />
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: '#0F0C1B',
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.closeButton} hitSlop={12}>
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>Select Country</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color="rgba(255,255,255,0.4)" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search country or code..."
              placeholderTextColor="rgba(255,255,255,0.35)"
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color="rgba(255,255,255,0.5)" />
              </Pressable>
            )}
          </View>
        </View>

        {/* Country List */}
        <FlatList
          data={filteredCountries}
          keyExtractor={(item) => item.code}
          renderItem={renderCountryItem}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          initialNumToRender={25}
          maxToRenderPerBatch={30}
          windowSize={15}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="globe-outline" size={48} color="rgba(255,255,255,0.2)" />
              <Text style={styles.emptyText}>No country found</Text>
            </View>
          }
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
  },
  listContent: {
    paddingBottom: 24,
  },
  countryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flagText: {
    fontSize: 26,
    marginRight: 14,
  },
  nameContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  countryName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  countryNameAr: {
    fontSize: 12,
  },
  codeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  callingCodeText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 12,
  },
  emptyText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 15,
  },
});

export default CountryPickerModal;
