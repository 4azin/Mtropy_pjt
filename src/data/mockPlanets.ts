import { TOP_RANK_LIMIT, type MovieTile, type Planet } from '../types/cinema';
import { getArchiveSlotOrder } from '../lib/rankingShift';

export interface SampleMovieSeed {
  tmdbId: number;
  title: string;
  imageUrl: string;
  rating: number;
  review: string;
}

export const SAMPLE_MOVIE_POOL: SampleMovieSeed[] = [
  {
    tmdbId: 10001,
    title: '듄: 파트 2',
    imageUrl: '/samples/sample-01.jpg',
    rating: 4.5,
    review: '거대한 사막과 사운드가 화면 전체를 압도하는 경험.',
  },
  {
    tmdbId: 10002,
    title: '헤어질 결심',
    imageUrl: '/samples/sample-02.jpg',
    rating: 5.0,
    review: '빗속의 네온과 말하지 않은 문장들이 오래 남는다.',
  },
  {
    tmdbId: 10003,
    title: '타오르는 여인의 초상',
    imageUrl: '/samples/sample-03.jpg',
    rating: 5.0,
    review: '파도 소리와 28페이지의 시선만으로 완성된 걸작.',
  },
  {
    tmdbId: 10004,
    title: '추락의 해부',
    imageUrl: '/samples/sample-04.jpg',
    rating: 4.5,
    review: '설원 속 고립된 오두막에서 시작된 날카로운 진실 게임.',
  },
  {
    tmdbId: 10005,
    title: '화양연화',
    imageUrl: '/samples/sample-05.jpg',
    rating: 5.0,
    review: '늦은 오후 햇살과 커피 김처럼 스며드는 그리움.',
  },
  {
    tmdbId: 10006,
    title: '2001 스페이스 오디세이',
    imageUrl: '/samples/sample-06.jpg',
    rating: 4.5,
    review: '정적의 우주와 완벽한 대칭이 주는 경외감.',
  },
  {
    tmdbId: 10007,
    title: '서스페리아',
    imageUrl: '/samples/sample-07.jpg',
    rating: 4.0,
    review: '붉은 복도의 조명과 긴장감이 끝까지 숨을 조인다.',
  },
  {
    tmdbId: 10008,
    title: '리틀 포레스트',
    imageUrl: '/samples/sample-08.jpg',
    rating: 4.5,
    review: '초록빛 계곡을 건너는 기차처럼 마음이 천천히 풀린다.',
  },
  {
    tmdbId: 10009,
    title: '인터스텔라',
    imageUrl: '/samples/sample-06.jpg',
    rating: 4.5,
    review: '시간과 중력을 넘어 닿으려는 집념.',
  },
  {
    tmdbId: 10010,
    title: '블레이드 러너 2049',
    imageUrl: '/samples/sample-01.jpg',
    rating: 4.5,
    review: '모래 먼지 너머로 던지는 인간성에 대한 질문.',
  },
  {
    tmdbId: 10011,
    title: '드라이브 마이 카',
    imageUrl: '/samples/sample-03.jpg',
    rating: 4.5,
    review: '바다를 곁에 두고 천천히 상실을 받아들이는 여정.',
  },
  {
    tmdbId: 10012,
    title: '애프터썬',
    imageUrl: '/samples/sample-05.jpg',
    rating: 5.0,
    review: '오래된 캠코더 빛바랜 색감 속에 남은 마지막 여름.',
  },
  {
    tmdbId: 10013,
    title: '파고',
    imageUrl: '/samples/sample-04.jpg',
    rating: 4.0,
    review: '하얀 눈밭 위의 아이러니한 블랙 코미디.',
  },
  {
    tmdbId: 10014,
    title: '그랜드 부다페스트 호텔',
    imageUrl: '/samples/sample-07.jpg',
    rating: 4.5,
    review: '정교한 미장센 속에 숨겨진 시대에 대한 애수.',
  },
  {
    tmdbId: 10015,
    title: '비포 선라이즈',
    imageUrl: '/samples/sample-08.jpg',
    rating: 4.5,
    review: '기차에서 시작된 하룻밤의 대화가 영원처럼 남는다.',
  },
  {
    tmdbId: 10016,
    title: '올드보이',
    imageUrl: '/samples/sample-02.jpg',
    rating: 4.5,
    review: '복수의 끝에서 마주한 차가운 진실.',
  },
  {
    tmdbId: 10017,
    title: '컨택트',
    imageUrl: '/samples/sample-06.jpg',
    rating: 5.0,
    review: '언어가 사고를 바꿀 때 시간마저 원형이 된다.',
  },
  {
    tmdbId: 10018,
    title: '패스트 라이브즈',
    imageUrl: '/samples/sample-05.jpg',
    rating: 4.5,
    review: '인연이라는 단어의 무게를 담담하게 건넨다.',
  },
  {
    tmdbId: 10019,
    title: '매드맥스: 분노의 도로',
    imageUrl: '/samples/sample-01.jpg',
    rating: 5.0,
    review: '질주 그 자체가 서사가 되는 완벽한 액션.',
  },
  {
    tmdbId: 10020,
    title: '기생충',
    imageUrl: '/samples/sample-02.jpg',
    rating: 5.0,
    review: '계단과 비, 냄새로 그려낸 현대 사회의 단면.',
  },
  {
    tmdbId: 10021,
    title: '문라이트',
    imageUrl: '/samples/sample-03.jpg',
    rating: 4.5,
    review: '달빛 아래 푸르게 빛나는 성장의 세 조각.',
  },
  {
    tmdbId: 10022,
    title: '더 랍스터',
    imageUrl: '/samples/sample-04.jpg',
    rating: 4.0,
    review: '기묘한 규칙 속에서 드러나는 관계의 민낯.',
  },
  {
    tmdbId: 10023,
    title: '라라랜드',
    imageUrl: '/samples/sample-05.jpg',
    rating: 4.5,
    review: '꿈을 이룬 뒤 스치는 미소가 가장 아프다.',
  },
  {
    tmdbId: 10024,
    title: '그래비티',
    imageUrl: '/samples/sample-06.jpg',
    rating: 4.0,
    review: '무중력의 공포를 지나 다시 땅을 딛는 순간.',
  },
  {
    tmdbId: 10025,
    title: '샤이닝',
    imageUrl: '/samples/sample-07.jpg',
    rating: 4.5,
    review: '끝없는 복도와 대칭 구도가 만드는 광기.',
  },
  {
    tmdbId: 10026,
    title: '센과 치히로의 행방불명',
    imageUrl: '/samples/sample-08.jpg',
    rating: 5.0,
    review: '물 위를 달리는 기차 장면은 언제 봐도 먹먹하다.',
  },
  {
    tmdbId: 10027,
    title: '아라비아의 로렌스',
    imageUrl: '/samples/sample-01.jpg',
    rating: 4.5,
    review: '성냥불이 사막의 일출로 이어지는 영화사의 전설.',
  },
  {
    tmdbId: 10028,
    title: '살인의 추억',
    imageUrl: '/samples/sample-02.jpg',
    rating: 5.0,
    review: '마지막 카메라를 응시하는 시선이 지워지지 않는다.',
  },
  {
    tmdbId: 10029,
    title: '콜 미 바이 유어 네임',
    imageUrl: '/samples/sample-03.jpg',
    rating: 4.5,
    review: '여름의 열기와 벽난로 앞 침묵의 대비.',
  },
  {
    tmdbId: 10030,
    title: '윈드 리버',
    imageUrl: '/samples/sample-04.jpg',
    rating: 4.0,
    review: '침묵하는 설원 위에서 끝까지 버티는 추격.',
  },
  {
    tmdbId: 10031,
    title: '위플래쉬',
    imageUrl: '/samples/sample-07.jpg',
    rating: 4.5,
    review: '마지막 10분의 드럼 솔로가 심장을 두드린다.',
  },
  {
    tmdbId: 10032,
    title: '이웃집 토토로',
    imageUrl: '/samples/sample-08.jpg',
    rating: 4.5,
    review: '비 오는 정류장과 초록 숲이 주는 순수한 위로.',
  },
];

