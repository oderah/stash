/**
 * Main file manager dashboard screen
 *
 * Integrates all file management components into a cohesive user interface.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  useColorScheme,
  Alert,
  SafeAreaView,
  StatusBar,
  RefreshControl,
} from 'react-native';

import { BreadcrumbNavigation } from '../components/navigation/BreadcrumbNavigation';
import { SearchBar } from '../components/search/SearchBar';
import { FileManagerToolbar } from '../components/toolbar/FileManagerToolbar';
import { FileList, ViewMode } from '../components/files/FileList';

import {
  FileItem,
  FolderContents,
  SortField,
  SortOrder,
  SortOptions,
  SearchOptions,
} from '../../domain/models/FileItem';
import { fileManagerUseCase } from '../../data/DIContainer';

interface FileManagerDashboardProps {
  initialPath?: string;
}

export const FileManagerDashboard: React.FC<FileManagerDashboardProps> = ({ initialPath = '' }) => {
  const isDark = useColorScheme() === 'dark';
  const styles = getStyles(isDark);

  // State management
  const [currentPath, setCurrentPath] = useState(initialPath);
  const [folderContents, setFolderContents] = useState<FolderContents | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // UI state
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [sortOptions, setSortOptions] = useState<SortOptions>({
    field: SortField.NAME,
    order: SortOrder.ASC,
  });
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchResults, setSearchResults] = useState<FileItem[]>([]);

  // Load folder contents
  const loadFolderContents = useCallback(
    async (path: string, refresh = false) => {
      try {
        if (refresh) {
          setIsRefreshing(true);
        } else {
          setIsLoading(true);
        }
        setError(null);

        const contents = await fileManagerUseCase().browseFolderContents(
          path,
          sortOptions,
          undefined, // No limit for now
          undefined, // No offset for now
        );

        setFolderContents(contents);
        setCurrentPath(path);
        setSelectedFiles(new Set()); // Clear selection when navigating
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load folder contents';
        setError(errorMessage);
        Alert.alert('Error', errorMessage);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [sortOptions],
  );

  // Initial load
  useEffect(() => {
    loadFolderContents(currentPath);
  }, [loadFolderContents, currentPath]);

  // Reload when sort options change
  useEffect(() => {
    if (folderContents && !isSearchActive) {
      loadFolderContents(currentPath);
    }
  }, [sortOptions]);

  // Navigation handlers
  const handleNavigate = (path: string) => {
    if (path !== currentPath) {
      setIsSearchActive(false);
      setSearchResults([]);
      loadFolderContents(path);
    }
  };

  const handleFilePress = (file: FileItem) => {
    if (file.isFolder) {
      const newPath = file.path;
      handleNavigate(newPath);
    } else {
      // TODO: Open file viewer
      Alert.alert('File Viewer', `Would open: ${file.name}`, [{ text: 'OK' }]);
    }
  };

  const handleFileLongPress = (file: FileItem) => {
    // Toggle selection
    const newSelection = new Set(selectedFiles);
    if (selectedFiles.has(file.path)) {
      newSelection.delete(file.path);
    } else {
      newSelection.add(file.path);
    }
    setSelectedFiles(newSelection);
  };

  const handleFavoriteToggle = async (file: FileItem) => {
    try {
      const newFavoriteStatus = await fileManagerUseCase().toggleFavorite(file);

      // Update the file in current view
      if (isSearchActive) {
        setSearchResults((prev) =>
          prev.map((item) =>
            item.path === file.path ? { ...item, isFavorite: newFavoriteStatus } : item,
          ),
        );
      } else if (folderContents) {
        setFolderContents((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((item) =>
                  item.path === file.path ? { ...item, isFavorite: newFavoriteStatus } : item,
                ),
              }
            : null,
        );
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to toggle favorite';
      Alert.alert('Error', errorMessage);
    }
  };

  // Search handlers
  const handleSearch = async (options: SearchOptions) => {
    try {
      setIsLoading(true);
      setError(null);

      const results = await fileManagerUseCase().searchFiles(options);
      setSearchResults(results);
      setIsSearchActive(true);
      setSelectedFiles(new Set()); // Clear selection
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Search failed';
      setError(errorMessage);
      Alert.alert('Search Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearSearch = () => {
    setIsSearchActive(false);
    setSearchResults([]);
    setSelectedFiles(new Set());
  };

  // CRUD operations
  const handleCreateFolder = () => {
    Alert.prompt(
      'New Folder',
      'Enter folder name:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create',
          onPress: async (folderName) => {
            if (folderName) {
              try {
                const result = await fileManagerUseCase().createFolder(currentPath, folderName);
                if (result.success) {
                  loadFolderContents(currentPath, true);
                } else {
                  Alert.alert('Error', result.message || 'Failed to create folder');
                }
              } catch (err) {
                const errorMessage = err instanceof Error ? err.message : 'Failed to create folder';
                Alert.alert('Error', errorMessage);
              }
            }
          },
        },
      ],
      'plain-text',
    );
  };

  const handleCreateFile = () => {
    Alert.prompt(
      'New File',
      'Enter file name:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create',
          onPress: async (fileName) => {
            if (fileName) {
              try {
                const result = await fileManagerUseCase().createFile(currentPath, fileName, '');
                if (result.success) {
                  loadFolderContents(currentPath, true);
                } else {
                  Alert.alert('Error', result.message || 'Failed to create file');
                }
              } catch (err) {
                const errorMessage = err instanceof Error ? err.message : 'Failed to create file';
                Alert.alert('Error', errorMessage);
              }
            }
          },
        },
      ],
      'plain-text',
    );
  };

  const handleBulkAction = (action: 'delete' | 'copy' | 'move') => {
    // TODO: Implement bulk actions
    Alert.alert('Bulk Action', `Would ${action} ${selectedFiles.size} files`);
  };

  const handleRefresh = () => {
    if (isSearchActive) {
      // Re-run the last search
      // TODO: Store last search options
      setIsSearchActive(false);
      setSearchResults([]);
    } else {
      loadFolderContents(currentPath, true);
    }
  };

  // Get current items to display
  const currentItems = isSearchActive ? searchResults : folderContents?.items || [];
  const emptyMessage = isSearchActive
    ? 'No files found matching your search'
    : error || 'No files in this folder';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <BreadcrumbNavigation
        currentPath={currentPath}
        onNavigate={handleNavigate}
        rootName="Files"
      />

      <SearchBar onSearch={handleSearch} onClear={handleClearSearch} isActive={isSearchActive} />

      <FileManagerToolbar
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        sortOptions={sortOptions}
        onSortChange={setSortOptions}
        onCreateFolder={handleCreateFolder}
        onCreateFile={handleCreateFile}
        selectedCount={selectedFiles.size}
        onBulkAction={handleBulkAction}
      />

      <View style={styles.contentContainer}>
        <FileList
          files={currentItems}
          viewMode={viewMode}
          onFilePress={handleFilePress}
          onFileLongPress={handleFileLongPress}
          onFavoriteToggle={handleFavoriteToggle}
          selectedFiles={selectedFiles}
          isLoading={isLoading}
          emptyMessage={emptyMessage}
        />
      </View>
    </SafeAreaView>
  );
};

const getStyles = (isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: isDark ? '#0d1117' : '#ffffff',
    },
    contentContainer: {
      flex: 1,
    },
  });
