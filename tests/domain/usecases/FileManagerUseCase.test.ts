/**
 * Tests for FileManagerUseCase
 */

import { FileManagerUseCase } from '../../../domain/usecases/FileManagerUseCase';
import { FileType, FileItem, FileMetadata } from '../../../domain/models/FileItem';
import {
  IFileRepository,
  IFavoritesRepository,
  IRecentFilesRepository,
  IFileMetadataRepository,
  IThumbnailRepository,
} from '../../../domain/repositories/FileRepositoryInterfaces';

// Mock implementations
class MockFileRepository implements IFileRepository {
  async getFolderContents() {
    return {
      folder: this.createMockFile('test-folder', true),
      items: [
        this.createMockFile('file1.txt', false),
        this.createMockFile('file2.pdf', false),
        this.createMockFile('subfolder', true),
      ],
      totalCount: 3,
      hasMore: false,
    };
  }

  async getFileInfo() {
    return this.createMockFile('test.txt', false);
  }

  async createFolder() {
    return { success: true, message: 'Folder created' };
  }

  async createFile() {
    return { success: true, message: 'File created' };
  }

  async rename() {
    return { success: true, message: 'Item renamed' };
  }

  async delete() {
    return { success: true, message: 'Item deleted' };
  }

  async copy() {
    return { success: true, message: 'Item copied' };
  }

  async move() {
    return { success: true, message: 'Item moved' };
  }

  async search() {
    return [this.createMockFile('search-result.txt', false)];
  }

  async exists() {
    return true;
  }

  async getRootPath() {
    return '/';
  }

  async getStorageInfo() {
    return { total: 1000000, available: 500000, used: 500000 };
  }

  private createMockFile(name: string, isFolder: boolean): FileItem {
    const metadata: FileMetadata = {
      size: isFolder ? 0 : 1024,
      dateCreated: new Date('2023-01-01'),
      dateModified: new Date('2023-01-02'),
    };

    return {
      id: name,
      name,
      path: `/${name}`,
      parentPath: '/',
      type: isFolder ? FileType.FOLDER : FileType.TXT,
      isFolder,
      metadata,
      isFavorite: false,
      isInVault: false,
      extension: isFolder ? '' : 'txt',
    };
  }
}

class MockFavoritesRepository implements IFavoritesRepository {
  private favorites: FileItem[] = [];

  async getFavorites() {
    return this.favorites;
  }

  async addToFavorites(file: FileItem) {
    this.favorites.push(file);
  }

  async removeFromFavorites(filePath: string) {
    this.favorites = this.favorites.filter((f) => f.path !== filePath);
  }

  async isFavorite(filePath: string) {
    return this.favorites.some((f) => f.path === filePath);
  }
}

class MockRecentFilesRepository implements IRecentFilesRepository {
  async getRecentFiles() {
    return [];
  }

  async addToRecentFiles() {
    // Mock implementation
  }

  async clearRecentFiles() {
    // Mock implementation
  }

  async removeFromRecentFiles() {
    // Mock implementation
  }
}

class MockMetadataRepository implements IFileMetadataRepository {
  async getMetadata() {
    return {};
  }

  async updateMetadata() {
    // Mock implementation
  }

  async deleteMetadata() {
    // Mock implementation
  }

  async getAllTags() {
    return ['tag1', 'tag2'];
  }

  async addTags() {
    // Mock implementation
  }

  async removeTags() {
    // Mock implementation
  }
}

class MockThumbnailRepository implements IThumbnailRepository {
  async getThumbnailUrl() {
    return null;
  }

  async generateThumbnail() {
    return null;
  }

  async clearCache() {
    // Mock implementation
  }

  async getCacheInfo() {
    return { totalSize: 0, itemCount: 0 };
  }
}

describe('FileManagerUseCase', () => {
  let useCase: FileManagerUseCase;
  let mockFileRepo: MockFileRepository;
  let mockFavoritesRepo: MockFavoritesRepository;

  beforeEach(() => {
    mockFileRepo = new MockFileRepository();
    mockFavoritesRepo = new MockFavoritesRepository();

    useCase = new FileManagerUseCase(
      mockFileRepo,
      mockFavoritesRepo,
      new MockRecentFilesRepository(),
      new MockMetadataRepository(),
      new MockThumbnailRepository(),
    );
  });

  describe('browseFolderContents', () => {
    it('should return folder contents with enhanced items', async () => {
      const result = await useCase.browseFolderContents('/test');

      expect(result.items).toHaveLength(3);
      expect(result.items[0].name).toBe('file1.txt');
      expect(result.totalCount).toBe(3);
      expect(result.hasMore).toBe(false);
    });
  });

  describe('createFolder', () => {
    it('should create folder with valid name', async () => {
      const result = await useCase.createFolder('/parent', 'new-folder');

      expect(result.success).toBe(true);
      expect(result.message).toBe('Folder created');
    });

    it('should reject invalid folder names', async () => {
      const result = await useCase.createFolder('/parent', '');

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid folder name');
    });

    it('should reject folder names with invalid characters', async () => {
      const result = await useCase.createFolder('/parent', 'folder<>name');

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid folder name');
    });
  });

  describe('toggleFavorite', () => {
    it('should add file to favorites when not already favorited', async () => {
      const file = {
        id: 'test.txt',
        name: 'test.txt',
        path: '/test.txt',
        parentPath: '/',
        type: FileType.TXT,
        isFolder: false,
        metadata: {
          size: 1024,
          dateCreated: new Date(),
          dateModified: new Date(),
        },
        isFavorite: false,
        isInVault: false,
        extension: 'txt',
      };

      const result = await useCase.toggleFavorite(file);

      expect(result).toBe(true);
      expect(await mockFavoritesRepo.isFavorite('/test.txt')).toBe(true);
    });

    it('should remove file from favorites when already favorited', async () => {
      const file = {
        id: 'test.txt',
        name: 'test.txt',
        path: '/test.txt',
        parentPath: '/',
        type: FileType.TXT,
        isFolder: false,
        metadata: {
          size: 1024,
          dateCreated: new Date(),
          dateModified: new Date(),
        },
        isFavorite: false,
        isInVault: false,
        extension: 'txt',
      };

      // First add to favorites
      await useCase.toggleFavorite(file);
      expect(await mockFavoritesRepo.isFavorite('/test.txt')).toBe(true);

      // Then remove from favorites
      const result = await useCase.toggleFavorite(file);
      expect(result).toBe(false);
      expect(await mockFavoritesRepo.isFavorite('/test.txt')).toBe(false);
    });
  });

  describe('getStorageInfo', () => {
    it('should return storage information', async () => {
      const info = await useCase.getStorageInfo();

      expect(info.total).toBe(1000000);
      expect(info.available).toBe(500000);
      expect(info.used).toBe(500000);
    });
  });
});
