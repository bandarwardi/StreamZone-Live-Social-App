import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Text, Pressable, TextInput, Image, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/store/authStore';
import colors from '@/constants/colors';
import { Header, Avatar, Icon } from '@/components/StreamZoneApp';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';

export default function SetupRoute() {
  const router = useRouter();
  const palette = colors.dark;
  const { user, completeProfile, uploadAvatar, uploadCover } = useAuth();
  
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [gender, setGender] = useState(user?.gender || 'Woman');
  const [date, setDate] = useState(() => {
    return user?.birthdate ? new Date(user.birthdate) : new Date('2000-01-01T00:00:00');
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(user?.coverUrl || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const formatDate = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    const currentDate = selectedDate || date;
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    setDate(currentDate);
  };

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });

    if (!result.canceled) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const pickCoverImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 8],
      quality: 0.7,
    });

    if (!result.canceled) {
      setCoverUri(result.assets[0].uri);
    }
  };

  const handleDone = async () => {
    if (displayName.length < 3) {
      setError('Display name must be at least 3 characters');
      return;
    }
    if (username.length < 3 || username.length > 20 || !/^[a-z0-9_]+$/.test(username)) {
      setError('Username must be 3-20 chars: lowercase, numbers, and underscores only');
      return;
    }
    try {
      setLoading(true);
      setError('');
      
      if (coverUri && coverUri !== user?.coverUrl) {
        await uploadCover(coverUri);
      }

      if (avatarUri) {
        await uploadAvatar(avatarUri);
      }
      
      const birthdateStr = formatDate(date);
      await completeProfile({
        username,
        displayName,
        gender,
        birthdate: birthdateStr,
        bio,
      });
      router.replace('/(tabs)/profile');
    } catch (err: any) {
      console.error(err);
      let errorMessage = 'Failed to complete profile';
      if (err.response?.data?.message) {
        errorMessage = Array.isArray(err.response.data.message) 
          ? err.response.data.message[0] 
          : err.response.data.message;
      } else if (err.message) {
        errorMessage = err.message;
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Header title="Edit Profile" palette={palette} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text style={[styles.setupEyebrow, { color: palette.primary }]}>MAKE IT YOURS</Text>
        <Text style={[styles.setupTitle, { color: palette.foreground }]}>Customize your profile.</Text>
        <Text style={[styles.authCopy, { color: palette.mutedText }]}>Update your cover banner, avatar, and personal details.</Text>
        
        {/* Cover Photo & Avatar Preview */}
        <View style={styles.coverPreviewContainer}>
          <Pressable onPress={pickCoverImage} style={styles.coverImagePressable}>
            {coverUri || user?.coverUrl ? (
              <Image source={{ uri: coverUri || user?.coverUrl }} style={styles.coverImage} />
            ) : (
              <LinearGradient colors={['#251b44', '#15102c']} style={styles.coverPlaceholder}>
                <Icon name="image-outline" size={30} color="rgba(255,255,255,0.6)" />
                <Text style={styles.coverPlaceholderText}>Tap to add Cover Photo</Text>
              </LinearGradient>
            )}
            <View style={styles.coverBadge}>
              <Icon name="camera" size={13} color="#fff" />
              <Text style={styles.coverBadgeText}>Change Cover</Text>
            </View>
          </Pressable>

          <View style={styles.setupAvatar}>
            <Avatar uri={avatarUri || user?.avatarUrl} size={88} ring />
            <Pressable onPress={pickImage} style={[styles.cameraButton, { backgroundColor: palette.primary }]}>
              <Icon name="camera" size={15} color="#fff" />
            </Pressable>
          </View>
        </View>

        {error ? <Text style={{ color: palette.destructive, marginBottom: 16 }}>{error}</Text> : null}

        <Text style={[styles.inputLabel, { color: palette.foreground }]}>Username</Text>
        <View style={[styles.authInput, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Icon name="at" size={18} color={palette.mutedForeground} />
          <TextInput 
            value={username} 
            onChangeText={setUsername} 
            placeholder="Your username" 
            placeholderTextColor={palette.mutedForeground} 
            style={[styles.authInputText, { color: palette.foreground }]} 
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <Text style={[styles.inputLabel, { color: palette.foreground }]}>Display Name</Text>
        <View style={[styles.authInput, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Icon name="person-outline" size={18} color={palette.mutedForeground} />
          <TextInput 
            value={displayName} 
            onChangeText={setDisplayName} 
            placeholder="Your display name" 
            placeholderTextColor={palette.mutedForeground} 
            style={[styles.authInputText, { color: palette.foreground }]} 
          />
        </View>

        <Text style={[styles.inputLabel, { color: palette.foreground }]}>Bio / Status</Text>
        <View style={[styles.authInput, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Icon name="create-outline" size={18} color={palette.mutedForeground} />
          <TextInput 
            value={bio} 
            onChangeText={setBio} 
            placeholder="Write a brief bio..." 
            placeholderTextColor={palette.mutedForeground} 
            style={[styles.authInputText, { color: palette.foreground }]} 
          />
        </View>

        <Text style={[styles.inputLabel, { color: palette.foreground }]}>Gender</Text>
        <View style={styles.genderRow}>
          {['Woman', 'Man'].map((item) => (
            <Pressable 
              key={item} 
              onPress={() => setGender(item)} 
              style={[styles.genderChip, { backgroundColor: gender === item ? palette.primary : palette.secondary }]}
            >
              <Text style={[styles.genderText, { color: gender === item ? '#fff' : palette.mutedText }]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.inputLabel, { color: palette.foreground }]}>Birthday</Text>
        <Pressable 
          style={[styles.authInput, { backgroundColor: palette.card, borderColor: palette.border }]}
          onPress={() => setShowDatePicker(true)}
        >
          <Icon name="calendar-outline" size={18} color={palette.mutedForeground} />
          <Text style={[styles.authInputText, { color: palette.foreground }]}>
            {formatDate(date)}
          </Text>
        </Pressable>

        {showDatePicker && (
          <DateTimePicker
            testID="dateTimePicker"
            value={date}
            mode="date"
            display="default"
            onChange={onDateChange}
            maximumDate={new Date()}
          />
        )}

        <Pressable 
          onPress={handleDone} 
          disabled={loading}
          style={[styles.authPrimary, { backgroundColor: palette.primary, opacity: loading ? 0.7 : 1 }]}
        >
          <Text style={styles.authPrimaryText}>Save profile</Text>
          <Icon name="checkmark" size={18} color="#fff" />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  setupEyebrow: { fontSize: 13, fontFamily: 'Inter_700Bold', letterSpacing: 1.5, marginBottom: 8, marginTop: 4 },
  setupTitle: { fontSize: 24, fontFamily: 'Inter_700Bold', marginBottom: 6 },
  authCopy: { fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 19, marginBottom: 16 },
  coverPreviewContainer: { position: 'relative', marginBottom: 16 },
  coverImagePressable: { height: 135, borderRadius: 18, overflow: 'hidden', backgroundColor: '#1b1534', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  coverImage: { width: '100%', height: '100%' },
  coverPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  coverPlaceholderText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  coverBadge: { position: 'absolute', top: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  coverBadgeText: { color: '#fff', fontSize: 11, fontFamily: 'Inter_600SemiBold' },
  setupAvatar: { alignSelf: 'center', marginTop: -45, position: 'relative' },
  cameraButton: { position: 'absolute', bottom: 0, right: 0, width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff' },
  inputLabel: { fontSize: 13, fontFamily: 'Inter_600SemiBold', marginBottom: 8, marginTop: 12 },
  authInput: { flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, marginBottom: 12 },
  authInputText: { flex: 1, marginLeft: 12, fontSize: 14, fontFamily: 'Inter_500Medium' },
  genderRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  genderChip: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24 },
  genderText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  authPrimary: { flexDirection: 'row', height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center', marginTop: 20 },
  authPrimaryText: { color: '#fff', fontSize: 15, fontFamily: 'Inter_600SemiBold', marginRight: 8 },
});