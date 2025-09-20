/**
 * Basic thumbnail repository implementation
 *
 * Generates and caches thumbnails for supported file types.
 */

import RNFS from 'react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FileItem, FileType } from '../../domain/models/FileItem';
import { IThumbnailRepository } from '../../domain/repositories/FileRepositoryInterfaces';

const THUMBNAIL_CACHE_KEY = '@SecureVault:thumbnailCache';
const THUMBNAIL_CACHE_DIR = `${RNFS.CachesDirectoryPath}/thumbnails`;
const MAX_CACHE_SIZE = 50 * 1024 * 1024; // 50MB cache limit

interface ThumbnailCacheEntry {
  filePath: string;
  thumbnailPath: string;
  fileModified: string;
  cacheTime: string;
  size: number;
}

export class BasicThumbnailRepository implements IThumbnailRepository {
  private readonly supportedTypes = [
    FileType.JPG,
    FileType.JPEG,
    FileType.PNG,
    FileType.GIF,
    FileType.BMP,
    FileType.WEBP,
  ];

  constructor() {
    this.ensureCacheDirectoryExists();
  }

  /**
   * Get thumbnail URL for a file
   */
  async getThumbnailUrl(file: FileItem): Promise<string | null> {
    try {
      if (!this.canGenerateThumbnail(file)) {
        return null;
      }

      // Check cache first
      const cachedThumbnail = await this.getCachedThumbnail(file);
      if (cachedThumbnail) {
        return `file://${cachedThumbnail}`;
      }

      // Generate thumbnail if not cached
      return await this.generateThumbnail(file);
    } catch (error) {
      console.error('Failed to get thumbnail URL:', error);
      return null;
    }
  }

  /**
   * Generate thumbnail for a file
   */
  async generateThumbnail(file: FileItem): Promise<string | null> {
    try {
      if (!this.canGenerateThumbnail(file)) {
        return null;
      }

      // For images, we'll use the original file as thumbnail for now
      // In a real implementation, you would resize the image
      const thumbnailPath = await this.createThumbnailPath(file);
      const sourcePath = this.getFullPath(file.path);

      // Check if source file exists
      const exists = await RNFS.exists(sourcePath);
      if (!exists) {
        return null;
      }

      // Copy file to thumbnail location (simplified approach)
      // In production, you'd want to resize the image
      await RNFS.copyFile(sourcePath, thumbnailPath);

      // Update cache
      await this.updateThumbnailCache(file, thumbnailPath);

      return `file://${thumbnailPath}`;
    } catch (error) {
      console.error('Failed to generate thumbnail:', error);
      return null;
    }
  }

  /**
   * Clear thumbnail cache
   */
  async clearCache(): Promise<void> {
    try {
      // Remove cache directory
      const exists = await RNFS.exists(THUMBNAIL_CACHE_DIR);
      if (exists) {
        await RNFS.unlink(THUMBNAIL_CACHE_DIR);
      }

      // Clear cache metadata
      await AsyncStorage.removeItem(THUMBNAIL_CACHE_KEY);

      // Recreate cache directory
      await this.ensureCacheDirectoryExists();
    } catch (error) {
      console.error('Failed to clear thumbnail cache:', error);
      throw new Error('Failed to clear thumbnail cache');
    }
  }

  /**
   * Get cache size information
   */
  async getCacheInfo(): Promise<{ totalSize: number; itemCount: number }> {
    try {
      const cacheMetadata = await this.getCacheMetadata();
      const totalSize = cacheMetadata.reduce((sum, entry) => sum + entry.size, 0);

      return {
        totalSize,
        itemCount: cacheMetadata.length,
      };
    } catch (error) {
      console.error('Failed to get cache info:', error);
      return { totalSize: 0, itemCount: 0 };
    }
  }

  // Private helper methods

  private canGenerateThumbnail(file: FileItem): boolean {
    return (
      !file.isFolder &&
      this.supportedTypes.includes(file.type) &&
      file.metadata.size < 10 * 1024 * 1024
    ); // 10MB limit
  }

  private getFullPath(relativePath: string): string {
    return `${RNFS.DocumentDirectoryPath}/${relativePath}`.replace(/\/+/g, '/');
  }

  private async ensureCacheDirectoryExists(): Promise<void> {
    try {
      const exists = await RNFS.exists(THUMBNAIL_CACHE_DIR);
      if (!exists) {
        await RNFS.mkdir(THUMBNAIL_CACHE_DIR);
      }
    } catch (error) {
      console.error('Failed to create thumbnail cache directory:', error);
    }
  }

