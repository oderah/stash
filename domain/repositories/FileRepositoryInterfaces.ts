/**
 * Repository interfaces for file operations
 *
 * These interfaces define the contracts for file system operations,
 * providing a platform-agnostic API that can be implemented for different
 * storage backends (local file system, cloud storage, etc.)
 */

import {
  FileItem,
  FolderContents,
  SearchOptions,
  SortOptions,
  FileOperationResult,
  RecentFile,
} from '../models/FileItem';

/**
 * Core file system operations repository
 */
export interface IFileRepository {
  /**
   * Get the contents of a folder
   */
  getFolderContents(
    path: string,
    sortOptions?: SortOptions,
    limit?: number,
    offset?: number,
  ): Promise<FolderContents>;

  /**
   * Get information about a specific file or folder
   */
  getFileInfo(path: string): Promise<FileItem | null>;

  /**
   * Create a new folder
   */
  createFolder(parentPath: string, name: string): Promise<FileOperationResult>;

  /**
   * Create a new file
   */
  createFile(
    parentPath: string,
    name: string,
    content?: string | ArrayBuffer,
  ): Promise<FileOperationResult>;

  /**
   * Rename a file or folder
   */
  rename(path: string, newName: string): Promise<FileOperationResult>;

  /**
   * Delete a file or folder
   */
  delete(path: string, secure?: boolean): Promise<FileOperationResult>;

  /**
   * Copy a file or folder
   */
  copy(sourcePath: string, destinationPath: string): Promise<FileOperationResult>;

  /**
   * Move a file or folder
   */
  move(sourcePath: string, destinationPath: string): Promise<FileOperationResult>;

  /**
   * Search for files and folders
   */
  search(options: SearchOptions): Promise<FileItem[]>;

  /**
   * Check if a file or folder exists
   */
  exists(path: string): Promise<boolean>;

  /**
   * Get the root directory path
   */
  getRootPath(): Promise<string>;

  /**
   * Get available storage space
   */
  getStorageInfo(): Promise<{
    total: number;
    available: number;
    used: number;
  }>;
}

/**
 * Favorites management repository
 */
export interface IFavoritesRepository {
  /**
   * Get all favorite files
   */
  getFavorites(): Promise<FileItem[]>;

  /**
   * Add a file to favorites
   */
  addToFavorites(file: FileItem): Promise<void>;

  /**
   * Remove a file from favorites
   */
  removeFromFavorites(filePath: string): Promise<void>;

  /**
   * Check if a file is in favorites
   */
  isFavorite(filePath: string): Promise<boolean>;
}

/**
 * Recent files tracking repository
 */
export interface IRecentFilesRepository {
  /**
   * Get recent files
   */
  getRecentFiles(limit?: number): Promise<RecentFile[]>;

  /**
   * Add a file to recent files
   */
  addToRecentFiles(file: FileItem, action: 'opened' | 'created' | 'modified'): Promise<void>;

  /**
   * Clear recent files history
   */
  clearRecentFiles(): Promise<void>;

  /**
   * Remove a specific file from recent files
   */
  removeFromRecentFiles(filePath: string): Promise<void>;
}

/**
 * File metadata repository for extended properties
 */
export interface IFileMetadataRepository {
  /**
   * Get metadata for a file
   */
  getMetadata(filePath: string): Promise<Record<string, any>>;

  /**
   * Update metadata for a file
   */
  updateMetadata(filePath: string, metadata: Record<string, any>): Promise<void>;

  /**
   * Delete metadata for a file
   */
  deleteMetadata(filePath: string): Promise<void>;

  /**
   * Get all available tags
   */
  getAllTags(): Promise<string[]>;

  /**
   * Add tags to a file
   */
  addTags(filePath: string, tags: string[]): Promise<void>;

  /**
   * Remove tags from a file
   */
  removeTags(filePath: string, tags: string[]): Promise<void>;
}

/**
 * Thumbnail generation and caching repository
 */
export interface IThumbnailRepository {
  /**
   * Get thumbnail URL for a file
   */
  getThumbnailUrl(file: FileItem): Promise<string | null>;

  /**
   * Generate thumbnail for a file
   */
  generateThumbnail(file: FileItem): Promise<string | null>;

  /**
   * Clear thumbnail cache
   */
  clearCache(): Promise<void>;

  /**
   * Get cache size information
   */
  getCacheInfo(): Promise<{
    totalSize: number;
    itemCount: number;
  }>;
}

/**
 * File viewer repository for handling different file types
 */
export interface IFileViewerRepository {
  /**
   * Check if a file type can be viewed
   */
  canView(file: FileItem): boolean;

  /**
   * Get the content of a file for viewing
   */
  getFileContent(file: FileItem): Promise<string | ArrayBuffer | null>;

  /**
   * Get supported file types for viewing
   */
  getSupportedTypes(): string[];
}

/**
 * Error types for file operations
 */
export enum FileOperationError {
  FILE_NOT_FOUND = 'FILE_NOT_FOUND',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  DISK_FULL = 'DISK_FULL',
  FILE_EXISTS = 'FILE_EXISTS',
  INVALID_NAME = 'INVALID_NAME',
  INVALID_PATH = 'INVALID_PATH',
  OPERATION_FAILED = 'OPERATION_FAILED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export class FileOperationException extends Error {
  constructor(
    public readonly errorType: FileOperationError,
    message: string,
    public readonly path?: string,
    public readonly originalError?: Error,
  ) {
    super(message);
    this.name = 'FileOperationException';
  }
}
