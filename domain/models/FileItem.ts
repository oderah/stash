/**
 * Core file system entities for the SecureVault file manager
 *
 * These types define the structure of files and folders in the application,
 * providing a platform-agnostic interface for file operations.
 */

export enum FileType {
  FOLDER = 'folder',
  // Documents
  PDF = 'pdf',
  DOC = 'doc',
  DOCX = 'docx',
  XLS = 'xls',
  XLSX = 'xlsx',
  PPT = 'ppt',
  PPTX = 'pptx',
  TXT = 'txt',
  RTF = 'rtf',
  // Images
  JPG = 'jpg',
  JPEG = 'jpeg',
  PNG = 'png',
  GIF = 'gif',
  BMP = 'bmp',
  TIFF = 'tiff',
  SVG = 'svg',
  WEBP = 'webp',
  HEIC = 'heic',
  // Video
  MP4 = 'mp4',
  AVI = 'avi',
  MOV = 'mov',
  MKV = 'mkv',
  WMV = 'wmv',
  FLV = 'flv',
  WEBM = 'webm',
  // Audio
  MP3 = 'mp3',
  WAV = 'wav',
  FLAC = 'flac',
  AAC = 'aac',
  OGG = 'ogg',
  M4A = 'm4a',
  // Archives
  ZIP = 'zip',
  RAR = 'rar',
  SEVEN_Z = '7z',
  TAR = 'tar',
  GZ = 'gz',
  // Other
  UNKNOWN = 'unknown',
}

export enum SortField {
  NAME = 'name',
  SIZE = 'size',
  DATE_MODIFIED = 'dateModified',
  DATE_CREATED = 'dateCreated',
  TYPE = 'type',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export interface FileMetadata {
  /** Basic metadata available for all files */
  readonly size: number;
  readonly dateCreated: Date;
  readonly dateModified: Date;
  readonly dateAccessed?: Date;
  readonly mimeType?: string;
  readonly encoding?: string;

  /** Extended metadata for media files */
  readonly width?: number;
  readonly height?: number;
  readonly duration?: number;
  readonly bitrate?: number;

  /** User-defined metadata */
  readonly tags?: string[];
  readonly category?: string;
  readonly priority?: 'low' | 'medium' | 'high';
  readonly notes?: string;
}

export interface FileItem {
  /** Unique identifier for the file/folder */
  readonly id: string;

  /** Display name of the file/folder */
  readonly name: string;

  /** Full path to the file/folder */
  readonly path: string;

  /** Parent directory path */
  readonly parentPath: string;

  /** File type determined by extension and content */
  readonly type: FileType;

  /** Whether this item is a folder */
  readonly isFolder: boolean;

  /** File metadata including size, dates, and custom properties */
  readonly metadata: FileMetadata;

  /** Whether the file is marked as favorite */
  readonly isFavorite: boolean;

  /** Whether the file is in the secure vault */
  readonly isInVault: boolean;

  /** Thumbnail URL if available */
  readonly thumbnailUrl?: string;

  /** File extension (without dot) */
  readonly extension: string;
}

export interface FolderContents {
  /** The current folder information */
  readonly folder: FileItem;

  /** List of files and subfolders */
  readonly items: FileItem[];

  /** Total number of items (useful for pagination) */
  readonly totalCount: number;

  /** Whether there are more items to load */
  readonly hasMore: boolean;
}

export interface SearchOptions {
  /** Search query string */
  readonly query: string;

  /** File types to include in search */
  readonly fileTypes?: FileType[];

  /** Date range filter */
  readonly dateRange?: {
    from: Date;
    to: Date;
  };

  /** Size range filter (in bytes) */
  readonly sizeRange?: {
    min: number;
    max: number;
  };

  /** Tags to filter by */
  readonly tags?: string[];

  /** Whether to include vault files */
  readonly includeVault: boolean;

  /** Maximum number of results */
  readonly limit?: number;

  /** Search in file content (when supported) */
  readonly searchContent: boolean;
}

export interface SortOptions {
  readonly field: SortField;
  readonly order: SortOrder;
}

export interface FileOperationResult {
  readonly success: boolean;
  readonly message?: string;
  readonly updatedItem?: FileItem;
  readonly error?: Error;
}

export interface RecentFile {
  readonly file: FileItem;
  readonly accessedAt: Date;
  readonly action: 'opened' | 'created' | 'modified';
}

/**
 * File category groupings for UI organization
 */
export const FILE_CATEGORIES = {
  DOCUMENTS: [
    FileType.PDF,
    FileType.DOC,
    FileType.DOCX,
    FileType.XLS,
    FileType.XLSX,
    FileType.PPT,
    FileType.PPTX,
    FileType.TXT,
    FileType.RTF,
  ] as FileType[],
  IMAGES: [
    FileType.JPG,
    FileType.JPEG,
    FileType.PNG,
    FileType.GIF,
    FileType.BMP,
    FileType.TIFF,
    FileType.SVG,
    FileType.WEBP,
    FileType.HEIC,
  ] as FileType[],
  VIDEOS: [
    FileType.MP4,
    FileType.AVI,
    FileType.MOV,
    FileType.MKV,
    FileType.WMV,
    FileType.FLV,
    FileType.WEBM,
  ] as FileType[],
  AUDIO: [
    FileType.MP3,
    FileType.WAV,
    FileType.FLAC,
    FileType.AAC,
    FileType.OGG,
    FileType.M4A,
  ] as FileType[],
  ARCHIVES: [FileType.ZIP, FileType.RAR, FileType.SEVEN_Z, FileType.TAR, FileType.GZ] as FileType[],
};

/**
 * Utility function to get file type from extension
 */
export function getFileTypeFromExtension(extension: string): FileType {
  const ext = extension.toLowerCase().replace('.', '');

  // Use Object.values to get all enum values and find a match
  const fileType = Object.values(FileType).find((type) => type === ext);
  return fileType || FileType.UNKNOWN;
}

/**
 * Utility function to get category for a file type
 */
export function getCategoryForFileType(fileType: FileType): string {
  for (const [category, types] of Object.entries(FILE_CATEGORIES)) {
    if (types.includes(fileType)) {
      return category.toLowerCase();
    }
  }
  return 'other';
}

/**
 * Utility function to format file size in human-readable format
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const k = 1024;
  const decimals = 2;

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${units[i]}`;
}
