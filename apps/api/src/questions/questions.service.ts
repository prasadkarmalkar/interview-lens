import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { EmbeddingService } from 'src/embedding/embedding.service';
import { GeminiService } from 'src/gemini/gemini.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { GapAnalysisResponse } from './questions.types';

@Injectable()
export class QuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingService: EmbeddingService,
    private readonly geminiService: GeminiService,
  ) {}

  async getRelavantResumeChunks(
    sessionId: string,
  ): Promise<{ chunks: string[]; jobDescription: string }> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { documents: true },
    });

    if (!session) {
      throw new InternalServerErrorException(
        `Session with ID ${sessionId} not found.`,
      );
    }

    const resumeDocument = session.documents.find(
      (doc) => doc.type === 'RESUME',
    );

    const jobDescription = session.documents.find(
      (doc) => doc.type === 'JOB_DESCRIPTION',
    );

    if (!jobDescription || !resumeDocument) {
      throw new InternalServerErrorException(
        `One or more required documents not found for session ID ${sessionId}.`,
      );
    }

    const resumeChunks = await this.embeddingService.similaritySearch(
      jobDescription.rawText,
      resumeDocument.id,
    );
    return { chunks: resumeChunks, jobDescription: jobDescription.rawText };
  }

  async getGapAnalysis(sessionId: string): Promise<GapAnalysisResponse> {
    const { chunks, jobDescription } =
      await this.getRelavantResumeChunks(sessionId);

    const gapAnalysisPrompt = `
        # You are an expert career coach.
        ## Analyze the following resume chunks in relation to the job description provided. Identify any gaps in skills and give a valid raw JSON response with the following structure:
        {
          "requiredSkills": ["list of required skills from the job description"],
          "candidateStrengths": ["list of strengths from the resume chunks"],
          "skillGaps": ["list of skills that are missing or need improvement based on the job description"]
        }

        ## Job Description:
        ${jobDescription}

        ## Resume Chunks:
        ${chunks.join('\n\n')}
      `;

    const gapAnalysisResponse =
      await this.geminiService.generate(gapAnalysisPrompt);

    const cleanedResponse = gapAnalysisResponse
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/, '')
      .trim();

    try {
      const gapAnalysisJson = JSON.parse(
        cleanedResponse,
      ) as GapAnalysisResponse;
      return gapAnalysisJson;
    } catch {
      throw new InternalServerErrorException(
        `Failed to parse gap analysis response: ${gapAnalysisResponse}.`,
      );
    }
  }
}
