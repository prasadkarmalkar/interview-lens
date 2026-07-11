/*
  Warnings:

  - You are about to drop the column `index` on the `Chunk` table. All the data in the column will be lost.
  - Added the required column `chunkIndex` to the `Chunk` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Chunk" DROP COLUMN "index",
ADD COLUMN     "chunkIndex" INTEGER NOT NULL;
