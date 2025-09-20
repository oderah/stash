/**
 * Tests for FileItem domain model utilities
 */

import {
  FileType,
  getFileTypeFromExtension,
  getCategoryForFileType,
  formatFileSize,
} from '../../../domain/models/FileItem';

describe('FileItem utilities', () => {
  describe('getFileTypeFromExtension', () => {
    it('should return correct file type for common extensions', () => {
      expect(getFileTypeFromExtension('pdf')).toBe(FileType.PDF);
      expect(getFileTypeFromExtension('.pdf')).toBe(FileType.PDF);
      expect(getFileTypeFromExtension('PDF')).toBe(FileType.PDF);
      expect(getFileTypeFromExtension('jpg')).toBe(FileType.JPG);
      expect(getFileTypeFromExtension('jpeg')).toBe(FileType.JPEG);
      expect(getFileTypeFromExtension('png')).toBe(FileType.PNG);
      expect(getFileTypeFromExtension('mp4')).toBe(FileType.MP4);
      expect(getFileTypeFromExtension('txt')).toBe(FileType.TXT);
    });

    it('should return UNKNOWN for unrecognized extensions', () => {
      expect(getFileTypeFromExtension('xyz')).toBe(FileType.UNKNOWN);
      expect(getFileTypeFromExtension('')).toBe(FileType.UNKNOWN);
      expect(getFileTypeFromExtension('weird-extension')).toBe(FileType.UNKNOWN);
    });
  });

  describe('getCategoryForFileType', () => {
    it('should return correct category for file types', () => {
      expect(getCategoryForFileType(FileType.PDF)).toBe('documents');
      expect(getCategoryForFileType(FileType.DOC)).toBe('documents');
      expect(getCategoryForFileType(FileType.JPG)).toBe('images');
      expect(getCategoryForFileType(FileType.PNG)).toBe('images');
      expect(getCategoryForFileType(FileType.MP4)).toBe('videos');
      expect(getCategoryForFileType(FileType.MP3)).toBe('audio');
      expect(getCategoryForFileType(FileType.ZIP)).toBe('archives');
    });

    it('should return other for uncategorized file types', () => {
      expect(getCategoryForFileType(FileType.UNKNOWN)).toBe('other');
      expect(getCategoryForFileType(FileType.FOLDER)).toBe('other');
    });
  });

  describe('formatFileSize', () => {
    it('should format file sizes correctly', () => {
      expect(formatFileSize(0)).toBe('0 B');
      expect(formatFileSize(1)).toBe('1 B');
      expect(formatFileSize(1024)).toBe('1 KB');
      expect(formatFileSize(1048576)).toBe('1 MB');
      expect(formatFileSize(1073741824)).toBe('1 GB');
      expect(formatFileSize(1099511627776)).toBe('1 TB');
    });

    it('should handle decimal sizes', () => {
      expect(formatFileSize(1536)).toBe('1.5 KB');
      expect(formatFileSize(2621440)).toBe('2.5 MB');
      expect(formatFileSize(536870912)).toBe('512 MB');
    });

    it('should handle very large sizes', () => {
      expect(formatFileSize(5497558138880)).toBe('5 TB');
    });
  });
});