/**
 * Builds sample tiles cleanly split across TOP 10 (0..9) and Archive (12..31, 10, 11).
 * - count === 1: 1 Archive film (upper hemisphere tileIndex 12) to test pure unranked logging
 * - count === 5: 3 TOP 10 + 2 Archive films
 * - count === 15: 10 TOP 10 + 5 Archive films
 * - count === 32: 10 TOP 10 + 22 Archive films
 */
export function buildSampleTiles(
  planetId: string,
  count: number,
  seedOffset = 0
): Record<number, MovieTile> {
  const tiles: Record<number, MovieTile> = {};
  const clamped = Math.max(0, Math.min(32, count));
  const archiveOrder = getArchiveSlotOrder(32);

  let rankedCount = Math.min(TOP_RANK_LIMIT, clamped);
  let archiveCount = Math.max(0, clamped - rankedCount);

  if (clamped === 1) {
    rankedCount = 1;
    archiveCount = 0;
  } else if (clamped === 5) {
    rankedCount = 3;
    archiveCount = 2;
  }

  let seq = 0;
  for (let i = 0; i < rankedCount; i++) {
    const seed = SAMPLE_MOVIE_POOL[(seq++ + seedOffset) % SAMPLE_MOVIE_POOL.length];
    tiles[i] = {
      id: `${planetId}-tile-${i}`,
      planetId,
      tileIndex: i,
      isPentagon: i < 12,
      rank: i + 1,
      tmdbId: seed.tmdbId,
      title: seed.title,
      imageUrl: seed.imageUrl,
      rating: seed.rating,
      review: seed.review,
    };
  }

  for (let j = 0; j < archiveCount; j++) {
    const slot = archiveOrder[j];
    const seed = SAMPLE_MOVIE_POOL[(seq++ + seedOffset) % SAMPLE_MOVIE_POOL.length];
    tiles[slot] = {
      id: `${planetId}-tile-${slot}`,
      planetId,
      tileIndex: slot,
      isPentagon: slot < 12,
      rank: undefined,
      tmdbId: seed.tmdbId,
      title: seed.title,
      imageUrl: seed.imageUrl,
      rating: seed.rating,
      review: seed.review,
    };
  }

  return tiles;
}

export const INITIAL_MOCK_PLANETS: Planet[] = [
  {
    id: 'planet-2025',
    year: 2025,
    polyhedronType: 32,
    orbitRadius: 9.5,
    themeColor: '#60a5fa',
    tiles: buildSampleTiles('planet-2025', 18, 6),
  },
  {
    id: 'planet-2026',
    year: 2026,
    polyhedronType: 32,
    orbitRadius: 15.2,
    themeColor: '#d4af37',
    tiles: buildSampleTiles('planet-2026', 1, 0),
  },
];