  private async createThumbnailPath(file: FileItem): Promise<string> {
    // Create a unique filename based on file path and modification time
    const hash = this.simpleHash(file.path + file.metadata.dateModified.toISOString());
    const extension = file.extension || 'jpg';
    return `${THUMBNAIL_CACHE_DIR}/thumb_${hash}.${extension}`;
  }

  private async getCachedThumbnail(file: FileItem): Promise<string | null> {
    try {
      const cacheMetadata = await this.getCacheMetadata();
      const entry = cacheMetadata.find((item) => item.filePath === file.path);

      if (!entry) {
        return null;
      }

      // Check if file has been modified since thumbnail was created
      if (entry.fileModified !== file.metadata.dateModified.toISOString()) {
        // File was modified, remove stale thumbnail
        await this.removeCacheEntry(file.path);
        return null;
      }

      // Check if thumbnail file still exists
      const exists = await RNFS.exists(entry.thumbnailPath);
      if (!exists) {
        await this.removeCacheEntry(file.path);
        return null;
      }

      return entry.thumbnailPath;
    } catch (error) {
      console.error('Failed to get cached thumbnail:', error);
      return null;
    }
  }

  private async getCacheMetadata(): Promise<ThumbnailCacheEntry[]> {
    try {
      const cacheJson = await AsyncStorage.getItem(THUMBNAIL_CACHE_KEY);
      return cacheJson ? JSON.parse(cacheJson) : [];
    } catch (error) {
      console.error('Failed to get cache metadata:', error);
      return [];
    }
  }

  private async updateThumbnailCache(file: FileItem, thumbnailPath: string): Promise<void> {
    try {
      const cacheMetadata = await this.getCacheMetadata();

      // Remove existing entry for this file
      const filteredCache = cacheMetadata.filter((item) => item.filePath !== file.path);

      // Get thumbnail file size
      const thumbnailStat = await RNFS.stat(thumbnailPath);

      // Add new entry
      const newEntry: ThumbnailCacheEntry = {
        filePath: file.path,
        thumbnailPath,
        fileModified: file.metadata.dateModified.toISOString(),
        cacheTime: new Date().toISOString(),
        size: thumbnailStat.size,
      };

      filteredCache.push(newEntry);

      // Check cache size and cleanup if necessary
      await this.cleanupCacheIfNeeded(filteredCache);

      await AsyncStorage.setItem(THUMBNAIL_CACHE_KEY, JSON.stringify(filteredCache));
    } catch (error) {
      console.error('Failed to update thumbnail cache:', error);
    }
  }

  private async removeCacheEntry(filePath: string): Promise<void> {
    try {
      const cacheMetadata = await this.getCacheMetadata();
      const entry = cacheMetadata.find((item) => item.filePath === filePath);

      if (entry) {
        // Remove thumbnail file
        const exists = await RNFS.exists(entry.thumbnailPath);
        if (exists) {
          await RNFS.unlink(entry.thumbnailPath);
        }

        // Remove from cache metadata
        const filteredCache = cacheMetadata.filter((item) => item.filePath !== filePath);
        await AsyncStorage.setItem(THUMBNAIL_CACHE_KEY, JSON.stringify(filteredCache));
      }
    } catch (error) {
      console.error('Failed to remove cache entry:', error);
    }
  }

  private async cleanupCacheIfNeeded(cacheEntries: ThumbnailCacheEntry[]): Promise<void> {
    try {
      const totalSize = cacheEntries.reduce((sum, entry) => sum + entry.size, 0);

      if (totalSize <= MAX_CACHE_SIZE) {
        return;
      }

      // Sort by cache time (oldest first)
      const sortedEntries = cacheEntries.sort(
        (a, b) => new Date(a.cacheTime).getTime() - new Date(b.cacheTime).getTime(),
      );

      // Remove oldest entries until under limit
      let currentSize = totalSize;
      const entriesToKeep: ThumbnailCacheEntry[] = [];

      for (let i = sortedEntries.length - 1; i >= 0; i--) {
        const entry = sortedEntries[i];

        if (currentSize - entry.size <= MAX_CACHE_SIZE) {
          entriesToKeep.unshift(entry);
          currentSize -= entry.size;
        } else {
          // Remove this entry
          const exists = await RNFS.exists(entry.thumbnailPath);
          if (exists) {
            await RNFS.unlink(entry.thumbnailPath);
          }
        }
      }

      // Update cache entries
      cacheEntries.length = 0;
      cacheEntries.push(...entriesToKeep);
    } catch (error) {
      console.error('Failed to cleanup cache:', error);
    }
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }
}
