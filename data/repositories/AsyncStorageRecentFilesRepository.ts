/**
 * Recent files repository implementation using AsyncStorage
 *
 * Tracks recently accessed files with timestamps and action types.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { FileItem, RecentFile } from '../../domain/models/FileItem';
import { IRecentFilesRepository } from '../../domain/repositories/FileRepositoryInterfaces';

const RECENT_FILES_STORAGE_KEY = '@SecureVault:recentFiles';
const MAX_RECENT_FILES = 50; // Limit to keep storage reasonable

export class AsyncStorageRecentFilesRepository implements IRecentFilesRepository {
  /**
   * Get recent files
   */
  async getRecentFiles(limit = 20): Promise<RecentFile[]> {
    try {
      const recentFilesJson = await AsyncStorage.getItem(RECENT_FILES_STORAGE_KEY);
      if (!recentFilesJson) {
        return [];
      }

      const recentFiles = JSON.parse(recentFilesJson);

      // Convert date strings back to Date objects and sort by most recent
      const processedFiles = recentFiles
        .map((item: any) => ({
          ...item,
          accessedAt: new Date(item.accessedAt),
          file: {
            ...item.file,
            metadata: {
              ...item.file.metadata,
              dateCreated: new Date(item.file.metadata.dateCreated),
              dateModified: new Date(item.file.metadata.dateModified),
              dateAccessed: item.file.metadata.dateAccessed
                ? new Date(item.file.metadata.dateAccessed)
                : undefined,
            },
          },
        }))
        .sort((a: RecentFile, b: RecentFile) => b.accessedAt.getTime() - a.accessedAt.getTime());

      return processedFiles.slice(0, limit);
    } catch (error) {
      console.error('Failed to get recent files:', error);
      return [];
    }
  }

  /**
   * Add a file to recent files
   */
  async addToRecentFiles(file: FileItem, action: 'opened' | 'created' | 'modified'): Promise<void> {
    try {
      const recentFiles = await this.getRecentFiles(MAX_RECENT_FILES);

      // Remove any existing entry for this file
      const filteredFiles = recentFiles.filter((item) => item.file.path !== file.path);

      // Add new entry at the beginning
      const newRecentFile: RecentFile = {
        file,
        accessedAt: new Date(),
        action,
      };

      filteredFiles.unshift(newRecentFile);

      // Keep only the most recent files
      const trimmedFiles = filteredFiles.slice(0, MAX_RECENT_FILES);

      await AsyncStorage.setItem(RECENT_FILES_STORAGE_KEY, JSON.stringify(trimmedFiles));
    } catch (error) {
      console.error('Failed to add to recent files:', error);
      throw new Error('Failed to add to recent files');
    }
  }

  /**
   * Clear recent files history
   */
  async clearRecentFiles(): Promise<void> {
    try {
      await AsyncStorage.removeItem(RECENT_FILES_STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear recent files:', error);
      throw new Error('Failed to clear recent files');
    }
  }

  /**
   * Remove a specific file from recent files
   */
  async removeFromRecentFiles(filePath: string): Promise<void> {
    try {
      const recentFiles = await this.getRecentFiles(MAX_RECENT_FILES);
      const filteredFiles = recentFiles.filter((item) => item.file.path !== filePath);

      await AsyncStorage.setItem(RECENT_FILES_STORAGE_KEY, JSON.stringify(filteredFiles));
    } catch (error) {
      console.error('Failed to remove from recent files:', error);
      throw new Error('Failed to remove from recent files');
    }
  }
}
