import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ThemeColors } from '@/constants/colors';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  AppNotification,
} from '@/services/api';
import { socketService } from '@/services/socketService';

interface NotificationsScreenProps {
  palette: ThemeColors;
  onBack: () => void;
  onNavigate?: (screen: any, data?: any) => void;
}

type FilterCategory = 'all' | 'gifts' | 'follows' | 'system';

export function NotificationsScreen({
  palette,
  onBack,
  onNavigate,
}: NotificationsScreenProps) {
  const insets = useSafeAreaInsets();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterCategory>('all');
  const [unreadCount, setUnreadCount] = useState(0);
  const knownNotificationIds = useRef(new Set<string>());
  const liveNotifications = useRef(new Map<string, AppNotification>());

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await getNotifications(1, 50);
      const fromServer = data.notifications || [];
      const serverIds = new Set(fromServer.map((item) => item._id));
      fromServer.forEach((item) => knownNotificationIds.current.add(item._id));
      const onlyLive = [...liveNotifications.current.values()].filter((item) => !serverIds.has(item._id));
      const merged = [...fromServer, ...onlyLive]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 50);
      setNotifications(merged);
      setUnreadCount((data.unreadCount || 0) + onlyLive.filter((item) => !item.isRead).length);
    } catch (err) {
      console.error('Error fetching notifications:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleNewNotification = useCallback((value: AppNotification) => {
    if (!value?._id || knownNotificationIds.current.has(value._id)) return;
    knownNotificationIds.current.add(value._id);
    liveNotifications.current.set(value._id, value);
    setNotifications((previous) => [value, ...previous.filter((item) => item._id !== value._id)].slice(0, 50));
    if (!value.isRead) setUnreadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    socketService.on('newNotification', handleNewNotification);
    return () => socketService.off('newNotification', handleNewNotification);
  }, [handleNewNotification]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsAsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true })),
      );
      setUnreadCount(0);
    } catch (err) {
      console.error('Error marking all notifications read:', err);
    }
  };

  const handleItemPress = async (item: AppNotification) => {
    if (!item.isRead) {
      markNotificationAsRead(item._id).catch(() => {});
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }

    if (item.data?.kind === 'withdrawal' && /^[a-f\d]{24}$/i.test(item.data?.withdrawalId ?? '') && onNavigate) {
      onNavigate('withdrawal', { withdrawalId: item.data.withdrawalId });
      return;
    }
    if (item.data?.kind === 'earnings' && onNavigate) {
      onNavigate('income');
      return;
    }
    if (item.data?.broadcastId && onNavigate) {
      onNavigate('room', { broadcastId: item.data.broadcastId });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      console.error('Error deleting notification:', err);
    }
  };

  const filteredNotifications = notifications.filter((item) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'gifts') return item.type === 'GIFT_RECEIVED';
    if (activeFilter === 'follows') return item.type === 'NEW_FOLLOWER';
    if (activeFilter === 'system')
      return item.type === 'SYSTEM' || item.type === 'LEVEL_UP' ||
        item.type === 'EARNINGS_AVAILABLE' || item.type === 'WITHDRAWAL_UPDATED';
    return true;
  });

  const formatTime = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  const getIconForType = (type: string) => {
    switch (type) {
      case 'GIFT_RECEIVED':
        return { name: 'gift', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.15)' };
      case 'NEW_FOLLOWER':
        return { name: 'person-add', color: '#10B981', bg: 'rgba(16, 185, 129, 0.15)' };
      case 'PK_INVITE':
      case 'PK_RESULT':
        return { name: 'flash', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.15)' };
      case 'LEVEL_UP':
        return { name: 'trophy', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.15)' };
      case 'WITHDRAWAL_UPDATED':
        return { name: 'cash-outline', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.15)' };
      case 'EARNINGS_AVAILABLE':
        return { name: 'diamond', color: '#10B981', bg: 'rgba(16, 185, 129, 0.15)' };
      default:
        return { name: 'notifications', color: palette.primary, bg: 'rgba(244, 35, 160, 0.15)' };
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      {/* Top Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: palette.background }]}>
        <Pressable onPress={onBack} style={styles.backButton} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={palette.foreground} />
        </Pressable>
        <View style={styles.titleContainer}>
          <Text style={[styles.headerTitle, { color: palette.foreground }]}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={[styles.unreadBadge, { backgroundColor: palette.primary }]}>
              <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>
        {notifications.length > 0 && (
          <Pressable onPress={handleMarkAllRead} style={styles.markReadButton}>
            <Ionicons name="checkmark-done" size={20} color={palette.primary} />
            <Text style={[styles.markReadText, { color: palette.primary }]}>Mark all read</Text>
          </Pressable>
        )}
      </View>

      {/* Filter Tabs */}
      <View style={styles.filtersContainer}>
        {[
          { key: 'all', label: 'All' },
          { key: 'gifts', label: 'Gifts 🎁' },
          { key: 'follows', label: 'Followers 👤' },
          { key: 'system', label: 'System ⚡' },
        ].map((tab) => {
          const isActive = activeFilter === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveFilter(tab.key as FilterCategory)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: isActive ? palette.primary : palette.secondary,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  { color: isActive ? '#FFFFFF' : palette.mutedForeground, fontWeight: isActive ? '700' : '500' },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Notifications List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : filteredNotifications.length === 0 ? (
        <View style={styles.centerContainer}>
          <View style={[styles.emptyIconCircle, { backgroundColor: palette.secondary }]}>
            <Ionicons name="notifications-off-outline" size={44} color={palette.mutedForeground} />
          </View>
          <Text style={[styles.emptyTitle, { color: palette.foreground }]}>No notifications</Text>
          <Text style={[styles.emptySubtitle, { color: palette.mutedForeground }]}>
            When you receive gifts, followers, or updates, they will appear here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredNotifications}
          keyExtractor={(item) => item._id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24, paddingHorizontal: 16 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={palette.primary}
              colors={[palette.primary]}
            />
          }
          renderItem={({ item }) => {
            const iconConfig = getIconForType(item.type);
            return (
              <Pressable
                onPress={() => handleItemPress(item)}
                style={[
                  styles.notificationCard,
                  {
                    backgroundColor: item.isRead ? palette.card : 'rgba(244, 35, 160, 0.08)',
                    borderColor: item.isRead ? palette.border : 'rgba(244, 35, 160, 0.25)',
                  },
                ]}
              >
                {/* Sender Avatar or Icon */}
                {item.sender?.avatarUrl ? (
                  <Image source={{ uri: item.sender.avatarUrl }} style={styles.avatar} />
                ) : (
                  <View style={[styles.iconContainer, { backgroundColor: iconConfig.bg }]}>
                    <Ionicons name={iconConfig.name as any} size={22} color={iconConfig.color} />
                  </View>
                )}

                {/* Content */}
                <View style={styles.contentContainer}>
                  <View style={styles.cardHeader}>
                    <Text style={[styles.title, { color: palette.foreground }]}>{item.title}</Text>
                    <Text style={[styles.time, { color: palette.mutedForeground }]}>
                      {formatTime(item.createdAt)}
                    </Text>
                  </View>
                  <Text style={[styles.message, { color: palette.mutedForeground }]} numberOfLines={2}>
                    {item.message}
                  </Text>
                </View>

                {/* Unread Indicator or Delete */}
                {!item.isRead ? (
                  <View style={[styles.unreadDot, { backgroundColor: palette.primary }]} />
                ) : (
                  <Pressable
                    onPress={() => handleDelete(item._id)}
                    hitSlop={8}
                    style={styles.deleteButton}
                  >
                    <Ionicons name="trash-outline" size={16} color={palette.mutedForeground} />
                  </Pressable>
                )}
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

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
  backButton: {
    padding: 6,
    borderRadius: 12,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  unreadBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  markReadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  markReadText: {
    fontSize: 12,
    fontWeight: '700',
  },
  filtersContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  filterChipText: {
    fontSize: 12,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentContainer: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  time: {
    fontSize: 11,
  },
  message: {
    fontSize: 12,
    lineHeight: 16,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  deleteButton: {
    padding: 4,
  },
});
