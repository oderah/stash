/**
 * Dependency injection container for the file manager
 *
 * This module sets up and provides all the repositories and use cases
 * needed for the file manager functionality.
 */

import { LocalFileRepository } from './repositories/LocalFileRepository';
import { AsyncStorageFavoritesRepository } from './repositories/AsyncStorageFavoritesRepository';
import { AsyncStorageRecentFilesRepository } from './repositories/AsyncStorageRecentFilesRepository';
import { AsyncStorageFileMetadataRepository } from './repositories/AsyncStorageFileMetadataRepository';
import { BasicThumbnailRepository } from './repositories/BasicThumbnailRepository';
import { BasicFileViewerRepository } from './repositories/BasicFileViewerRepository';

import { FileManagerUseCase, FileViewerUseCase } from '../domain/usecases/FileManagerUseCase';

import {
  IFileRepository,
  IFavoritesRepository,
  IRecentFilesRepository,
  IFileMetadataRepository,
  IThumbnailRepository,
  IFileViewerRepository,
} from '../domain/repositories/FileRepositoryInterfaces';

/**
 * Dependency injection container
 */
class DIContainer {
  private static instance: DIContainer;

  // Repositories
  private _fileRepository: IFileRepository | null = null;
  private _favoritesRepository: IFavoritesRepository | null = null;
  private _recentFilesRepository: IRecentFilesRepository | null = null;
  private _metadataRepository: IFileMetadataRepository | null = null;
  private _thumbnailRepository: IThumbnailRepository | null = null;
  private _fileViewerRepository: IFileViewerRepository | null = null;

  // Use cases
  private _fileManagerUseCase: FileManagerUseCase | null = null;
  private _fileViewerUseCase: FileViewerUseCase | null = null;

  private constructor() {}

  static getInstance(): DIContainer {
    if (!DIContainer.instance) {
      DIContainer.instance = new DIContainer();
    }
    return DIContainer.instance;
  }

  // Repository getters with lazy initialization

  get fileRepository(): IFileRepository {
    if (!this._fileRepository) {
      this._fileRepository = new LocalFileRepository();
    }
    return this._fileRepository;
  }

  get favoritesRepository(): IFavoritesRepository {
    if (!this._favoritesRepository) {
      this._favoritesRepository = new AsyncStorageFavoritesRepository();
    }
    return this._favoritesRepository;
  }

  get recentFilesRepository(): IRecentFilesRepository {
    if (!this._recentFilesRepository) {
      this._recentFilesRepository = new AsyncStorageRecentFilesRepository();
    }
    return this._recentFilesRepository;
  }

  get metadataRepository(): IFileMetadataRepository {
    if (!this._metadataRepository) {
      this._metadataRepository = new AsyncStorageFileMetadataRepository();
    }
    return this._metadataRepository;
  }

  get thumbnailRepository(): IThumbnailRepository {
    if (!this._thumbnailRepository) {
      this._thumbnailRepository = new BasicThumbnailRepository();
    }
    return this._thumbnailRepository;
  }

  get fileViewerRepository(): IFileViewerRepository {
    if (!this._fileViewerRepository) {
      this._fileViewerRepository = new BasicFileViewerRepository();
    }
    return this._fileViewerRepository;
  }

  // Use case getters with lazy initialization

  get fileManagerUseCase(): FileManagerUseCase {
    if (!this._fileManagerUseCase) {
      this._fileManagerUseCase = new FileManagerUseCase(
        this.fileRepository,
        this.favoritesRepository,
        this.recentFilesRepository,
        this.metadataRepository,
        this.thumbnailRepository,
      );
    }
    return this._fileManagerUseCase;
  }

  get fileViewerUseCase(): FileViewerUseCase {
    if (!this._fileViewerUseCase) {
      this._fileViewerUseCase = new FileViewerUseCase(
        this.fileViewerRepository,
        this.recentFilesRepository,
      );
    }
    return this._fileViewerUseCase;
  }

  // Method to reset all instances (useful for testing)
  reset(): void {
    this._fileRepository = null;
    this._favoritesRepository = null;
    this._recentFilesRepository = null;
    this._metadataRepository = null;
    this._thumbnailRepository = null;
    this._fileViewerRepository = null;
    this._fileManagerUseCase = null;
    this._fileViewerUseCase = null;
  }
}

// Export singleton instance
export const diContainer = DIContainer.getInstance();

// Export individual services for convenience
export const fileManagerUseCase = () => diContainer.fileManagerUseCase;
export const fileViewerUseCase = () => diContainer.fileViewerUseCase;

// Export repositories for direct access if needed
export const fileRepository = () => diContainer.fileRepository;
export const favoritesRepository = () => diContainer.favoritesRepository;
export const recentFilesRepository = () => diContainer.recentFilesRepository;
export const metadataRepository = () => diContainer.metadataRepository;
export const thumbnailRepository = () => diContainer.thumbnailRepository;
export const fileViewerRepository = () => diContainer.fileViewerRepository;
