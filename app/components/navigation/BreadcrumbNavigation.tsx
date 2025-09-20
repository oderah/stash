/**
 * Breadcrumb navigation component
 *
 * Displays the current path as clickable breadcrumbs for easy navigation.
 */

import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, useColorScheme } from 'react-native';

interface BreadcrumbItem {
  name: string;
  path: string;
}

interface BreadcrumbNavigationProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  rootName?: string;
}

export const BreadcrumbNavigation: React.FC<BreadcrumbNavigationProps> = ({
  currentPath,
  onNavigate,
  rootName = 'Home',
}) => {
  const isDark = useColorScheme() === 'dark';
  const styles = getStyles(isDark);

  // Build breadcrumb items from current path
  const buildBreadcrumbs = (): BreadcrumbItem[] => {
    const breadcrumbs: BreadcrumbItem[] = [{ name: rootName, path: '' }];

    if (currentPath && currentPath.trim() !== '') {
      const pathParts = currentPath.split('/').filter((part) => part.length > 0);
      let buildPath = '';

      pathParts.forEach((part, index) => {
        buildPath += (index > 0 ? '/' : '') + part;
        breadcrumbs.push({
          name: part,
          path: buildPath,
        });
      });
    }

    return breadcrumbs;
  };

  const breadcrumbs = buildBreadcrumbs();

  const handleBreadcrumbPress = (item: BreadcrumbItem) => {
    onNavigate(item.path);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {breadcrumbs.map((item, index) => (
          <View key={item.path} style={styles.breadcrumbContainer}>
            <TouchableOpacity
              style={[
                styles.breadcrumbItem,
                index === breadcrumbs.length - 1 && styles.currentBreadcrumb,
              ]}
              onPress={() => handleBreadcrumbPress(item)}
              disabled={index === breadcrumbs.length - 1}
            >
              <Text
                style={[
                  styles.breadcrumbText,
                  index === breadcrumbs.length - 1 && styles.currentBreadcrumbText,
                ]}
                numberOfLines={1}
              >
                {item.name}
              </Text>
            </TouchableOpacity>

            {index < breadcrumbs.length - 1 && <Text style={styles.separator}>›</Text>}
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const getStyles = (isDark: boolean) =>
  StyleSheet.create({
    container: {
      backgroundColor: isDark ? '#1c2128' : '#f6f8fa',
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#30363d' : '#e1e4e8',
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    scrollContent: {
      alignItems: 'center',
      minWidth: '100%',
    },
    breadcrumbContainer: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    breadcrumbItem: {
      paddingHorizontal: 8,
      paddingVertical: 6,
      borderRadius: 6,
      maxWidth: 120,
    },
    currentBreadcrumb: {
      backgroundColor: isDark ? '#30363d' : '#e1e4e8',
    },
    breadcrumbText: {
      fontSize: 14,
      color: isDark ? '#58a6ff' : '#0366d6',
      fontWeight: '500',
    },
    currentBreadcrumbText: {
      color: isDark ? '#e6edf3' : '#24292f',
      fontWeight: '600',
    },
    separator: {
      fontSize: 16,
      color: isDark ? '#6e7681' : '#656d76',
      marginHorizontal: 4,
      fontWeight: '300',
    },
  });
