/**
 * File list component with list and grid view support
 *
 * Displays files and folders in either list or grid format with sorting and selection.
 */

import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Image,
  StyleSheet,
  useColorScheme,
  Alert,
} from 'react-native';
import { FileItem, formatFileSize } from '../../../domain/models/FileItem';

export type ViewMode = 'list' | 'grid';

interface FileListProps {
  files: FileItem[];
  viewMode: ViewMode;
  onFilePress: (file: FileItem) => void;
  onFileLongPress?: (file: FileItem) => void;
  onFavoriteToggle?: (file: FileItem) => void;
  selectedFiles?: Set<string>;
  isLoading?: boolean;
  emptyMessage?: string;
}

export const FileList: React.FC<FileListProps> = ({
  files,
  viewMode,
  onFilePress,
  onFileLongPress,
  onFavoriteToggle,
  selectedFiles = new Set(),
  isLoading = false,
  emptyMessage = 'No files found',
}) => {
  const isDark = useColorScheme() === 'dark';
  const styles = getStyles(isDark);

  const handleFilePress = (file: FileItem) => {
    onFilePress(file);
  };

  const handleFileLongPress = (file: FileItem) => {
    if (onFileLongPress) {
      onFileLongPress(file);
    }
  };

  const handleFavoritePress = (file: FileItem) => {
    if (onFavoriteToggle) {
      onFavoriteToggle(file);
    }
  };

  const getFileIcon = (file: FileItem): string => {
    if (file.isFolder) {
      return '📁';
    }

    // Basic file type icons (in a real app, you'd use proper icon libraries)
    switch (file.type) {
      case 'pdf':
        return '📄';
      case 'doc':
      case 'docx':
        return '📝';
      case 'xls':
      case 'xlsx':
        return '📊';
      case 'ppt':
      case 'pptx':
        return '📈';
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
      case 'bmp':
      case 'webp':
        return '🖼️';
      case 'mp4':
      case 'avi':
      case 'mov':
      case 'mkv':
        return '🎬';
      case 'mp3':
      case 'wav':
      case 'flac':
      case 'aac':
        return '🎵';
      case 'zip':
      case 'rar':
      case '7z':
      case 'tar':
        return '🗜️';
      case 'txt':
        return '📃';
      default:
        return '📄';
    }
  };

  const formatFileDate = (date: Date): string => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return 'Today';
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return `${diffDays} days ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const renderListItem = ({ item }: { item: FileItem }) => {
    const isSelected = selectedFiles.has(item.path);

    return (
      <TouchableOpacity
        style={[styles.listItem, isSelected && styles.selectedItem]}
        onPress={() => handleFilePress(item)}
        onLongPress={() => handleFileLongPress(item)}
      >
        <View style={styles.listItemContent}>
          <View style={styles.fileIconContainer}>
            {item.thumbnailUrl ? (
              <Image source={{ uri: item.thumbnailUrl }} style={styles.thumbnail} />
            ) : (
              <Text style={styles.fileIcon}>{getFileIcon(item)}</Text>
            )}
          </View>

          <View style={styles.fileInfo}>
            <Text style={styles.fileName} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.fileDetails}>
              <Text style={styles.fileSize}>
                {item.isFolder ? 'Folder' : formatFileSize(item.metadata.size)}
              </Text>
              <Text style={styles.fileSeparator}> • </Text>
              <Text style={styles.fileDate}>{formatFileDate(item.metadata.dateModified)}</Text>
            </View>
          </View>

          <View style={styles.fileActions}>
            {item.isFavorite && <Text style={styles.favoriteIcon}>⭐</Text>}
            <TouchableOpacity
              style={styles.favoriteButton}
              onPress={() => handleFavoritePress(item)}
            >
              <Text style={styles.favoriteButtonIcon}>{item.isFavorite ? '❤️' : '🤍'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderGridItem = ({ item }: { item: FileItem }) => {
    const isSelected = selectedFiles.has(item.path);

    return (
      <TouchableOpacity
        style={[styles.gridItem, isSelected && styles.selectedGridItem]}
        onPress={() => handleFilePress(item)}
        onLongPress={() => handleFileLongPress(item)}
      >
        <View style={styles.gridItemContent}>
          <View style={styles.gridThumbnailContainer}>
            {item.thumbnailUrl ? (
              <Image source={{ uri: item.thumbnailUrl }} style={styles.gridThumbnail} />
            ) : (
              <Text style={styles.gridFileIcon}>{getFileIcon(item)}</Text>
            )}
            {item.isFavorite && (
              <View style={styles.gridFavoriteIndicator}>
                <Text style={styles.gridFavoriteIcon}>⭐</Text>
              </View>
            )}
          </View>

          <Text style={styles.gridFileName} numberOfLines={2}>
            {item.name}
          </Text>

          <Text style={styles.gridFileSize}>
            {item.isFolder ? 'Folder' : formatFileSize(item.metadata.size)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const keyExtractor = (item: FileItem) => item.path;

  const numColumns = viewMode === 'grid' ? 2 : 1;
  const renderItem = viewMode === 'grid' ? renderGridItem : renderListItem;

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (files.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>{emptyMessage}</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={files}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      numColumns={numColumns}
      key={viewMode} // Force re-render when switching between list/grid
      contentContainerStyle={[styles.listContainer, viewMode === 'grid' && styles.gridContainer]}
      showsVerticalScrollIndicator={true}
    />
  );
};

const getStyles = (isDark: boolean) =>
  StyleSheet.create({
    listContainer: {
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    gridContainer: {
      paddingHorizontal: 8,
    },
    centerContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 32,
    },
    loadingText: {
      fontSize: 16,
      color: isDark ? '#8b949e' : '#656d76',
    },
    emptyText: {
      fontSize: 16,
      color: isDark ? '#8b949e' : '#656d76',
      textAlign: 'center',
    },

    // List view styles
    listItem: {
      backgroundColor: isDark ? '#21262d' : '#ffffff',
      borderRadius: 8,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: isDark ? '#30363d' : '#e1e4e8',
    },
    selectedItem: {
      borderColor: isDark ? '#58a6ff' : '#0366d6',
      backgroundColor: isDark ? '#0d1117' : '#f1f8ff',
    },
    listItemContent: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 12,
    },
    fileIconContainer: {
      width: 40,
      height: 40,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    fileIcon: {
      fontSize: 24,
    },
    thumbnail: {
      width: 36,
      height: 36,
      borderRadius: 4,
    },
    fileInfo: {
      flex: 1,
      marginRight: 8,
    },
    fileName: {
      fontSize: 16,
      fontWeight: '600',
      color: isDark ? '#e6edf3' : '#24292f',
      marginBottom: 4,
    },
    fileDetails: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    fileSize: {
      fontSize: 12,
      color: isDark ? '#8b949e' : '#656d76',
    },
    fileSeparator: {
      fontSize: 12,
      color: isDark ? '#8b949e' : '#656d76',
    },
    fileDate: {
      fontSize: 12,
      color: isDark ? '#8b949e' : '#656d76',
    },
    fileActions: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    favoriteIcon: {
      fontSize: 14,
      marginRight: 8,
    },
    favoriteButton: {
      padding: 4,
    },
    favoriteButtonIcon: {
      fontSize: 16,
    },

    // Grid view styles
    gridItem: {
      flex: 1,
      backgroundColor: isDark ? '#21262d' : '#ffffff',
      borderRadius: 8,
      margin: 8,
      borderWidth: 1,
      borderColor: isDark ? '#30363d' : '#e1e4e8',
      aspectRatio: 1,
    },
    selectedGridItem: {
      borderColor: isDark ? '#58a6ff' : '#0366d6',
      backgroundColor: isDark ? '#0d1117' : '#f1f8ff',
    },
    gridItemContent: {
      flex: 1,
      padding: 12,
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    gridThumbnailContainer: {
      position: 'relative',
      width: 60,
      height: 60,
      justifyContent: 'center',
      alignItems: 'center',
    },
    gridThumbnail: {
      width: 56,
      height: 56,
      borderRadius: 8,
    },
    gridFileIcon: {
      fontSize: 32,
    },
    gridFavoriteIndicator: {
      position: 'absolute',
      top: -4,
      right: -4,
      backgroundColor: isDark ? '#21262d' : '#ffffff',
      borderRadius: 10,
      width: 20,
      height: 20,
      justifyContent: 'center',
      alignItems: 'center',
    },
    gridFavoriteIcon: {
      fontSize: 12,
    },
    gridFileName: {
      fontSize: 14,
      fontWeight: '600',
      color: isDark ? '#e6edf3' : '#24292f',
      textAlign: 'center',
      marginTop: 8,
    },
    gridFileSize: {
      fontSize: 11,
      color: isDark ? '#8b949e' : '#656d76',
      textAlign: 'center',
      marginTop: 4,
    },
  });
