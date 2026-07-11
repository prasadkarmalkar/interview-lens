import { Injectable, OnModuleInit } from '@nestjs/common';
import { FeatureExtractionPipeline, pipeline } from '@xenova/transformers';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class EmbeddingService implements OnModuleInit {
  private pipeline!: FeatureExtractionPipeline;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    this.pipeline = await pipeline(
      'feature-extraction',
      'Xenova/all-MiniLM-L6-v2',
    );
  }
  async getEmbeddings(text: string): Promise<number[]> {
    const output = await this.pipeline(text, {
      pooling: 'mean',
      normalize: true,
    });
    return Array.from(output.data) as number[];
  }

  async similaritySearch(query: string, documentId: string): Promise<string[]> {
    const queryEmbedding = await this.getEmbeddings(query);
    const vectorString = JSON.stringify(queryEmbedding);
    const results = await this.prisma.$queryRaw<
      { content: string }[]
    >`SELECT content FROM "Chunk" WHERE "documentId" = ${documentId} ORDER BY embedding <=> ${vectorString}::vector LIMIT 5`;
    return results.map((r) => r.content);
  }
}
