/**
 * Favorites repository implementation using AsyncStorage
 *
 * Manages user's favorite files with persistent storage using AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { FileItem } from '../../domain/models/FileItem';
import { IFavoritesRepository } from '../../domain/repositories/FileRepositoryInterfaces';

const FAVORITES_STORAGE_KEY = '@SecureVault:favorites';

export class AsyncStorageFavoritesRepository implements IFavoritesRepository {
  /**
   * Get all favorite files
   */
  async getFavorites(): Promise<FileItem[]> {
    try {
      const favoritesJson = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
      if (!favoritesJson) {
        return [];
      }

      const favorites = JSON.parse(favoritesJson);

      // Convert date strings back to Date objects
      return favorites.map((item: any) => ({
        ...item,
        metadata: {
          ...item.metadata,
          dateCreated: new Date(item.metadata.dateCreated),
          dateModified: new Date(item.metadata.dateModified),
          dateAccessed: item.metadata.dateAccessed
            ? new Date(item.metadata.dateAccessed)
            : undefined,
        },
      }));
    } catch (error) {
      console.error('Failed to get favorites:', error);
      return [];
    }
  }

  /**
   * Add a file to favorites
   */
  async addToFavorites(file: FileItem): Promise<void> {
    try {
      const favorites = await this.getFavorites();

      // Check if already in favorites
      const existingIndex = favorites.findIndex((item) => item.path === file.path);
      if (existingIndex !== -1) {
        // Update existing favorite
        favorites[existingIndex] = { ...file, isFavorite: true };
      } else {
        // Add new favorite
        favorites.push({ ...file, isFavorite: true });
      }

      await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch (error) {
      console.error('Failed to add to favorites:', error);
      throw new Error('Failed to add to favorites');
    }
  }

  /**
   * Remove a file from favorites
   */
  async removeFromFavorites(filePath: string): Promise<void> {
    try {
      const favorites = await this.getFavorites();
      const filteredFavorites = favorites.filter((item) => item.path !== filePath);

      await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(filteredFavorites));
    } catch (error) {
      console.error('Failed to remove from favorites:', error);
      throw new Error('Failed to remove from favorites');
    }
  }

  /**
   * Check if a file is in favorites
   */
  async isFavorite(filePath: string): Promise<boolean> {
    try {
      const favorites = await this.getFavorites();
      return favorites.some((item) => item.path === filePath);
    } catch (error) {
      console.error('Failed to check favorite status:', error);
      return false;
    }
  }
}
