/**
 * File metadata repository implementation using AsyncStorage
 *
 * Manages extended metadata for files including tags, categories, notes, and custom properties.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { IFileMetadataRepository } from '../../domain/repositories/FileRepositoryInterfaces';

const METADATA_STORAGE_KEY = '@SecureVault:fileMetadata';
const TAGS_STORAGE_KEY = '@SecureVault:allTags';

interface StoredMetadata {
  [filePath: string]: Record<string, any>;
}

export class AsyncStorageFileMetadataRepository implements IFileMetadataRepository {
  /**
   * Get metadata for a file
   */
  async getMetadata(filePath: string): Promise<Record<string, any>> {
    try {
      const metadataJson = await AsyncStorage.getItem(METADATA_STORAGE_KEY);
      if (!metadataJson) {
        return {};
      }

      const allMetadata: StoredMetadata = JSON.parse(metadataJson);
      return allMetadata[filePath] || {};
    } catch (error) {
      console.error('Failed to get metadata:', error);
      return {};
    }
  }

  /**
   * Update metadata for a file
   */
  async updateMetadata(filePath: string, metadata: Record<string, any>): Promise<void> {
    try {
      const metadataJson = await AsyncStorage.getItem(METADATA_STORAGE_KEY);
      const allMetadata: StoredMetadata = metadataJson ? JSON.parse(metadataJson) : {};

      // Merge with existing metadata
      allMetadata[filePath] = {
        ...allMetadata[filePath],
        ...metadata,
        lastUpdated: new Date().toISOString(),
      };

      await AsyncStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(allMetadata));

      // Update tags collection if tags were provided
      if (metadata.tags && Array.isArray(metadata.tags)) {
        await this.updateTagsCollection(metadata.tags);
      }
    } catch (error) {
      console.error('Failed to update metadata:', error);
      throw new Error('Failed to update metadata');
    }
  }

  /**
   * Delete metadata for a file
   */
  async deleteMetadata(filePath: string): Promise<void> {
    try {
      const metadataJson = await AsyncStorage.getItem(METADATA_STORAGE_KEY);
      if (!metadataJson) {
        return;
      }

      const allMetadata: StoredMetadata = JSON.parse(metadataJson);
      delete allMetadata[filePath];

      await AsyncStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(allMetadata));
    } catch (error) {
      console.error('Failed to delete metadata:', error);
      throw new Error('Failed to delete metadata');
    }
  }

  /**
   * Get all available tags
   */
  async getAllTags(): Promise<string[]> {
    try {
      const tagsJson = await AsyncStorage.getItem(TAGS_STORAGE_KEY);
      if (!tagsJson) {
        return [];
      }

      const tags = JSON.parse(tagsJson);
      return Array.isArray(tags) ? tags : [];
    } catch (error) {
      console.error('Failed to get all tags:', error);
      return [];
    }
  }

  /**
   * Add tags to a file
   */
  async addTags(filePath: string, tags: string[]): Promise<void> {
    try {
      const existingMetadata = await this.getMetadata(filePath);
      const existingTags = existingMetadata.tags || [];

      // Merge tags, avoiding duplicates
      const uniqueTags = Array.from(new Set([...existingTags, ...tags]));

      await this.updateMetadata(filePath, {
        ...existingMetadata,
        tags: uniqueTags,
      });
    } catch (error) {
      console.error('Failed to add tags:', error);
      throw new Error('Failed to add tags');
    }
  }

  /**
   * Remove tags from a file
   */
  async removeTags(filePath: string, tags: string[]): Promise<void> {
    try {
      const existingMetadata = await this.getMetadata(filePath);
      const existingTags = existingMetadata.tags || [];

      // Remove specified tags
      const filteredTags = existingTags.filter((tag: string) => !tags.includes(tag));

      await this.updateMetadata(filePath, {
        ...existingMetadata,
        tags: filteredTags,
      });
    } catch (error) {
      console.error('Failed to remove tags:', error);
      throw new Error('Failed to remove tags');
    }
  }

  /**
   * Update the global tags collection
   */
  private async updateTagsCollection(newTags: string[]): Promise<void> {
    try {
      const existingTags = await this.getAllTags();
      const uniqueTags = Array.from(new Set([...existingTags, ...newTags]));

      await AsyncStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(uniqueTags));
    } catch (error) {
      console.error('Failed to update tags collection:', error);
    }
  }
}
