-- CreateTable
CREATE TABLE "GameSetting" (
    "room" TEXT NOT NULL,
    "mythicRodLevel" INTEGER NOT NULL DEFAULT 0,
    "lastEnhancementAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameSetting_pkey" PRIMARY KEY ("room")
);
