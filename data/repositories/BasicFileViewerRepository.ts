/**
 * Basic file viewer repository implementation
 *
 * Provides content viewing capabilities for common file types.
 */

import RNFS from 'react-native-fs';
import { FileItem, FileType } from '../../domain/models/FileItem';
import { IFileViewerRepository } from '../../domain/repositories/FileRepositoryInterfaces';

export class BasicFileViewerRepository implements IFileViewerRepository {
  private readonly supportedTextTypes = [
    FileType.TXT,
    'json',
    'xml',
    'csv',
    'log',
    'md',
    'readme',
    'js',
    'ts',
    'jsx',
    'tsx',
    'css',
    'html',
    'htm',
  ];

  private readonly supportedImageTypes = [
    FileType.JPG,
    FileType.JPEG,
    FileType.PNG,
    FileType.GIF,
    FileType.BMP,
    FileType.WEBP,
    FileType.SVG,
  ];

  /**
   * Check if a file type can be viewed
   */
  canView(file: FileItem): boolean {
    if (file.isFolder) {
      return false;
    }

    const extension = file.extension.toLowerCase();

    return (
      this.supportedTextTypes.includes(extension as FileType) ||
      this.supportedTextTypes.includes(extension) ||
      this.supportedImageTypes.includes(file.type) ||
      file.metadata.size < 10 * 1024 * 1024
    ); // 10MB limit for general files
  }

  /**
   * Get the content of a file for viewing
   */
  async getFileContent(file: FileItem): Promise<string | ArrayBuffer | null> {
    try {
      if (!this.canView(file)) {
        return null;
      }

      const fullPath = this.getFullPath(file.path);
      const exists = await RNFS.exists(fullPath);

      if (!exists) {
        throw new Error('File not found');
      }

      // For text files, read as UTF-8
      if (this.isTextFile(file)) {
        return await RNFS.readFile(fullPath, 'utf8');
      }

      // For images and other binary files, read as base64
      if (this.supportedImageTypes.includes(file.type)) {
        const base64Content = await RNFS.readFile(fullPath, 'base64');
        return `data:${this.getMimeType(file.type)};base64,${base64Content}`;
      }

      // For other files, try reading as text first
      try {
        return await RNFS.readFile(fullPath, 'utf8');
      } catch {
        // If text reading fails, read as base64
        return await RNFS.readFile(fullPath, 'base64');
      }
    } catch (error) {
      console.error('Failed to read file content:', error);
      return null;
    }
  }

  /**
   * Get supported file types for viewing
   */
  getSupportedTypes(): string[] {
    return [
      ...this.supportedTextTypes,
      ...this.supportedImageTypes.map((type) => type.toString()),
      'pdf', // Basic support, would need additional implementation
    ];
  }

  // Private helper methods

  private getFullPath(relativePath: string): string {
    return `${RNFS.DocumentDirectoryPath}/${relativePath}`.replace(/\/+/g, '/');
  }

  private isTextFile(file: FileItem): boolean {
    const extension = file.extension.toLowerCase();
    return (
      this.supportedTextTypes.includes(extension as FileType) ||
      this.supportedTextTypes.includes(extension) ||
      file.type === FileType.TXT
    );
  }

  private getMimeType(fileType: FileType): string {
    const mimeTypes: Record<string, string> = {
      [FileType.JPG]: 'image/jpeg',
      [FileType.JPEG]: 'image/jpeg',
      [FileType.PNG]: 'image/png',
      [FileType.GIF]: 'image/gif',
      [FileType.BMP]: 'image/bmp',
      [FileType.WEBP]: 'image/webp',
      [FileType.SVG]: 'image/svg+xml',
      [FileType.PDF]: 'application/pdf',
      [FileType.TXT]: 'text/plain',
    };

    return mimeTypes[fileType] || 'application/octet-stream';
  }
}
