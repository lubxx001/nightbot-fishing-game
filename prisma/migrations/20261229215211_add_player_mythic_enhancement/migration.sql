-- AlterTable
ALTER TABLE "FishPlayer" ADD COLUMN     "lastEnhancementAt" TIMESTAMP(3),
ADD COLUMN     "mythicRodLevel" INTEGER NOT NULL DEFAULT 0;
