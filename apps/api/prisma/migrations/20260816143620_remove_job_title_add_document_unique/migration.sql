-- AlterTable
ALTER TABLE "Session" DROP COLUMN "jobTitle";

-- CreateIndex
CREATE UNIQUE INDEX "Document_sessionId_type_key" ON "Document"("sessionId", "type");
