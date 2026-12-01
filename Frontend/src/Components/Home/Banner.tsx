import AppImage from '../Common/AppImage';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { api } from '../../services/api';

type BannerItem = {
  id: number | string;
  tag: string;
  title: string;
  subtitle: string;
  image: any;
  imageVariants?: import('../../utils/imageDelivery').ImageVariants;
  cta: string;
  category: string;
};

export default function Banner() {
  const { width } = useWindowDimensions();
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  // Card width matches screen width - 32px padding
  const bannerWidth = Math.max(width - 32, 280);

  // Fetch active promotional banners from Backend API
  useEffect(() => {
    let isMounted = true;
    api
      .get('/banners')
      .then((res) => {
        if (isMounted && res.data?.data && res.data.data.length > 0) {
          const apiBanners: BannerItem[] = res.data.data.map((b: any, index: number) => ({
            id: b._id || b.id || index,
            imageVariants: b.imageVariants,
            tag: b.discountText || 'SPECIAL OFFER',
            title: b.title,
            subtitle: b.subtitle || '',
            image: typeof b.image === 'string' ? { uri: b.image } : b.image,
            cta: b.buttonText || 'Order Now',
            category: b.link?.includes('category=')
              ? decodeURIComponent(b.link.split('category=')[1])
              : 'Pizza',
          }));
          setBanners(apiBanners);
        }
      })
      .catch((err) => {
        console.warn('[Banner fetch error]:', err.message);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const scrollOffset = event.nativeEvent.contentOffset.x;
    const currentIndex = Math.round(scrollOffset / bannerWidth);
    if (currentIndex >= 0 && currentIndex < banners.length) {
      setActiveIndex(currentIndex);
    }
  };

  if (loading && banners.length === 0) {
    return (
      <View style={[styles.container, { height: 180 }]}>
        <View style={[styles.card, { width: bannerWidth, justifyContent: 'center', alignItems: 'center' }]}>
          <ActivityIndicator color="#F5C66B" size="small" />
          <Text style={styles.loadingText}>Loading offers...</Text>
        </View>
      </View>
    );
  }

  if (banners.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={64}
        snapToInterval={bannerWidth}
        decelerationRate="fast"
        style={[styles.scroll, { width: bannerWidth }]}
      >
        {banners.map((banner, index) => (
          <View key={banner.id} style={[styles.card, { width: bannerWidth }]}>
            <AppImage size="banner"
              source={Math.abs(index - activeIndex) <= 1 ? banner.image : null}
              variants={Math.abs(index - activeIndex) <= 1 ? banner.imageVariants : undefined}
              resizeMode="cover"
              style={styles.image}
            />

            {/* Gradient Dark Overlay */}
            <View style={styles.overlay} />

            {/* Promotional Content */}
            <View style={styles.content}>
              <View style={styles.tagBadge}>
                <Ionicons name="sparkles" size={11} color="#0A0907" />
                <Text style={styles.tagText}>{banner.tag}</Text>
              </View>

              <Text style={styles.title}>{banner.title}</Text>
              <Text style={styles.subtitle}>{banner.subtitle}</Text>

              <TouchableOpacity
                style={styles.ctaButton}
                activeOpacity={0.8}
                onPress={() => router.push(`/menu?category=${encodeURIComponent(banner.category)}`)}
              >
                <Text style={styles.ctaText}>{banner.cta}</Text>
                <Ionicons name="arrow-forward" size={13} color="#0A0907" />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Pagination Indicator Dots */}
      {banners.length > 1 && (
        <View style={styles.dotsContainer}>
          {banners.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                activeIndex === index ? styles.activeDot : styles.inactiveDot,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 6,
    alignItems: 'center',
  },
  scroll: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  card: {
    height: 180,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#1E1810',
    borderWidth: 1,
    borderColor: '#3D311A',
  },
  loadingText: {
    color: '#A89A7C',
    fontSize: 12,
    marginTop: 8,
  },
  image: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 9, 7, 0.65)',
  },
  content: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  tagText: {
    color: '#0A0907',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  title: {
    color: '#FFF0CC',
    fontSize: 19,
    fontWeight: '800',
    lineHeight: 24,
    marginBottom: 4,
  },
  subtitle: {
    color: '#D8CBB3',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 12,
    maxWidth: '85%',
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  ctaText: {
    color: '#0A0907',
    fontSize: 11,
    fontWeight: '800',
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  dot: {
    height: 5,
    borderRadius: 3,
  },
  activeDot: {
    width: 20,
    backgroundColor: '#F5C66B',
  },
  inactiveDot: {
    width: 6,
    backgroundColor: '#382E1B',
  },
});
