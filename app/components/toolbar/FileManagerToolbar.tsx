/**
 * File manager toolbar component
 *
 * Provides view mode switching, sorting options, and action buttons.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useColorScheme,
  Modal,
  Pressable,
} from 'react-native';
import { SortField, SortOrder, SortOptions } from '../../../domain/models/FileItem';
import { ViewMode } from '../files/FileList';

interface FileManagerToolbarProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sortOptions: SortOptions;
  onSortChange: (options: SortOptions) => void;
  onCreateFolder?: () => void;
  onCreateFile?: () => void;
  selectedCount?: number;
  onBulkAction?: (action: 'delete' | 'copy' | 'move') => void;
}

export const FileManagerToolbar: React.FC<FileManagerToolbarProps> = ({
  viewMode,
  onViewModeChange,
  sortOptions,
  onSortChange,
  onCreateFolder,
  onCreateFile,
  selectedCount = 0,
  onBulkAction,
}) => {
  const isDark = useColorScheme() === 'dark';
  const styles = getStyles(isDark);

  const [showSortModal, setShowSortModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const sortFields = [
    { field: SortField.NAME, label: 'Name' },
    { field: SortField.SIZE, label: 'Size' },
    { field: SortField.DATE_MODIFIED, label: 'Date Modified' },
    { field: SortField.DATE_CREATED, label: 'Date Created' },
    { field: SortField.TYPE, label: 'Type' },
  ];

  const handleSortFieldChange = (field: SortField) => {
    onSortChange({
      field,
      order:
        sortOptions.field === field && sortOptions.order === SortOrder.ASC
          ? SortOrder.DESC
          : SortOrder.ASC,
    });
    setShowSortModal(false);
  };

  const getSortIcon = (field: SortField): string => {
    if (sortOptions.field !== field) return '';
    return sortOptions.order === SortOrder.ASC ? ' ↑' : ' ↓';
  };

  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        {selectedCount > 0 ? (
          <View style={styles.selectionInfo}>
            <Text style={styles.selectionText}>{selectedCount} selected</Text>
            <TouchableOpacity
              style={styles.bulkActionButton}
              onPress={() => onBulkAction?.('delete')}
            >
              <Text style={styles.bulkActionText}>🗑️</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bulkActionButton}
              onPress={() => onBulkAction?.('copy')}
            >
              <Text style={styles.bulkActionText}>📋</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bulkActionButton}
              onPress={() => onBulkAction?.('move')}
            >
              <Text style={styles.bulkActionText}>✂️</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.sortButton} onPress={() => setShowSortModal(true)}>
            <Text style={styles.sortButtonText}>
              Sort: {sortFields.find((f) => f.field === sortOptions.field)?.label}
              {getSortIcon(sortOptions.field)}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.rightSection}>
        <View style={styles.viewModeToggle}>
          <TouchableOpacity
            style={[styles.viewModeButton, viewMode === 'list' && styles.activeViewModeButton]}
            onPress={() => onViewModeChange('list')}
          >
            <Text
              style={[
                styles.viewModeButtonText,
                viewMode === 'list' && styles.activeViewModeButtonText,
              ]}
            >
              ☰
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewModeButton, viewMode === 'grid' && styles.activeViewModeButton]}
            onPress={() => onViewModeChange('grid')}
          >
            <Text
              style={[
                styles.viewModeButtonText,
                viewMode === 'grid' && styles.activeViewModeButtonText,
              ]}
            >
              ⊞
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.createButton} onPress={() => setShowCreateModal(true)}>
          <Text style={styles.createButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Sort Modal */}
      <Modal
        visible={showSortModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSortModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowSortModal(false)}>
          <View style={styles.sortModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sort by</Text>
              <TouchableOpacity onPress={() => setShowSortModal(false)}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </TouchableOpacity>
            </View>

            {sortFields.map(({ field, label }) => (
              <TouchableOpacity
                key={field}
                style={[styles.sortOption, sortOptions.field === field && styles.activeSortOption]}
                onPress={() => handleSortFieldChange(field)}
              >
                <Text
                  style={[
                    styles.sortOptionText,
                    sortOptions.field === field && styles.activeSortOptionText,
                  ]}
                >
                  {label}
                  {getSortIcon(field)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Create Modal */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowCreateModal(false)}>
          <View style={styles.createModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create New</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.createOption}
              onPress={() => {
                setShowCreateModal(false);
                onCreateFolder?.();
              }}
            >
              <Text style={styles.createOptionIcon}>📁</Text>
              <Text style={styles.createOptionText}>New Folder</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.createOption}
              onPress={() => {
                setShowCreateModal(false);
                onCreateFile?.();
              }}
            >
              <Text style={styles.createOptionIcon}>📄</Text>
              <Text style={styles.createOptionText}>New File</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
};

const getStyles = (isDark: boolean) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: isDark ? '#0d1117' : '#ffffff',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#21262d' : '#e1e4e8',
    },
    leftSection: {
      flex: 1,
    },
    rightSection: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    // Selection info
    selectionInfo: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    selectionText: {
      fontSize: 14,
      color: isDark ? '#e6edf3' : '#24292f',
      fontWeight: '500',
      marginRight: 12,
    },
    bulkActionButton: {
      padding: 8,
      marginRight: 4,
      borderRadius: 6,
      backgroundColor: isDark ? '#21262d' : '#f6f8fa',
    },
    bulkActionText: {
      fontSize: 16,
    },

    // Sort button
    sortButton: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 6,
      backgroundColor: isDark ? '#21262d' : '#f6f8fa',
      borderWidth: 1,
      borderColor: isDark ? '#30363d' : '#e1e4e8',
    },
    sortButtonText: {
      fontSize: 14,
      color: isDark ? '#e6edf3' : '#24292f',
      fontWeight: '500',
    },

    // View mode toggle
    viewModeToggle: {
      flexDirection: 'row',
      backgroundColor: isDark ? '#21262d' : '#f6f8fa',
      borderRadius: 6,
      borderWidth: 1,
      borderColor: isDark ? '#30363d' : '#e1e4e8',
      marginRight: 12,
    },
    viewModeButton: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 4,
    },
    activeViewModeButton: {
      backgroundColor: isDark ? '#58a6ff' : '#0366d6',
    },
    viewModeButtonText: {
      fontSize: 16,
      color: isDark ? '#e6edf3' : '#24292f',
    },
    activeViewModeButtonText: {
      color: '#ffffff',
    },

    // Create button
    createButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? '#238636' : '#1f883d',
      justifyContent: 'center',
      alignItems: 'center',
    },
    createButtonText: {
      fontSize: 20,
      color: '#ffffff',
      fontWeight: '500',
    },

    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    sortModal: {
      backgroundColor: isDark ? '#21262d' : '#ffffff',
      borderRadius: 12,
      margin: 20,
      minWidth: 200,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 8,
    },
    createModal: {
      backgroundColor: isDark ? '#21262d' : '#ffffff',
      borderRadius: 12,
      margin: 20,
      minWidth: 250,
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
    sortOption: {
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#30363d' : '#e1e4e8',
    },
    activeSortOption: {
      backgroundColor: isDark ? '#0d1117' : '#f6f8fa',
    },
    sortOptionText: {
      fontSize: 16,
      color: isDark ? '#e6edf3' : '#24292f',
    },
    activeSortOptionText: {
      color: isDark ? '#58a6ff' : '#0366d6',
      fontWeight: '500',
    },
    createOption: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#30363d' : '#e1e4e8',
    },
    createOptionIcon: {
      fontSize: 20,
      marginRight: 12,
    },
    createOptionText: {
      fontSize: 16,
      color: isDark ? '#e6edf3' : '#24292f',
    },
  });
