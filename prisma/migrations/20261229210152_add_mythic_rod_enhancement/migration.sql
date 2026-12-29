-- CreateTable
CREATE TABLE "FishPlayer" (
    "id" TEXT NOT NULL,
    "playerKey" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "lastFishingAt" TIMESTAMP(3),
    "normalRod" INTEGER NOT NULL DEFAULT 1,
    "rareRod" INTEGER NOT NULL DEFAULT 0,
    "heroRod" INTEGER NOT NULL DEFAULT 0,
    "legendaryRod" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FishPlayer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FishCatch" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "fishId" INTEGER NOT NULL,
    "fishName" TEXT NOT NULL,
    "rarity" TEXT NOT NULL,
    "sellPrice" INTEGER NOT NULL,
    "soldAt" TIMESTAMP(3),
    "caughtAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FishCatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FishPlayer_playerKey_key" ON "FishPlayer"("playerKey");

-- CreateIndex
CREATE INDEX "FishPlayer_points_idx" ON "FishPlayer"("points");

-- CreateIndex
CREATE INDEX "FishCatch_playerId_soldAt_idx" ON "FishCatch"("playerId", "soldAt");

-- CreateIndex
CREATE INDEX "FishCatch_fishId_idx" ON "FishCatch"("fishId");

-- AddForeignKey
ALTER TABLE "FishCatch" ADD CONSTRAINT "FishCatch_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "FishPlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
