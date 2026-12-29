import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import colors from '@/constants/colors';
import { useAuth } from '@/store/authStore';
import { createVoiceRoom, getMyActiveVoiceRoom } from '@/services/api';

const CATEGORIES = [
  { id: 'ChitChat', label: 'ChitChat & Music', icon: 'chatbubbles' },
  { id: 'Music', label: 'Music & Singing', icon: 'musical-notes' },
  { id: 'Friends', label: 'Friends & Hangout', icon: 'people' },
  { id: 'Gaming', label: 'Gaming & Fun', icon: 'game-controller' },
  { id: 'Poetry', label: 'Stories & Poetry', icon: 'book' },
];

const SEAT_OPTIONS = [4, 8, 12];

export default function CreateVoiceRoomRoute() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [title, setTitle] = useState(`${user?.displayName || user?.username || 'User'}'s Voice Party`);
  const [selectedCategory, setSelectedCategory] = useState('ChitChat');
  const [selectedSeats, setSelectedSeats] = useState<number>(8);
  const [isLoading, setIsLoading] = useState(false);
  const [existingActiveRoom, setExistingActiveRoom] = useState<any>(null);

  useEffect(() => {
    getMyActiveVoiceRoom()
      .then((room) => {
        if (room?._id) {
          setExistingActiveRoom(room);
          Alert.alert(
            'Active Room Found',
            `You already have an active voice party "${room.title}". Would you like to resume it?`,
            [
              {
                text: 'Create New Anyway',
                style: 'destructive',
              },
              {
                text: 'Resume Active Room',
                style: 'default',
                onPress: () => {
                  router.replace({
                    pathname: '/voice-room/[id]',
                    params: { id: room._id },
                  });
                },
              },
            ]
          );
        }
      })
      .catch(() => {});
  }, []);

  const handleStart = async () => {
    if (!title.trim()) {
      Alert.alert('Notice', 'Please enter a title for the voice room');
      return;
    }

    setIsLoading(true);
    try {
      const room = await createVoiceRoom({
        title: title.trim(),
        category: selectedCategory,
        maxSeats: selectedSeats,
      });

      router.replace({
        pathname: '/voice-room/[id]',
        params: { id: room._id },
      });
    } catch (err: any) {
      console.error(err);
      Alert.alert(
        'Error',
        err.response?.data?.message || 'Failed to create voice room',
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#1F1A3A', '#110D20', '#080511']}
        style={StyleSheet.absoluteFillObject}
      />

      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>Create Voice Party</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {existingActiveRoom && (
            <Pressable
              onPress={() =>
                router.replace({
                  pathname: '/voice-room/[id]',
                  params: { id: existingActiveRoom._id },
                })
              }
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: 'rgba(16,185,129,0.15)',
                borderWidth: 1.5,
                borderColor: '#10B981',
                borderRadius: 14,
                padding: 12,
                marginBottom: 16,
                gap: 10,
              }}
            >
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: '#10B981',
                }}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#10B981', fontSize: 11, fontWeight: '800' }}>
                  ACTIVE ROOM IN PROGRESS
                </Text>
                <Text
                  style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}
                  numberOfLines={1}
                >
                  {existingActiveRoom.title}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11 }}>
                  Tap here to resume instead of creating a new one
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#10B981" />
            </Pressable>
          )}

          {/* Title Input */}
          <Text style={styles.sectionLabel}>Room Title</Text>
          <View style={styles.inputCard}>
            <Ionicons name="mic-outline" size={20} color="#EC4899" />
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Enter room title..."
              placeholderTextColor="rgba(255,255,255,0.4)"
              style={styles.textInput}
              maxLength={100}
            />
          </View>

          {/* Seat Capacity Selector */}
          <Text style={styles.sectionLabel}>Number of Seats</Text>
          <View style={styles.seatsRow}>
            {SEAT_OPTIONS.map((count) => {
              const isSelected = selectedSeats === count;
              return (
                <Pressable
                  key={count}
                  onPress={() => setSelectedSeats(count)}
                  style={[
                    styles.seatOptionCard,
                    isSelected && styles.seatOptionSelected,
                  ]}
                >
                  <Ionicons
                    name="people"
                    size={22}
                    color={isSelected ? '#EC4899' : 'rgba(255,255,255,0.6)'}
                  />
                  <Text
                    style={[
                      styles.seatCountText,
                      isSelected && { color: '#EC4899' },
                    ]}
                  >
                    {count} Seats
                  </Text>
                  <Text style={styles.seatSubtext}>+ Host</Text>
                </Pressable>
              );
            })}
          </View>

          {/* Categories */}
          <Text style={styles.sectionLabel}>Room Category</Text>
          <View style={styles.categoriesGrid}>
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setSelectedCategory(cat.id)}
                  style={[
                    styles.categoryCard,
                    isSelected && styles.categoryCardSelected,
                  ]}
                >
                  <Ionicons
                    name={cat.icon as any}
                    size={20}
                    color={isSelected ? '#fff' : 'rgba(255,255,255,0.6)'}
                  />
                  <Text
                    style={[
                      styles.categoryLabel,
                      isSelected && { color: '#fff', fontWeight: '700' },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Feature Highlights */}
          <View style={styles.infoBox}>
            <Ionicons name="sparkles" size={18} color="#F59E0B" />
            <Text style={styles.infoText}>
              Multiple users can speak together in real-time, send gifts to any seat, and track the live room leaderboard!
            </Text>
          </View>
        </ScrollView>

        {/* Start Button */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Pressable
            onPress={handleStart}
            disabled={isLoading}
            style={[styles.startBtn, isLoading && { opacity: 0.7 }]}
          >
            <LinearGradient
              colors={['#EC4899', '#8B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.startGradient}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="mic" size={20} color="#fff" />
                  <Text style={styles.startBtnText}>Start Voice Room Now</Text>
                </>
              )}
            </LinearGradient>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080511',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    padding: 6,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
  },
  sectionLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    gap: 10,
  },
  textInput: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
  },
  seatsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  seatOptionCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: 4,
  },
  seatOptionSelected: {
    borderColor: '#EC4899',
    backgroundColor: 'rgba(236,72,153,0.12)',
  },
  seatCountText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  seatSubtext: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: 6,
  },
  categoryCardSelected: {
    borderColor: '#8B5CF6',
    backgroundColor: 'rgba(139,92,246,0.25)',
  },
  categoryLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245,158,11,0.1)',
    borderRadius: 14,
    padding: 12,
    marginTop: 24,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.25)',
  },
  infoText: {
    flex: 1,
    color: '#FDE68A',
    fontSize: 12,
    lineHeight: 18,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  startBtn: {
    borderRadius: 25,
    overflow: 'hidden',
  },
  startGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    gap: 8,
  },
  startBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
