import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Media } from './entities/media.entity';
import { unlink } from 'fs/promises';
import { join } from 'path';

@Injectable()
export class MediaService {
  constructor(
    @InjectRepository(Media)
    private mediaRepository: Repository<Media>,
  ) {}

  async create(file: Express.Multer.File) {
    const media = this.mediaRepository.create({
      filename: file.filename,
      path: `files/${file.filename}`,
      mimetype: file.mimetype,
      size: file.size, // in bytes
    });
    return await this.mediaRepository.save(media);
  }

  async findAll() {
    return await this.mediaRepository.find();
  }

  async findOne(id: string) {
    const media = await this.mediaRepository.findOneBy({ id });
    if (!media) {
      throw new NotFoundException(`Media with ID ${id} not found`);
    }
    return media;
  }

  async remove(id: string) {
    const media = await this.findOne(id);

    // Construct the absolute path to the file in the public directory
    const filePath = join(process.cwd(), 'public', media.path);

    try {
      // Deleting physical file
      await unlink(filePath);
    } catch (error) {
      console.error(`Failed to delete file at ${filePath}:`, (error as Error).message);
    }

    // Delete database record
    await this.mediaRepository.delete(id);
    return { success: true, message: 'Media removed successfully' };
  }
}
