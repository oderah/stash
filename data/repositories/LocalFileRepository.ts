/**
 * Local file system repository implementation using React Native FS
 *
 * This implementation provides file operations for the device's local file system
 * using react-native-fs library for cross-platform file operations.
 */

import RNFS from 'react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  FileItem,
  FileType,
  FileMetadata,
  FolderContents,
  SearchOptions,
  SortOptions,
  SortField,
  SortOrder,
  FileOperationResult,
  getFileTypeFromExtension,
  formatFileSize,
} from '../../domain/models/FileItem';
import {
  IFileRepository,
  FileOperationError,
  FileOperationException,
} from '../../domain/repositories/FileRepositoryInterfaces';

export class LocalFileRepository implements IFileRepository {
  private readonly baseDirectory: string;

  constructor() {
    // Use DocumentDirectoryPath for user-accessible files
    this.baseDirectory = RNFS.DocumentDirectoryPath;
  }

  /**
   * Get the contents of a folder
   */
  async getFolderContents(
    path: string,
    sortOptions?: SortOptions,
    limit?: number,
    offset?: number,
  ): Promise<FolderContents> {
    try {
      const fullPath = this.getFullPath(path);

      // Check if directory exists
      const exists = await RNFS.exists(fullPath);
      if (!exists) {
        throw new FileOperationException(
          FileOperationError.FILE_NOT_FOUND,
          `Directory not found: ${path}`,
          path,
        );
      }

      // Read directory contents
      const items = await RNFS.readDir(fullPath);

      // Convert to FileItem objects
      const fileItems = await Promise.all(
        items.map(async (item) => {
          // Get full stat info for each item
          const itemStat = await RNFS.stat(item.path);
          return await this.convertToFileItem(itemStat, path);
        }),
      );

      // Apply sorting
      const sortedItems = this.sortItems(fileItems, sortOptions);

      // Apply pagination
      const startIndex = offset || 0;
      const endIndex = limit ? startIndex + limit : sortedItems.length;
      const paginatedItems = sortedItems.slice(startIndex, endIndex);

      // Get folder info
      const folderStat = await RNFS.stat(fullPath);
      const folder = await this.convertToFileItem(folderStat, this.getParentPath(path));

      return {
        folder,
        items: paginatedItems,
        totalCount: sortedItems.length,
        hasMore: endIndex < sortedItems.length,
      };
    } catch (error) {
      if (error instanceof FileOperationException) {
        throw error;
      }
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to read directory: ${error instanceof Error ? error.message : 'Unknown error'}`,
        path,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Get information about a specific file or folder
   */
  async getFileInfo(path: string): Promise<FileItem | null> {
    try {
      const fullPath = this.getFullPath(path);

      const exists = await RNFS.exists(fullPath);
      if (!exists) {
        return null;
      }

      const stat = await RNFS.stat(fullPath);
      return await this.convertToFileItem(stat, this.getParentPath(path));
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to get file info: ${error instanceof Error ? error.message : 'Unknown error'}`,
        path,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Create a new folder
   */
  async createFolder(parentPath: string, name: string): Promise<FileOperationResult> {
    try {
      const fullParentPath = this.getFullPath(parentPath);
      const newFolderPath = `${fullParentPath}/${name}`;

      // Check if folder already exists
      const exists = await RNFS.exists(newFolderPath);
      if (exists) {
        return {
          success: false,
          message: 'Folder already exists',
          error: new FileOperationException(
            FileOperationError.FILE_EXISTS,
            'Folder already exists',
          ),
        };
      }

      // Create the folder
      await RNFS.mkdir(newFolderPath);

      // Get the created folder info
      const stat = await RNFS.stat(newFolderPath);
      const updatedItem = await this.convertToFileItem(stat, parentPath);

      return {
        success: true,
        message: 'Folder created successfully',
        updatedItem,
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to create folder: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }

  /**
   * Create a new file
   */
  async createFile(
    parentPath: string,
    name: string,
    content?: string | ArrayBuffer,
  ): Promise<FileOperationResult> {
    try {
      const fullParentPath = this.getFullPath(parentPath);
      const newFilePath = `${fullParentPath}/${name}`;

      // Check if file already exists
      const exists = await RNFS.exists(newFilePath);
      if (exists) {
        return {
          success: false,
          message: 'File already exists',
          error: new FileOperationException(FileOperationError.FILE_EXISTS, 'File already exists'),
        };
      }

      // Create the file
      const fileContent = content || '';
      if (typeof fileContent === 'string') {
        await RNFS.writeFile(newFilePath, fileContent, 'utf8');
      } else {
        // For ArrayBuffer, convert to base64
        const base64Content = this.arrayBufferToBase64(fileContent);
        await RNFS.writeFile(newFilePath, base64Content, 'base64');
      }

      // Get the created file info
      const stat = await RNFS.stat(newFilePath);
      const updatedItem = await this.convertToFileItem(stat, parentPath);

      return {
        success: true,
        message: 'File created successfully',
        updatedItem,
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to create file: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }

  /**
   * Rename a file or folder
   */
  async rename(path: string, newName: string): Promise<FileOperationResult> {
    try {
      const fullPath = this.getFullPath(path);
      const parentPath = this.getParentPath(path);
      const newFullPath = `${this.getFullPath(parentPath)}/${newName}`;

      // Check if source exists
      const exists = await RNFS.exists(fullPath);
      if (!exists) {
        return {
          success: false,
          message: 'File or folder not found',
          error: new FileOperationException(
            FileOperationError.FILE_NOT_FOUND,
            'File or folder not found',
          ),
        };
      }

      // Check if destination already exists
      const destExists = await RNFS.exists(newFullPath);
      if (destExists) {
        return {
          success: false,
          message: 'A file or folder with that name already exists',
          error: new FileOperationException(
            FileOperationError.FILE_EXISTS,
            'Destination already exists',
          ),
        };
      }

      // Move the file/folder to new name
      await RNFS.moveFile(fullPath, newFullPath);

      // Get the updated item info
      const stat = await RNFS.stat(newFullPath);
      const updatedItem = await this.convertToFileItem(stat, parentPath);

      return {
        success: true,
        message: 'Item renamed successfully',
        updatedItem,
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to rename item: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }

  /**
   * Delete a file or folder
   */
  async delete(path: string, secure = false): Promise<FileOperationResult> {
    try {
      const fullPath = this.getFullPath(path);

      // Check if file/folder exists
      const exists = await RNFS.exists(fullPath);
      if (!exists) {
        return {
          success: false,
          message: 'File or folder not found',
          error: new FileOperationException(
            FileOperationError.FILE_NOT_FOUND,
            'File or folder not found',
          ),
        };
      }

      // Delete the file/folder
      await RNFS.unlink(fullPath);

      // Note: Secure deletion would require overwriting file content multiple times
      // This is a simplified implementation

      return {
        success: true,
        message: 'Item deleted successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to delete item: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }

  /**
   * Copy a file or folder
   */
  async copy(sourcePath: string, destinationPath: string): Promise<FileOperationResult> {
    try {
      const fullSourcePath = this.getFullPath(sourcePath);
      const fullDestPath = this.getFullPath(destinationPath);

      // Check if source exists
      const exists = await RNFS.exists(fullSourcePath);
      if (!exists) {
        return {
          success: false,
          message: 'Source file or folder not found',
          error: new FileOperationException(FileOperationError.FILE_NOT_FOUND, 'Source not found'),
        };
      }

      // Check if destination already exists
      const destExists = await RNFS.exists(fullDestPath);
      if (destExists) {
        return {
          success: false,
          message: 'Destination already exists',
          error: new FileOperationException(
            FileOperationError.FILE_EXISTS,
            'Destination already exists',
          ),
        };
      }

      // Copy the file/folder
      await RNFS.copyFile(fullSourcePath, fullDestPath);

      // Get the copied item info
      const stat = await RNFS.stat(fullDestPath);
      const updatedItem = await this.convertToFileItem(stat, this.getParentPath(destinationPath));

      return {
        success: true,
        message: 'Item copied successfully',
        updatedItem,
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to copy item: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }

  /**
   * Move a file or folder
   */
  async move(sourcePath: string, destinationPath: string): Promise<FileOperationResult> {
    try {
      const fullSourcePath = this.getFullPath(sourcePath);
      const fullDestPath = this.getFullPath(destinationPath);

      // Check if source exists
      const exists = await RNFS.exists(fullSourcePath);
      if (!exists) {
        return {
          success: false,
          message: 'Source file or folder not found',
          error: new FileOperationException(FileOperationError.FILE_NOT_FOUND, 'Source not found'),
        };
      }

      // Check if destination already exists
      const destExists = await RNFS.exists(fullDestPath);
      if (destExists) {
        return {
          success: false,
          message: 'Destination already exists',
          error: new FileOperationException(
            FileOperationError.FILE_EXISTS,
            'Destination already exists',
          ),
        };
      }

      // Move the file/folder
      await RNFS.moveFile(fullSourcePath, fullDestPath);

      // Get the moved item info
      const stat = await RNFS.stat(fullDestPath);
      const updatedItem = await this.convertToFileItem(stat, this.getParentPath(destinationPath));

      return {
        success: true,
        message: 'Item moved successfully',
        updatedItem,
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to move item: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error: error instanceof Error ? error : new Error('Unknown error'),
      };
    }
  }

  /**
   * Search for files and folders
   */
  async search(options: SearchOptions): Promise<FileItem[]> {
    try {
      const results: FileItem[] = [];
      const searchPath = this.baseDirectory;

      await this.searchRecursively(searchPath, '', options, results);

      // Apply limit if specified
      return options.limit ? results.slice(0, options.limit) : results;
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        undefined,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Check if a file or folder exists
   */
  async exists(path: string): Promise<boolean> {
    try {
      const fullPath = this.getFullPath(path);
      return await RNFS.exists(fullPath);
    } catch (error) {
      return false;
    }
  }

  /**
   * Get the root directory path
   */
  async getRootPath(): Promise<string> {
    return '';
  }

  /**
   * Get available storage space
   */
  async getStorageInfo(): Promise<{ total: number; available: number; used: number }> {
    try {
      const freeSpace = await RNFS.getFSInfo();
      return {
        total: freeSpace.totalSpace,
        available: freeSpace.freeSpace,
        used: freeSpace.totalSpace - freeSpace.freeSpace,
      };
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to get storage info: ${error instanceof Error ? error.message : 'Unknown error'}`,
        undefined,
        error instanceof Error ? error : undefined,
      );
    }
  }

  // Private helper methods

  private getFullPath(relativePath: string): string {
    if (!relativePath || relativePath === '') {
      return this.baseDirectory;
    }
    return `${this.baseDirectory}/${relativePath}`.replace(/\/+/g, '/');
  }

  private getParentPath(path: string): string {
    if (!path || path === '') {
      return '';
    }
    const parts = path.split('/').filter((part) => part.length > 0);
    parts.pop();
    return parts.join('/');
  }

  private async convertToFileItem(stat: RNFS.StatResult, parentPath: string): Promise<FileItem> {
    const name = stat.name || stat.path.split('/').pop() || 'Unknown';
    const extension = stat.isFile() ? name.split('.').pop()?.toLowerCase() || '' : '';
    const fileType = stat.isFile() ? getFileTypeFromExtension(extension) : FileType.FOLDER;

    // Calculate relative path
    const relativePath = stat.path.replace(this.baseDirectory, '').replace(/^\//, '');

    const metadata: FileMetadata = {
      size: stat.size,
      dateCreated: new Date(stat.ctime || stat.mtime),
      dateModified: new Date(stat.mtime),
      dateAccessed: new Date(stat.mtime), // RNFS doesn't provide atime
    };

    return {
      id: stat.path,
      name,
      path: relativePath,
      parentPath,
      type: fileType,
      isFolder: stat.isDirectory(),
      metadata,
      isFavorite: false, // Will be set by use case
      isInVault: false, // Will be set by vault logic
      extension,
    };
  }

  private sortItems(items: FileItem[], sortOptions?: SortOptions): FileItem[] {
    if (!sortOptions) {
      // Default sort: folders first, then by name
      return items.sort((a, b) => {
        if (a.isFolder && !b.isFolder) return -1;
        if (!a.isFolder && b.isFolder) return 1;
        return a.name.localeCompare(b.name);
      });
    }

    return items.sort((a, b) => {
      let comparison = 0;

      switch (sortOptions.field) {
        case SortField.NAME:
          comparison = a.name.localeCompare(b.name);
          break;
        case SortField.SIZE:
          comparison = a.metadata.size - b.metadata.size;
          break;
        case SortField.DATE_MODIFIED:
          comparison = a.metadata.dateModified.getTime() - b.metadata.dateModified.getTime();
          break;
        case SortField.DATE_CREATED:
          comparison = a.metadata.dateCreated.getTime() - b.metadata.dateCreated.getTime();
          break;
        case SortField.TYPE:
          comparison = a.type.localeCompare(b.type);
          break;
      }

      // Always put folders first, regardless of sort order
      if (a.isFolder && !b.isFolder) return -1;
      if (!a.isFolder && b.isFolder) return 1;

      return sortOptions.order === SortOrder.DESC ? -comparison : comparison;
    });
  }

  private async searchRecursively(
    currentPath: string,
    relativePath: string,
    options: SearchOptions,
    results: FileItem[],
  ): Promise<void> {
    try {
      const items = await RNFS.readDir(currentPath);

      for (const item of items) {
        const itemRelativePath = relativePath ? `${relativePath}/${item.name}` : item.name;

        // Get full stat info for filtering
        const itemStat = await RNFS.stat(item.path);
        const fileItem = await this.convertToFileItem(
          itemStat,
          this.getParentPath(itemRelativePath),
        );

        // Apply filters
        if (this.matchesSearchCriteria(fileItem, options)) {
          results.push(fileItem);
        }

        // Recurse into subdirectories
        if (item.isDirectory()) {
          await this.searchRecursively(item.path, itemRelativePath, options, results);
        }
      }
    } catch (error) {
      // Continue searching even if we can't access a particular directory
      console.warn(`Failed to search directory ${currentPath}:`, error);
    }
  }

  private matchesSearchCriteria(item: FileItem, options: SearchOptions): boolean {
    // Check query match
    if (options.query && !item.name.toLowerCase().includes(options.query.toLowerCase())) {
      return false;
    }

    // Check file type filter
    if (options.fileTypes && options.fileTypes.length > 0) {
      if (!options.fileTypes.includes(item.type)) {
        return false;
      }
    }

    // Check date range
    if (options.dateRange) {
      const modifiedDate = item.metadata.dateModified;
      if (modifiedDate < options.dateRange.from || modifiedDate > options.dateRange.to) {
        return false;
      }
    }

    // Check size range
    if (options.sizeRange) {
      const size = item.metadata.size;
      if (size < options.sizeRange.min || size > options.sizeRange.max) {
        return false;
      }
    }

    // Check vault inclusion
    if (!options.includeVault && item.isInVault) {
      return false;
    }

    return true;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
}
