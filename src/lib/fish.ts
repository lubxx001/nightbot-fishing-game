
export type Rarity = '일반' | '희귀' | '영웅' | '전설';

export type RodRarity = 'normal' | 'rare' | 'hero' | 'legendary';

export const fish = [
  ...['붕어','잉어','피라미','미꾸라지','메기','송사리','은어','빙어','버들치','갈겨니','붉은귀거북','가물치','쏘가리','꺽지','모래무지','동자개','참붕어','납자루','황어','누치'].map((name,i)=>({id:i+1,name,rarity:'일반' as Rarity,price:10+(i%5)*2})),
  ...['무지개송어','산천어','장어','농어','광어','우럭','도미','전갱이','고등어','갈치','문어','오징어','꽃게','대하','복어'].map((name,i)=>({id:i+21,name,rarity:'희귀' as Rarity,price:45+(i%5)*10})),
  ...['참치','연어','황금잉어','청새치','대왕문어','바다거북','돛새치','철갑상어','블루크랩','만새기'].map((name,i)=>({id:i+36,name,rarity:'영웅' as Rarity,price:180+(i%5)*40})),
  ...['황금용','심해의 왕','전설의 고래','무지개 용鱼','별빛 인어'].map((name,i)=>({id:i+46,name,rarity:'전설' as Rarity,price:1000+(i*250)}))
];

// 낚싯대별 물고기 등급 확률
const rodProbabilities: Record<RodRarity, number[]> = {
  normal: [60, 30, 8, 2],
  rare: [55, 30, 12, 3],
  hero: [45, 35, 13, 7],
  legendary: [30, 40, 20, 10],
};

const rarities: Rarity[] = ['일반', '희귀', '영웅', '전설'];

export function rollFish(
  rod: RodRarity = 'normal',
  mythicLevel = 0
) {
  const probabilities = [...(rodProbabilities[rod] || rodProbabilities.normal)];

  if (rod === 'legendary') {
    const level = Math.max(0, Math.min(12, mythicLevel));
    probabilities[0] -= level;
    probabilities[3] += level;
  }
  const n = Math.random() * 100;

  let total = 0;
  let selectedRarity: Rarity = '일반';

  for (let i = 0; i < probabilities.length; i++) {
    total += probabilities[i];

    if (n < total) {
      selectedRarity = rarities[i];
      break;
    }
  }

  const pool = fish.filter((f) => f.rarity === selectedRarity);

  return pool[Math.floor(Math.random() * pool.length)];
}
