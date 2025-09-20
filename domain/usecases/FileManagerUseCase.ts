/**
 * File management use cases
 *
 * These use cases encapsulate the business logic for file operations,
 * coordinating between repositories and implementing validation and
 * business rules.
 */

import {
  FileItem,
  FolderContents,
  SearchOptions,
  SortOptions,
  FileOperationResult,
  RecentFile,
  getFileTypeFromExtension,
} from '../models/FileItem';
import {
  IFileRepository,
  IFavoritesRepository,
  IRecentFilesRepository,
  IFileMetadataRepository,
  IThumbnailRepository,
  IFileViewerRepository,
  FileOperationError,
  FileOperationException,
} from '../repositories/FileRepositoryInterfaces';

/**
 * Core file management operations
 */
export class FileManagerUseCase {
  constructor(
    private fileRepository: IFileRepository,
    private favoritesRepository: IFavoritesRepository,
    private recentFilesRepository: IRecentFilesRepository,
    private metadataRepository: IFileMetadataRepository,
    private thumbnailRepository: IThumbnailRepository,
  ) {}

  /**
   * Browse folder contents with sorting and pagination
   */
  async browseFolderContents(
    path: string,
    sortOptions?: SortOptions,
    limit?: number,
    offset?: number,
  ): Promise<FolderContents> {
    try {
      const contents = await this.fileRepository.getFolderContents(
        path,
        sortOptions,
        limit,
        offset,
      );

      // Enhance items with favorites status and thumbnails
      const enhancedItems = await Promise.all(
        contents.items.map(async (item) => {
          const [isFavorite, thumbnailUrl] = await Promise.all([
            this.favoritesRepository.isFavorite(item.path),
            this.thumbnailRepository.getThumbnailUrl(item),
          ]);

          return {
            ...item,
            isFavorite,
            thumbnailUrl: thumbnailUrl || undefined,
          };
        }),
      );

      return {
        ...contents,
        items: enhancedItems,
      };
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to browse folder: ${error instanceof Error ? error.message : 'Unknown error'}`,
        path,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Get detailed information about a file
   */
  async getFileDetails(path: string): Promise<FileItem | null> {
    try {
      const fileInfo = await this.fileRepository.getFileInfo(path);
      if (!fileInfo) {
        return null;
      }

      // Add recent files entry for file access
      await this.recentFilesRepository.addToRecentFiles(fileInfo, 'opened');

      // Enhance with favorites status and thumbnail
      const [isFavorite, thumbnailUrl] = await Promise.all([
        this.favoritesRepository.isFavorite(path),
        this.thumbnailRepository.getThumbnailUrl(fileInfo),
      ]);

      return {
        ...fileInfo,
        isFavorite,
        thumbnailUrl: thumbnailUrl || undefined,
      };
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to get file details: ${error instanceof Error ? error.message : 'Unknown error'}`,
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
      // Validate folder name
      if (!this.isValidFileName(name)) {
        return {
          success: false,
          message: 'Invalid folder name',
          error: new FileOperationException(FileOperationError.INVALID_NAME, 'Invalid folder name'),
        };
      }

      const result = await this.fileRepository.createFolder(parentPath, name);

      if (result.success && result.updatedItem) {
        // Add to recent files
        await this.recentFilesRepository.addToRecentFiles(result.updatedItem, 'created');
      }

      return result;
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
      // Validate file name
      if (!this.isValidFileName(name)) {
        return {
          success: false,
          message: 'Invalid file name',
          error: new FileOperationException(FileOperationError.INVALID_NAME, 'Invalid file name'),
        };
      }

      const result = await this.fileRepository.createFile(parentPath, name, content);

      if (result.success && result.updatedItem) {
        // Add to recent files and generate thumbnail if applicable
        await Promise.all([
          this.recentFilesRepository.addToRecentFiles(result.updatedItem, 'created'),
          this.thumbnailRepository.generateThumbnail(result.updatedItem),
        ]);
      }

      return result;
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
  async renameItem(path: string, newName: string): Promise<FileOperationResult> {
    try {
      // Validate new name
      if (!this.isValidFileName(newName)) {
        return {
          success: false,
          message: 'Invalid file name',
          error: new FileOperationException(FileOperationError.INVALID_NAME, 'Invalid file name'),
        };
      }

      const result = await this.fileRepository.rename(path, newName);

      if (result.success && result.updatedItem) {
        // Update recent files and favorites if needed
        await Promise.all([
          this.recentFilesRepository.addToRecentFiles(result.updatedItem, 'modified'),
          // Note: In a real implementation, we'd need to update the favorites path reference
        ]);
      }

      return result;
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
  async deleteItem(path: string, secure = false): Promise<FileOperationResult> {
    try {
      const result = await this.fileRepository.delete(path, secure);

      if (result.success) {
        // Remove from favorites and recent files
        await Promise.all([
          this.favoritesRepository.removeFromFavorites(path),
          this.recentFilesRepository.removeFromRecentFiles(path),
          this.metadataRepository.deleteMetadata(path),
        ]);
      }

      return result;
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
  async copyItem(sourcePath: string, destinationPath: string): Promise<FileOperationResult> {
    try {
      const result = await this.fileRepository.copy(sourcePath, destinationPath);

      if (result.success && result.updatedItem) {
        // Add to recent files
        await this.recentFilesRepository.addToRecentFiles(result.updatedItem, 'created');
      }

      return result;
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
  async moveItem(sourcePath: string, destinationPath: string): Promise<FileOperationResult> {
    try {
      const result = await this.fileRepository.move(sourcePath, destinationPath);

      if (result.success && result.updatedItem) {
        // Add to recent files
        await this.recentFilesRepository.addToRecentFiles(result.updatedItem, 'modified');
      }

      return result;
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
  async searchFiles(options: SearchOptions): Promise<FileItem[]> {
    try {
      const results = await this.fileRepository.search(options);

      // Enhance results with favorites status and thumbnails
      const enhancedResults = await Promise.all(
        results.map(async (item) => {
          const [isFavorite, thumbnailUrl] = await Promise.all([
            this.favoritesRepository.isFavorite(item.path),
            this.thumbnailRepository.getThumbnailUrl(item),
          ]);

          return {
            ...item,
            isFavorite,
            thumbnailUrl: thumbnailUrl || undefined,
          };
        }),
      );

      return enhancedResults;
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
   * Get recent files
   */
  async getRecentFiles(limit = 20): Promise<RecentFile[]> {
    try {
      return await this.recentFilesRepository.getRecentFiles(limit);
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to get recent files: ${error instanceof Error ? error.message : 'Unknown error'}`,
        undefined,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Get favorite files
   */
  async getFavoriteFiles(): Promise<FileItem[]> {
    try {
      const favorites = await this.favoritesRepository.getFavorites();

      // Enhance with thumbnails
      const enhancedFavorites = await Promise.all(
        favorites.map(async (item) => {
          const thumbnailUrl = await this.thumbnailRepository.getThumbnailUrl(item);
          return {
            ...item,
            thumbnailUrl: thumbnailUrl || undefined,
          };
        }),
      );

      return enhancedFavorites;
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to get favorite files: ${error instanceof Error ? error.message : 'Unknown error'}`,
        undefined,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Toggle favorite status for a file
   */
  async toggleFavorite(file: FileItem): Promise<boolean> {
    try {
      const isFavorite = await this.favoritesRepository.isFavorite(file.path);

      if (isFavorite) {
        await this.favoritesRepository.removeFromFavorites(file.path);
        return false;
      } else {
        await this.favoritesRepository.addToFavorites(file);
        return true;
      }
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to toggle favorite: ${error instanceof Error ? error.message : 'Unknown error'}`,
        file.path,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Get storage information
   */
  async getStorageInfo(): Promise<{ total: number; available: number; used: number }> {
    try {
      return await this.fileRepository.getStorageInfo();
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to get storage info: ${error instanceof Error ? error.message : 'Unknown error'}`,
        undefined,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Validate file/folder name
   */
  private isValidFileName(name: string): boolean {
    if (!name || name.trim().length === 0) {
      return false;
    }

    // Check for invalid characters (platform-specific characters that are typically forbidden)
    const invalidChars = /[<>:"/\\|?*\x00-\x1f]/;
    if (invalidChars.test(name)) {
      return false;
    }

    // Check for reserved names (Windows)
    const reservedNames = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i;
    if (reservedNames.test(name)) {
      return false;
    }

    // Check length (most file systems support 255 characters)
    if (name.length > 255) {
      return false;
    }

    return true;
  }
}

/**
 * File viewing use case
 */
export class FileViewerUseCase {
  constructor(
    private fileViewerRepository: IFileViewerRepository,
    private recentFilesRepository: IRecentFilesRepository,
  ) {}

  /**
   * Check if a file can be viewed
   */
  canViewFile(file: FileItem): boolean {
    return this.fileViewerRepository.canView(file);
  }

  /**
   * Get file content for viewing
   */
  async getFileContent(file: FileItem): Promise<string | ArrayBuffer | null> {
    try {
      // Add to recent files when viewing
      await this.recentFilesRepository.addToRecentFiles(file, 'opened');

      return await this.fileViewerRepository.getFileContent(file);
    } catch (error) {
      throw new FileOperationException(
        FileOperationError.OPERATION_FAILED,
        `Failed to get file content: ${error instanceof Error ? error.message : 'Unknown error'}`,
        file.path,
        error instanceof Error ? error : undefined,
      );
    }
  }

  /**
   * Get supported file types
   */
  getSupportedFileTypes(): string[] {
    return this.fileViewerRepository.getSupportedTypes();
  }
}
