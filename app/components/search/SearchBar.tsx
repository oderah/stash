/**
 * Search component for file filtering and searching
 *
 * Provides search input, filters, and quick actions for file discovery.
 */

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  useColorScheme,
  Modal,
  Pressable,
} from 'react-native';
import { FileType, SearchOptions } from '../../../domain/models/FileItem';

interface SearchBarProps {
  onSearch: (options: SearchOptions) => void;
  onClear: () => void;
  placeholder?: string;
  isActive?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  onSearch,
  onClear,
  placeholder = 'Search files...',
  isActive = false,
}) => {
  const isDark = useColorScheme() === 'dark';
  const styles = getStyles(isDark);

  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedFileTypes, setSelectedFileTypes] = useState<FileType[]>([]);
  const [searchInContent, setSearchInContent] = useState(false);

  const searchInputRef = useRef<TextInput>(null);

  const handleSearchSubmit = () => {
    if (searchQuery.trim()) {
      const searchOptions: SearchOptions = {
        query: searchQuery.trim(),
        fileTypes: selectedFileTypes.length > 0 ? selectedFileTypes : undefined,
        includeVault: false, // Phase 1 doesn't include vault
        searchContent: searchInContent,
        limit: 100,
      };
      onSearch(searchOptions);
    }
  };

  const handleClear = () => {
    setSearchQuery('');
    setSelectedFileTypes([]);
    setSearchInContent(false);
    onClear();
    searchInputRef.current?.blur();
  };

  const toggleFileType = (fileType: FileType) => {
    setSelectedFileTypes((prev) => {
      if (prev.includes(fileType)) {
        return prev.filter((type) => type !== fileType);
      } else {
        return [...prev, fileType];
      }
    });
  };

  const fileTypeGroups = [
    { label: 'Documents', types: [FileType.PDF, FileType.DOC, FileType.DOCX, FileType.TXT] },
    { label: 'Images', types: [FileType.JPG, FileType.PNG, FileType.GIF, FileType.WEBP] },
    { label: 'Videos', types: [FileType.MP4, FileType.AVI, FileType.MOV] },
    { label: 'Audio', types: [FileType.MP3, FileType.WAV, FileType.FLAC] },
    { label: 'Archives', types: [FileType.ZIP, FileType.RAR, FileType.SEVEN_Z] },
  ];

  return (
    <View style={styles.container}>
      <View style={[styles.searchContainer, isActive && styles.activeSearchContainer]}>
        <TextInput
          ref={searchInputRef}
          style={styles.searchInput}
          placeholder={placeholder}
          placeholderTextColor={isDark ? '#6e7681' : '#656d76'}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={handleSearchSubmit}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <View style={styles.searchActions}>
          {searchQuery.length > 0 && (
            <TouchableOpacity style={styles.clearButton} onPress={handleClear}>
              <Text style={styles.clearButtonText}>✕</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.filterButton, showFilters && styles.activeFilterButton]}
            onPress={() => setShowFilters(true)}
          >
            <Text style={styles.filterButtonText}>⚙️</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.searchButton} onPress={handleSearchSubmit}>
            <Text style={styles.searchButtonText}>🔍</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Active filters indicator */}
      {(selectedFileTypes.length > 0 || searchInContent) && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.activeFilters}
          contentContainerStyle={styles.activeFiltersContent}
        >
          {selectedFileTypes.map((fileType) => (
            <TouchableOpacity
              key={fileType}
              style={styles.activeFilterChip}
              onPress={() => toggleFileType(fileType)}
            >
              <Text style={styles.activeFilterText}>{fileType}</Text>
              <Text style={styles.removeFilterText}> ✕</Text>
            </TouchableOpacity>
          ))}

          {searchInContent && (
            <TouchableOpacity
              style={styles.activeFilterChip}
              onPress={() => setSearchInContent(false)}
            >
              <Text style={styles.activeFilterText}>Content</Text>
              <Text style={styles.removeFilterText}> ✕</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* Filters Modal */}
      <Modal
        visible={showFilters}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFilters(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowFilters(false)}>
          <View style={styles.filtersModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Search Filters</Text>
              <TouchableOpacity onPress={() => setShowFilters(false)}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>File Types</Text>
                {fileTypeGroups.map((group) => (
                  <View key={group.label} style={styles.fileTypeGroup}>
                    <Text style={styles.fileTypeGroupTitle}>{group.label}</Text>
                    <View style={styles.fileTypeOptions}>
                      {group.types.map((fileType) => (
                        <TouchableOpacity
                          key={fileType}
                          style={[
                            styles.fileTypeOption,
                            selectedFileTypes.includes(fileType) && styles.selectedFileTypeOption,
                          ]}
                          onPress={() => toggleFileType(fileType)}
                        >
                          <Text
                            style={[
                              styles.fileTypeOptionText,
                              selectedFileTypes.includes(fileType) &&
                                styles.selectedFileTypeOptionText,
                            ]}
                          >
                            {fileType.toUpperCase()}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                ))}
              </View>

              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>Search Options</Text>
                <TouchableOpacity
                  style={[styles.searchOption, searchInContent && styles.selectedSearchOption]}
                  onPress={() => setSearchInContent(!searchInContent)}
                >
                  <Text
                    style={[
                      styles.searchOptionText,
                      searchInContent && styles.selectedSearchOptionText,
                    ]}
                  >
                    Search in file content
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.clearFiltersButton}
                onPress={() => {
                  setSelectedFileTypes([]);
                  setSearchInContent(false);
                }}
              >
                <Text style={styles.clearFiltersText}>Clear All</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.applyFiltersButton}
                onPress={() => {
                  setShowFilters(false);
                  if (searchQuery.trim()) {
                    handleSearchSubmit();
                  }
                }}
              >
                <Text style={styles.applyFiltersText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
};

const getStyles = (isDark: boolean) =>
  StyleSheet.create({
    container: {
      backgroundColor: isDark ? '#0d1117' : '#ffffff',
    },
    searchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#21262d' : '#f6f8fa',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? '#30363d' : '#e1e4e8',
      margin: 16,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    activeSearchContainer: {
      borderColor: isDark ? '#58a6ff' : '#0366d6',
    },
    searchInput: {
      flex: 1,
      fontSize: 16,
      color: isDark ? '#e6edf3' : '#24292f',
      paddingVertical: 4,
    },
    searchActions: {
      flexDirection: 'row',
      alignItems: 'center',
      marginLeft: 8,
    },
    clearButton: {
      padding: 4,
      marginRight: 8,
    },
    clearButtonText: {
      fontSize: 16,
      color: isDark ? '#8b949e' : '#656d76',
    },
    filterButton: {
      padding: 4,
      marginRight: 8,
      borderRadius: 4,
    },
    activeFilterButton: {
      backgroundColor: isDark ? '#58a6ff' : '#0366d6',
    },
    filterButtonText: {
      fontSize: 16,
    },
    searchButton: {
      padding: 4,
    },
    searchButtonText: {
      fontSize: 16,
    },

    // Active filters
    activeFilters: {
      marginHorizontal: 16,
      marginBottom: 8,
    },
    activeFiltersContent: {
      paddingHorizontal: 4,
    },
    activeFilterChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#58a6ff' : '#0366d6',
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingVertical: 6,
      marginRight: 8,
    },
    activeFilterText: {
      fontSize: 12,
      color: '#ffffff',
      fontWeight: '500',
    },
    removeFilterText: {
      fontSize: 12,
      color: '#ffffff',
      marginLeft: 4,
    },

    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    filtersModal: {
      backgroundColor: isDark ? '#21262d' : '#ffffff',
      borderRadius: 12,
      margin: 20,
      maxHeight: '80%',
      width: '90%',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 8,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#30363d' : '#e1e4e8',
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: isDark ? '#e6edf3' : '#24292f',
    },
    modalCloseButton: {
      fontSize: 18,
      color: isDark ? '#8b949e' : '#656d76',
      padding: 4,
    },
    modalContent: {
      maxHeight: 400,
    },
    filterSection: {
      padding: 16,
    },
    filterSectionTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: isDark ? '#e6edf3' : '#24292f',
      marginBottom: 12,
    },
    fileTypeGroup: {
      marginBottom: 16,
    },
    fileTypeGroupTitle: {
      fontSize: 14,
      fontWeight: '500',
      color: isDark ? '#8b949e' : '#656d76',
      marginBottom: 8,
    },
    fileTypeOptions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    fileTypeOption: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: isDark ? '#30363d' : '#e1e4e8',
      backgroundColor: isDark ? '#0d1117' : '#f6f8fa',
    },
    selectedFileTypeOption: {
      backgroundColor: isDark ? '#58a6ff' : '#0366d6',
      borderColor: isDark ? '#58a6ff' : '#0366d6',
    },
    fileTypeOptionText: {
      fontSize: 12,
      color: isDark ? '#e6edf3' : '#24292f',
      fontWeight: '500',
    },
    selectedFileTypeOptionText: {
      color: '#ffffff',
    },
    searchOption: {
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? '#30363d' : '#e1e4e8',
      backgroundColor: isDark ? '#0d1117' : '#f6f8fa',
    },
    selectedSearchOption: {
      backgroundColor: isDark ? '#58a6ff' : '#0366d6',
      borderColor: isDark ? '#58a6ff' : '#0366d6',
    },
    searchOptionText: {
      fontSize: 14,
      color: isDark ? '#e6edf3' : '#24292f',
      fontWeight: '500',
    },
    selectedSearchOptionText: {
      color: '#ffffff',
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: isDark ? '#30363d' : '#e1e4e8',
    },
    clearFiltersButton: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: isDark ? '#f85149' : '#d1242f',
    },
    clearFiltersText: {
      fontSize: 14,
      color: isDark ? '#f85149' : '#d1242f',
      fontWeight: '500',
    },
    applyFiltersButton: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 6,
      backgroundColor: isDark ? '#238636' : '#1f883d',
    },
    applyFiltersText: {
      fontSize: 14,
      color: '#ffffff',
      fontWeight: '500',
    },
  });
